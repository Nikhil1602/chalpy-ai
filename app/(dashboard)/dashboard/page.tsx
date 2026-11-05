"use client"

import { MetricChart, StatCard } from "@/components/charts";
import { ChatbotCard } from "@/components/chatbot/ChatbotCard";
import { PageHeader } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Plus, Bot, MessageSquare, MessagesSquare, BookOpen, CheckCircle2, Circle, ArrowRight, ThumbsUp, Target, Timer, Lightbulb } from "lucide-react";
import { motion } from "motion/react";
import { useWorkspace } from "@/store/WorkspaceContext";
import { useStats } from "@/hooks";
import SidebarContainer from "@/components/layout/SidebarContainer";
import Link from "next/link";

function trend(current: number, previous: number): { text: string; type: "positive" | "negative" | "neutral" } {
    if (current === 0 && previous === 0) return { text: "No activity yet", type: "neutral" };
    if (previous === 0) return { text: "New this week", type: "positive" };
    const pct = Math.round(((current - previous) / previous) * 100);
    if (pct === 0) return { text: "Same as previous 7 days", type: "neutral" };
    return { text: `${pct > 0 ? "+" : ""}${pct}% vs previous 7 days`, type: pct > 0 ? "positive" : "negative" };
}

const Dashboard = () => {

    const { chatbots, deleteChatbot, currentWorkspace } = useWorkspace();
    const { data: stats, isLoading, isError } = useStats();

    const totals = stats?.totals;
    const usage = stats?.usage;
    const quality = stats?.quality;
    const messagesTrend = trend(usage?.messages ?? 0, usage?.prevMessages ?? 0);
    const conversationsTrend = trend(usage?.conversations ?? 0, usage?.prevConversations ?? 0);

    // Onboarding checklist until the workspace is fully set up.
    const steps = [
        { done: (totals?.readyFiles ?? 0) > 0, label: "Upload a document to your knowledge base", href: "/knowledge-base", cta: "Upload" },
        { done: (totals?.chatbots ?? 0) > 0, label: "Create your first chatbot", href: "/chatbot/new", cta: "Create" },
        { done: (usage?.messages ?? 0) > 0, label: "Test it in the playground", href: chatbots[0] ? `/chatbot/${chatbots[0].id}/playground` : "/chatbot", cta: "Test" },
        { done: (totals?.activeChatbots ?? 0) > 0 && (totals?.chatbots ?? 0) > 0, label: "Activate it and add the embed code to your website", href: chatbots[0] ? `/chatbot/${chatbots[0].id}?step=deploy` : "/chatbot", cta: "Deploy" },
    ];
    const showChecklist = !isLoading && stats && steps.some(s => !s.done);

    return (
        <SidebarContainer>

            <PageHeader title="Dashboard" description={currentWorkspace ? `Overview of ${currentWorkspace.name}` : "Overview of your workspace"}>
                <Button asChild className="bg-orange-500 text-white cursor-pointer hover:bg-orange-600">
                    <Link href="/chatbot/new"><Plus className="w-4 h-4 mr-2" /> New Chatbot</Link>
                </Button>
            </PageHeader>

            {isError && (
                <p className="mb-6 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-600 dark:text-red-400">Couldn&apos;t load stats. Refresh to try again.</p>
            )}

            {showChecklist && (
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 rounded-xl border border-orange-500/30 bg-orange-500/5 p-4 sm:p-5">
                    <h2 className="font-semibold text-foreground">Getting started</h2>
                    <p className="text-sm text-muted-foreground mb-3">{steps.filter(s => s.done).length} of {steps.length} done</p>
                    <ul className="space-y-2">
                        {steps.map((s) => (
                            <li key={s.label} className="flex items-center justify-between gap-3">
                                <span className={`flex items-center gap-2 text-sm ${s.done ? "text-muted-foreground line-through" : "text-foreground"}`}>
                                    {s.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />}
                                    {s.label}
                                </span>
                                {!s.done && (
                                    <Link href={s.href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-orange-600 dark:text-orange-400 hover:underline">
                                        {s.cta} <ArrowRight className="h-3.5 w-3.5" />
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>
                </motion.div>
            )}

            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-4 sm:gap-6 mb-8">
                <StatCard loading={isLoading} title="Chatbots" value={totals?.chatbots ?? 0} change={totals ? `${totals.activeChatbots} active` : undefined} icon={Bot} index={0} />
                <StatCard loading={isLoading} title="Messages · 7 days" value={(usage?.messages ?? 0).toLocaleString()} change={messagesTrend.text} changeType={messagesTrend.type} icon={MessageSquare} index={1} />
                <StatCard loading={isLoading} title="Conversations · 7 days" value={(usage?.conversations ?? 0).toLocaleString()} change={conversationsTrend.text} changeType={conversationsTrend.type} icon={MessagesSquare} index={2} />
                <StatCard loading={isLoading} title="Documents ready" value={`${totals?.readyFiles ?? 0}${totals && totals.files !== totals.readyFiles ? ` / ${totals.files}` : ""}`} change={totals ? `${totals.guardrails} guardrail${totals.guardrails === 1 ? "" : "s"}` : undefined} icon={BookOpen} index={3} />
            </div>

            {/* Answer quality */}
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">Answer quality <span className="text-sm font-normal text-muted-foreground">· last 7 days</span></h2>
                <Link href="/conversations" className="text-sm font-medium text-orange-600 dark:text-orange-400 hover:underline">Open conversations</Link>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-4 sm:gap-6 mb-8">
                <StatCard loading={isLoading} title="Satisfaction" icon={ThumbsUp} index={0}
                    value={quality?.satisfaction !== null && quality?.satisfaction !== undefined ? `${quality.satisfaction}%` : "–"}
                    change={quality ? (quality.rated ? `${quality.helpful} 👍 · ${quality.notHelpful} 👎 from visitors` : "No ratings yet") : undefined}
                    changeType={quality?.satisfaction === null || quality?.satisfaction === undefined ? "neutral" : quality.satisfaction >= 70 ? "positive" : "negative"} />
                <StatCard loading={isLoading} title="Answer rate" icon={Target} index={1}
                    value={quality?.answerRate !== null && quality?.answerRate !== undefined ? `${quality.answerRate}%` : "–"}
                    change={quality ? (quality.unanswered ? `${quality.unanswered} question${quality.unanswered === 1 ? "" : "s"} not answered` : "Every question answered") : undefined}
                    changeType={quality?.answerRate === null || quality?.answerRate === undefined ? "neutral" : quality.answerRate >= 85 ? "positive" : "negative"} />
                <StatCard loading={isLoading} title="Avg response time" icon={Timer} index={2}
                    value={quality?.avgLatencyMs ? `${(quality.avgLatencyMs / 1000).toFixed(1)}s` : "–"}
                    change={quality?.avgLatencyMs ? "Until the full answer is ready" : "No answers yet"} />
            </div>

            {/* Knowledge gaps: questions the bot couldn't answer */}
            {quality && quality.gaps.length > 0 && (
                <div className="mb-8 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 sm:p-5">
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                        <div>
                            <h2 className="flex items-center gap-2 font-semibold text-foreground"><Lightbulb className="h-4 w-4 text-amber-500" /> Knowledge gaps</h2>
                            <p className="text-sm text-muted-foreground">Visitors asked these in the last 30 days and your bots couldn&apos;t answer. Add documents that cover them.</p>
                        </div>
                        <Link href="/knowledge-base" className="inline-flex items-center gap-1 text-sm font-medium text-orange-600 dark:text-orange-400 hover:underline">Add documents <ArrowRight className="h-3.5 w-3.5" /></Link>
                    </div>
                    <ul className="divide-y divide-amber-500/20">
                        {quality.gaps.map(g => (
                            <li key={g.question} className="flex items-center justify-between gap-3 py-2">
                                <Link href={`/conversations?filter=attention&q=${encodeURIComponent(g.question.slice(0, 60))}`} className="min-w-0 truncate text-sm text-foreground hover:underline" title={g.question}>{g.question}</Link>
                                <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">{g.count}×</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6 mb-8">
                <MetricChart loading={isLoading} title="Messages (last 7 days)" data={(usage?.daily ?? []).map(d => ({ date: d.date, value: d.messages }))} type="area" emptyText={usage?.available === false ? "Usage tracking is not set up yet" : "No messages yet. Try your bot in the playground."} />
                <MetricChart loading={isLoading} title="Conversations (last 7 days)" data={(usage?.daily ?? []).map(d => ({ date: d.date, value: d.conversations }))} type="bar" emptyText={usage?.available === false ? "Usage tracking is not set up yet" : "No conversations yet"} />
            </div>

            {chatbots.length > 0 && (
                <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg sm:text-xl font-semibold text-foreground">Your chatbots</h2>
                        <Link href="/chatbot" className="text-sm font-medium text-orange-600 dark:text-orange-400 hover:underline">View all</Link>
                    </div>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 sm:gap-6">
                        {chatbots.slice(0, 4).map((chatbot, index) => (
                            <ChatbotCard deleteChatbot={deleteChatbot} key={chatbot.id} chatbot={chatbot} index={index} messages7d={usage?.perBot[chatbot.id] ?? 0} />
                        ))}
                    </div>
                </div>
            )}

        </SidebarContainer>
    );

}

export default Dashboard
