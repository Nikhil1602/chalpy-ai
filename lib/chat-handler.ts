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
    saveTranscripts: boolean;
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

type LogData = {
    workspaceId: string; chatbotId: string; source: "widget" | "playground"; conversationId: string | null;
    promptTokens: number; completionTokens: number;
    question: string | null; answer: string | null; latencyMs: number; answered: boolean; sourcesUsed: number;
};

/* Usage + quality record for the dashboard and Conversations inbox. Never blocks or fails the chat. */
async function logMessage(data: LogData): Promise<string | null> {
    try {
        const row = await prisma.messageLog.create({ data, select: { id: true } });
        return row.id;
    } catch (e) {
        console.warn("Could not record message usage:", e instanceof Error ? e.message.split("\n")[0] : e);
        return null;
    }
}

/* Replies that admit the bot couldn't help: surfaced to the owner as knowledge gaps. */
const DIDNT_KNOW = /\b(i (do not|don['’]t) (have|know)|i['’]m (not sure|unable|sorry, but i (don['’]t|do not|can['’]t)))|(can(not|['’]t)|unable to) (find|answer|help with|provide)|not (in|part of|covered (in|by)) (the|my|our) (knowledge|information|documents?|context)|no (relevant )?information (about|on|regarding)|outside (the|my) knowledge/i;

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

    const startedAt = Date.now();

    /* Retrieve context from the chatbot's knowledge files */
    let context = "";
    let sourcesUsed = 0;

    if (knowledgeIds.length > 0) {
        try {
            const queryVector = await embeddings.embedQuery(message);
            const chunks = await searchChunks(chatbot.workspaceId, knowledgeIds, queryVector, 8);
            // Passages that are clearly unrelated (cosine distance > 0.65 for bge-small) don't count as sources.
            sourcesUsed = chunks.filter(c => Number(c.distance) <= 0.65).length;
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
            const latencyMs = Date.now() - startedAt;
            const answered = Boolean(fullResponse.trim())
                && !(knowledgeIds.length > 0 && sourcesUsed === 0)
                && !DIDNT_KNOW.test(fullResponse.slice(0, 400));

            // Log before closing so the client gets the id (used for 👍/👎 feedback).
            const messageId = fullResponse
                ? await logMessage({
                    workspaceId: chatbot.workspaceId, chatbotId: chatbot.id, source, conversationId,
                    promptTokens, completionTokens, latencyMs, answered, sourcesUsed,
                    question: chatbot.saveTranscripts ? message.slice(0, MAX_MESSAGE_LENGTH) : null,
                    answer: chatbot.saveTranscripts ? fullResponse.slice(0, 8000) : null,
                })
                : null;

            controller.enqueue(encoder.encode(`\n__META__${JSON.stringify({
                promptTokens,
                completionTokens,
                totalTokens: promptTokens + completionTokens,
                latencyMs,
                sourcesUsed,
                messageId,
            })}`));

            controller.close();

        },
    });

    return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

}
