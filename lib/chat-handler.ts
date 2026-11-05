import { embeddings } from "@/lib/embeddings";
import { generateAIResponse, ChatTurn, SUPPORTED_PROVIDERS } from "@/lib/ai-router";
import { searchChunks } from "@/lib/indexing";
import { decryptSecret } from "@/lib/crypto";
import { ALLOWED_TONES } from "@/lib/constants";
import { Tone } from "@/types";
import { prisma } from "@/lib/prisma";

export const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_TURNS = 10;

export type ChatbotForChat = {
    id: string;
    name: string;
    role: string;
    workspaceId: string;
    provider: string;
    model: string;
    apiKey: string | null;
    tone: string;
    enableMemory: boolean;
    systemPrompt: string | null;
    knowledgeLinks: { fileId: string }[];
    guardrailLinks: { guardrail: { name: string; description: string | null } }[];
};

const toneInstructions: Record<Tone, string> = {
    professional: "Respond in a clear, concise, and professional manner.",
    casual: "Respond in a relaxed and conversational tone.",
    friendly: "Respond in a warm, friendly, and helpful tone.",
    formal: "Respond in a formal and structured manner.",
};

/* Keep only well-formed recent turns from client-supplied history. */
export function sanitizeHistory(history: unknown): ChatTurn[] {
    if (!Array.isArray(history)) return [];
    return history
        .filter((t): t is ChatTurn =>
            t && (t.role === "user" || t.role === "assistant") && typeof t.content === "string" && t.content.trim() !== "")
        .slice(-MAX_HISTORY_TURNS)
        .map(t => ({ role: t.role, content: t.content.slice(0, MAX_MESSAGE_LENGTH) }));
}

function textResponse(text: string, status = 200) {
    return new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

/* Accept only a short opaque id from the client (no personal data). */
export function sanitizeConversationId(value: unknown): string | null {
    return typeof value === "string" && /^[A-Za-z0-9-]{8,64}$/.test(value) ? value : null;
}

/* Usage stats for the dashboard. Never blocks or fails the chat. */
async function logMessage(data: { workspaceId: string; chatbotId: string; source: "widget" | "playground"; conversationId: string | null; promptTokens: number; completionTokens: number }) {
    try {
        await prisma.messageLog.create({ data });
    } catch (e) {
        console.warn("Could not record message usage:", e instanceof Error ? e.message.split("\n")[0] : e);
    }
}

function estimateTokens(text: string) {
    return Math.ceil(text.length / 4);
}

export async function handleChat({ chatbot, message, history = [], source, conversationId = null }: { chatbot: ChatbotForChat; message: string; history?: ChatTurn[]; source: "widget" | "playground"; conversationId?: string | null }) {

    if (!message?.trim()) {
        return textResponse("Message is required.", 400);
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
        return textResponse(`Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`, 400);
    }

    if (!SUPPORTED_PROVIDERS.includes(chatbot.provider)) {
        return textResponse("This chatbot uses an unsupported AI provider.", 400);
    }

    let apiKey: string | null = null;
    try {
        apiKey = decryptSecret(chatbot.apiKey);
    } catch (e) {
        console.error("Failed to decrypt chatbot API key:", e);
    }

    if (!apiKey) {
        return textResponse("This chatbot has no valid API key configured. Please update it in the chatbot settings.", 400);
    }

    const tone: Tone = ALLOWED_TONES.includes(chatbot.tone as Tone) ? (chatbot.tone as Tone) : "professional";
    const knowledgeIds = chatbot.knowledgeLinks.map(k => k.fileId);

    /* Retrieve context from the chatbot's knowledge files */
    let context = "";

    if (knowledgeIds.length > 0) {
        try {
            const queryVector = await embeddings.embedQuery(message);
            const chunks = await searchChunks(chatbot.workspaceId, knowledgeIds, queryVector, 8);
            context = chunks.map(c => c.content).join("\n\n---\n\n");
        } catch (e) {
            console.error("Knowledge retrieval failed:", e);
        }
    }

    const guardrails = chatbot.guardrailLinks
        .map(l => `- ${l.guardrail.name}${l.guardrail.description ? `: ${l.guardrail.description}` : ""}`)
        .join("\n");

    const systemPrompt = [
        `You are "${chatbot.name}", acting as: ${chatbot.role || "Assistant"}.`,
        chatbot.systemPrompt?.trim() || "You are a helpful AI assistant.",
        toneInstructions[tone],
        guardrails && `You must always follow these rules:\n${guardrails}`,
        knowledgeIds.length > 0
            ? [
                "Answer using the knowledge base context below. If the answer is not in the context and cannot be reasonably inferred from it, say you don't have that information. Do not make things up.",
                `Knowledge base context:\n${context || "(no relevant passages found)"}`,
            ].join("\n\n")
            : "",
    ].filter(Boolean).join("\n\n");

    const turns = chatbot.enableMemory ? history : [];

    let tokens: AsyncIterable<string>;

    try {
        tokens = await generateAIResponse({
            provider: chatbot.provider,
            model: chatbot.model,
            apiKey,
            systemPrompt,
            message,
            history: turns,
        });
    } catch (error) {
        console.error("AI provider error:", error);
        const status = (error as { status?: number })?.status;
        const reason = status === 401 || status === 403
            ? "The AI provider rejected the API key. Please check the key in the chatbot settings."
            : status === 404
                ? "The selected AI model was not found for this provider."
                : status === 429
                    ? "The AI provider is rate limiting requests. Please try again shortly."
                    : "The AI provider could not generate a response. Please try again.";
        return textResponse(reason, 502);
    }

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
        async start(controller) {

            let fullResponse = "";

            try {
                for await (const token of tokens) {
                    fullResponse += token;
                    controller.enqueue(encoder.encode(token));
                }
            } catch (error) {
                console.error("AI stream error:", error);
                controller.enqueue(encoder.encode("\n\n_Sorry, the response was interrupted. Please try again._"));
            }

            const promptTokens = estimateTokens(systemPrompt + message + turns.map(t => t.content).join(""));
            const completionTokens = estimateTokens(fullResponse);

            controller.enqueue(encoder.encode(`\n__META__${JSON.stringify({
                promptTokens,
                completionTokens,
                totalTokens: promptTokens + completionTokens,
            })}`));

            controller.close();

            if (fullResponse) {
                await logMessage({ workspaceId: chatbot.workspaceId, chatbotId: chatbot.id, source, conversationId, promptTokens, completionTokens });
            }

        },
    });

    return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

}
