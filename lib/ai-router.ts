import OpenAI from "openai"
import Groq from "groq-sdk"
import Anthropic from "@anthropic-ai/sdk"
import { GoogleGenerativeAI } from "@google/generative-ai"

export const SUPPORTED_PROVIDERS = ["chatgpt", "groq", "meta", "deepseek", "mistral", "gemini", "claude"];

export type ChatTurn = { role: "user" | "assistant"; content: string };

type GenerateArgs = {
    provider: string;
    model: string;
    apiKey: string;
    systemPrompt: string;
    message: string;
    history?: ChatTurn[];
};

/* OpenAI-compatible providers differ only by base URL. */
const OPENAI_COMPATIBLE: Record<string, string | undefined> = {
    chatgpt: undefined,
    meta: "https://openrouter.ai/api/v1",
    deepseek: "https://api.deepseek.com",
    mistral: "https://api.mistral.ai/v1",
};

/* Claude and Gemini require the conversation to start with a user turn. */
function startWithUser(history: ChatTurn[]) {
    const first = history.findIndex(t => t.role === "user");
    return first === -1 ? [] : history.slice(first);
}

/*
  Returns an async iterable of text tokens, whatever the provider.
  Throws (before streaming starts) on auth/model errors so callers can report them.
*/
export async function generateAIResponse({ provider, model, apiKey, systemPrompt, message, history = [] }: GenerateArgs): Promise<AsyncIterable<string>> {

    const messages = [
        ...history.map(t => ({ role: t.role, content: t.content })),
        { role: "user" as const, content: message },
    ];

    if (provider in OPENAI_COMPATIBLE) {

        const client = new OpenAI({ apiKey, baseURL: OPENAI_COMPATIBLE[provider] });
        const stream = await client.chat.completions.create({
            model,
            stream: true,
            messages: [{ role: "system", content: systemPrompt }, ...messages],
        });

        return (async function* () {
            for await (const chunk of stream) {
                const token = chunk.choices?.[0]?.delta?.content;
                if (token) yield token;
            }
        })();

    }

    if (provider === "groq") {

        const groq = new Groq({ apiKey });
        const stream = await groq.chat.completions.create({
            model,
            stream: true,
            messages: [{ role: "system", content: systemPrompt }, ...messages],
        });

        return (async function* () {
            for await (const chunk of stream) {
                const token = chunk.choices?.[0]?.delta?.content;
                if (token) yield token;
            }
        })();

    }

    if (provider === "gemini") {

        const genAI = new GoogleGenerativeAI(apiKey);
        const geminiModel = genAI.getGenerativeModel({ model, systemInstruction: systemPrompt });

        const chat = geminiModel.startChat({
            history: startWithUser(history).map(t => ({
                role: t.role === "assistant" ? "model" : "user",
                parts: [{ text: t.content }],
            })),
        });

        const result = await chat.sendMessageStream(message);

        return (async function* () {
            for await (const chunk of result.stream) {
                const token = chunk.text();
                if (token) yield token;
            }
        })();

    }

    if (provider === "claude") {

        const anthropic = new Anthropic({ apiKey });
        const stream = anthropic.messages.stream({
            model,
            system: systemPrompt,
            max_tokens: 1024,
            messages: [...startWithUser(history), { role: "user", content: message }],
        });

        // Surface auth/model errors before we start streaming to the client.
        await stream.withResponse();

        return (async function* () {
            for await (const event of stream) {
                if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
                    yield event.delta.text;
                }
            }
        })();

    }

    throw new Error("Unsupported provider");

}
