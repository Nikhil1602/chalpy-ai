import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";

const DAY = 24 * 60 * 60 * 1000;

function startOfUtcDay(d: Date) {
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/* Real numbers for the dashboard: workspace totals + last-7-days usage (UTC days). */
export async function GET() {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;
    const { workspaceId } = auth;

    try {

        const today = startOfUtcDay(new Date());
        const weekStart = new Date(today.getTime() - 6 * DAY);       // 7 days incl. today
        const prevWeekStart = new Date(weekStart.getTime() - 7 * DAY);

        const [chatbots, files, guardrails] = await Promise.all([
            prisma.chatbot.findMany({ where: { workspaceId }, select: { id: true, configuration: { select: { status: true } } } }),
            prisma.knowledgeFile.groupBy({ by: ["status"], where: { workspaceId }, _count: true }),
            prisma.guardrail.count({ where: { workspaceId } }),
        ]);

        const fileCounts = Object.fromEntries(files.map(f => [f.status, f._count]));

        const totals = {
            chatbots: chatbots.length,
            activeChatbots: chatbots.filter(b => (b.configuration?.status ?? "active") === "active").length,
            files: files.reduce((n, f) => n + f._count, 0),
            readyFiles: fileCounts.ready ?? 0,
            guardrails,
        };

        // Usage (table may not exist yet on an un-migrated database: degrade to zeros).
        let usage = {
            available: true,
            messages: 0, conversations: 0, tokens: 0,
            prevMessages: 0, prevConversations: 0,
            daily: [] as { date: string; messages: number; conversations: number }[],
            perBot: {} as Record<string, number>,
        };

        // Answer quality over the last 7 days + recurring questions the bot couldn't answer (30 days).
        let quality = {
            rated: 0, helpful: 0, notHelpful: 0,
            satisfaction: null as number | null,   // % helpful of rated answers
            answerRate: null as number | null,     // % of answers that weren't "I don't know"
            avgLatencyMs: null as number | null,
            unanswered: 0,
            gaps: [] as { question: string; count: number; lastAt: string }[],
        };

        try {

            const [thisWeek, prevWeek, rows, perBot] = await Promise.all([
                prisma.messageLog.aggregate({
                    where: { workspaceId, createdAt: { gte: weekStart } },
                    _count: true,
                    _sum: { promptTokens: true, completionTokens: true },
                }),
                prisma.messageLog.count({ where: { workspaceId, createdAt: { gte: prevWeekStart, lt: weekStart } } }),
                prisma.$queryRaw<{ day: Date; messages: bigint; conversations: bigint }[]>`
                    SELECT date_trunc('day', "createdAt" AT TIME ZONE 'UTC') AS day,
                           COUNT(*) AS messages,
                           COUNT(DISTINCT "conversationId") AS conversations
                    FROM "MessageLog"
                    WHERE "workspaceId" = ${workspaceId} AND "createdAt" >= ${prevWeekStart}
                    GROUP BY 1
                `,
                prisma.messageLog.groupBy({
                    by: ["chatbotId"],
                    where: { workspaceId, createdAt: { gte: weekStart } },
                    _count: true,
                }),
            ]);

            const byDay = new Map(rows.map(r => [startOfUtcDay(new Date(r.day)).getTime(), r]));

            const daily = Array.from({ length: 7 }, (_, i) => {
                const d = new Date(weekStart.getTime() + i * DAY);
                const r = byDay.get(d.getTime());
                return {
                    date: d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
                    messages: Number(r?.messages ?? 0),
                    conversations: Number(r?.conversations ?? 0),
                };
            });

            const prevConversations = rows
                .filter(r => new Date(r.day).getTime() < weekStart.getTime())
                .reduce((n, r) => n + Number(r.conversations), 0);

            // Keep the free database tier small: usage older than 90 days is dropped.
            prisma.messageLog.deleteMany({ where: { workspaceId, createdAt: { lt: new Date(today.getTime() - 90 * DAY) } } }).catch(() => { });

            const [helpful, notHelpful, unanswered, latency, gapRows] = await Promise.all([
                prisma.messageLog.count({ where: { workspaceId, createdAt: { gte: weekStart }, feedback: 1 } }),
                prisma.messageLog.count({ where: { workspaceId, createdAt: { gte: weekStart }, feedback: -1 } }),
                prisma.messageLog.count({ where: { workspaceId, createdAt: { gte: weekStart }, answered: false } }),
                prisma.messageLog.aggregate({ where: { workspaceId, createdAt: { gte: weekStart }, latencyMs: { not: null } }, _avg: { latencyMs: true } }),
                prisma.messageLog.findMany({
                    where: { workspaceId, answered: false, question: { not: null }, createdAt: { gte: new Date(today.getTime() - 30 * DAY) } },
                    orderBy: { createdAt: "desc" },
                    take: 200,
                    select: { question: true, createdAt: true },
                }),
            ]);

            // Group near-identical questions ("What's your phone number?" == "whats your phone number").
            const byKey = new Map<string, { question: string; count: number; lastAt: string }>();
            for (const g of gapRows) {
                const key = (g.question ?? "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
                if (!key) continue;
                const hit = byKey.get(key);
                if (hit) hit.count += 1;
                else byKey.set(key, { question: g.question!.slice(0, 200), count: 1, lastAt: g.createdAt.toISOString() });
            }

            const rated = helpful + notHelpful;
            quality = {
                rated, helpful, notHelpful,
                satisfaction: rated ? Math.round((helpful / rated) * 100) : null,
                answerRate: thisWeek._count ? Math.round(((thisWeek._count - unanswered) / thisWeek._count) * 100) : null,
                avgLatencyMs: latency._avg.latencyMs !== null ? Math.round(latency._avg.latencyMs) : null,
                unanswered,
                gaps: [...byKey.values()].sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt)).slice(0, 6),
            };

            usage = {
                available: true,
                messages: thisWeek._count,
                conversations: daily.reduce((n, d) => n + d.conversations, 0),
                tokens: (thisWeek._sum.promptTokens ?? 0) + (thisWeek._sum.completionTokens ?? 0),
                prevMessages: prevWeek,
                prevConversations,
                daily,
                perBot: Object.fromEntries(perBot.map(p => [p.chatbotId, p._count])),
            };

        } catch (e) {
            console.warn("Usage stats unavailable:", e instanceof Error ? e.message.split("\n")[0] : e);
            usage.available = false;
            usage.daily = Array.from({ length: 7 }, (_, i) => ({
                date: new Date(weekStart.getTime() + i * DAY).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
                messages: 0, conversations: 0,
            }));
        }

        return NextResponse.json({ totals, usage, quality }, { headers: { "Cache-Control": "no-store" } });

    } catch (error) {

        console.error("Stats error:", error);
        return NextResponse.json({ error: "Failed to load stats" }, { status: 500 });

    }

}
