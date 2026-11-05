import { handleChat, sanitizeConversationId, sanitizeHistory } from "@/lib/chat-handler";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

/* Playground chat: signed-in owner tests their own chatbot with its saved configuration. */
export async function POST(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const { chatbotId, message, history, conversationId } = await req.json();

        if (!chatbotId) {
            return new Response("chatbotId is required", { status: 400 });
        }

        const chatbot = await prisma.chatbot.findFirst({
            where: { id: chatbotId, workspaceId: auth.workspaceId },
            include: { knowledgeLinks: true, guardrailLinks: { include: { guardrail: true } } },
        });

        if (!chatbot) {
            return new Response("Chatbot not found", { status: 404 });
        }

        return handleChat({ chatbot, message: String(message ?? ""), history: sanitizeHistory(history), source: "playground", conversationId: sanitizeConversationId(conversationId) });

    } catch (error) {

        console.error("Chat error:", error);
        return new Response("Chat failed", { status: 500 });

    }

}
