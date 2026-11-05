import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";

/* Full transcript of one conversation (or one standalone message, id "msg:<id>"). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const decoded = decodeURIComponent(id);

    const where = decoded.startsWith("msg:")
        ? { id: decoded.slice(4), workspaceId: auth.workspaceId }
        : { conversationId: decoded, workspaceId: auth.workspaceId };

    const messages = await prisma.messageLog.findMany({
        where,
        orderBy: { createdAt: "asc" },
        take: 500,
        select: {
            id: true, chatbotId: true, source: true, question: true, answer: true, answered: true,
            feedback: true, latencyMs: true, sourcesUsed: true, createdAt: true,
        },
    });

    if (messages.length === 0) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const bot = await prisma.chatbot.findFirst({
        where: { id: messages[0].chatbotId, workspaceId: auth.workspaceId },
        select: { id: true, name: true, saveTranscripts: true },
    });

    return NextResponse.json({ id: decoded, chatbot: bot, messages }, { headers: { "Cache-Control": "no-store" } });

}
