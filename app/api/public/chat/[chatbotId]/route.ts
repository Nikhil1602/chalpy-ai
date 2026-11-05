import { handleChat, sanitizeConversationId, sanitizeHistory } from "@/lib/chat-handler";
import { prisma } from "@/lib/prisma";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

/* Public chat used by the embedded widget. The bot id comes from the URL; nothing else is trusted. */
export async function POST(req: Request, { params }: { params: Promise<{ chatbotId: string }> }) {

    const { chatbotId } = await params;
    const ip = getClientIp(req);

    const perVisitor = rateLimit(`public-chat:${chatbotId}:${ip}`, 20, 60_000);
    if (!perVisitor.ok) return tooManyRequests(perVisitor.retryAfter);

    const perBot = rateLimit(`public-chat:${chatbotId}`, 300, 60_000);
    if (!perBot.ok) return tooManyRequests(perBot.retryAfter);

    try {

        const { message, history, conversationId } = await req.json();

        const chatbot = await prisma.chatbot.findUnique({
            where: { id: chatbotId },
            include: { knowledgeLinks: true, guardrailLinks: { include: { guardrail: true } }, configuration: { select: { status: true } } },
        });

        if (!chatbot) {
            return new Response("Chatbot not found", { status: 404 });
        }

        // Draft / paused bots are not reachable from the public widget (the owner's playground still works).
        if ((chatbot.configuration?.status ?? "active") !== "active") {
            return new Response("This chatbot is currently unavailable.", { status: 403 });
        }

        return handleChat({ chatbot, message: String(message ?? ""), history: sanitizeHistory(history), source: "widget", conversationId: sanitizeConversationId(conversationId) });

    } catch (error) {

        console.error("Public chat error:", error);
        return new Response("Chat failed", { status: 500 });

    }

}
