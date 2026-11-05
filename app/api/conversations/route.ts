import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";

const DAY = 24 * 60 * 60 * 1000;
const MAX_ROWS = 2000;   // messages scanned per request (plenty for a dashboard view)
const PAGE = 50;         // conversations returned

export type ConversationSummary = {
    id: string;
    chatbotId: string;
    chatbotName: string;
    source: string;
    startedAt: string;
    lastAt: string;
    messages: number;
    firstQuestion: string | null;
    unanswered: number;
    helpful: number;
    notHelpful: number;
};

/*
  Conversations in the workspace, newest first. Messages without a conversation id are shown
  on their own. Filters: botId, days (7/30/90), filter=attention|helpful, q (searches questions).
*/
export async function GET(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    const url = new URL(req.url);
    const botId = url.searchParams.get("botId") || undefined;
    const days = Math.min(90, Math.max(1, Number(url.searchParams.get("days")) || 30));
    const filter = url.searchParams.get("filter");
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);

    const where: Prisma.MessageLogWhereInput = {
        workspaceId: auth.workspaceId,
        createdAt: { gte: new Date(Date.now() - days * DAY) },
        ...(botId ? { chatbotId: botId } : {}),
    };

    try {

        const [rows, bots] = await Promise.all([
            prisma.messageLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                take: MAX_ROWS,
                select: { id: true, chatbotId: true, conversationId: true, source: true, question: true, answered: true, feedback: true, createdAt: true },
            }),
            prisma.chatbot.findMany({ where: { workspaceId: auth.workspaceId }, select: { id: true, name: true } }),
        ]);

        const botNames = new Map(bots.map(b => [b.id, b.name]));
        const groups = new Map<string, ConversationSummary & { questions: string[] }>();

        // rows are newest-first, so the first row seen is the latest and the last is the start.
        for (const r of rows) {
            const key = r.conversationId ?? `msg:${r.id}`;
            let g = groups.get(key);
            if (!g) {
                g = {
                    id: key, chatbotId: r.chatbotId, chatbotName: botNames.get(r.chatbotId) ?? "Deleted chatbot", source: r.source,
                    startedAt: r.createdAt.toISOString(), lastAt: r.createdAt.toISOString(),
                    messages: 0, firstQuestion: null, unanswered: 0, helpful: 0, notHelpful: 0, questions: [],
                };
                groups.set(key, g);
            }
            g.messages += 1;
            g.startedAt = r.createdAt.toISOString();
            if (r.question) { g.firstQuestion = r.question; g.questions.push(r.question.toLowerCase()); }
            if (!r.answered) g.unanswered += 1;
            if (r.feedback === 1) g.helpful += 1;
            if (r.feedback === -1) g.notHelpful += 1;
        }

        let list = [...groups.values()];
        if (filter === "attention") list = list.filter(c => c.unanswered > 0 || c.notHelpful > 0);
        if (filter === "helpful") list = list.filter(c => c.helpful > 0);
        if (q) list = list.filter(c => c.questions.some(text => text.includes(q.toLowerCase())));

        const conversations = list.slice(0, PAGE).map(({ questions: _questions, ...c }) => c); // eslint-disable-line @typescript-eslint/no-unused-vars

        return NextResponse.json({
            conversations,
            total: list.length,
            truncated: rows.length === MAX_ROWS,
            bots: bots.map(b => ({ id: b.id, name: b.name })),
        }, { headers: { "Cache-Control": "no-store" } });

    } catch (error) {

        console.error("Conversations error:", error);
        return NextResponse.json({ error: "Failed to load conversations" }, { status: 500 });

    }

}
