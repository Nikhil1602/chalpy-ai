"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import Link from "next/link";
import { motion } from "motion/react";
import { AlertTriangle, ArrowLeft, BookOpen, Bot, Clock, FileText, Inbox, MessagesSquare, Search, ThumbsDown, ThumbsUp, User } from "lucide-react";
import { SidebarContainer, PageHeader } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MarkdownRenderer } from "@/components/chatbot/MarkdownRenderer";
import { timeAgo } from "@/hooks/useBuilderDraft";
import { cn } from "@/lib/utils";

type Summary = {
    id: string; chatbotId: string; chatbotName: string; source: string; startedAt: string; lastAt: string;
    messages: number; firstQuestion: string | null; unanswered: number; helpful: number; notHelpful: number;
};
type ListResponse = { conversations: Summary[]; total: number; truncated: boolean; bots: { id: string; name: string }[] };
type Transcript = {
    id: string;
    chatbot: { id: string; name: string; saveTranscripts: boolean } | null;
    messages: { id: string; source: string; question: string | null; answer: string | null; answered: boolean; feedback: number | null; latencyMs: number | null; sourcesUsed: number; createdAt: string }[];
};

const FILTERS = [
    { value: "all", label: "All" },
    { value: "attention", label: "Needs attention" },
    { value: "helpful", label: "Rated helpful" },
];

function TranscriptView({ id, onBack }: { id: string; onBack: () => void }) {

    const { data, isLoading, isError } = useQuery({
        queryKey: ["conversation", id],
        queryFn: async () => (await axios.get<Transcript>(`/api/conversations/${encodeURIComponent(id)}`)).data,
    });

    if (isLoading) return <div className="space-y-3 p-4"><Skeleton className="h-16 w-2/3 bg-muted" /><Skeleton className="ml-auto h-24 w-3/4 bg-muted" /><Skeleton className="h-16 w-1/2 bg-muted" /></div>;
    if (isError || !data) return <p className="p-6 text-sm text-muted-foreground">Couldn&apos;t load this conversation.</p>;

    const transcriptsOff = data.messages.every(m => !m.question && !m.answer);

    return (
        <div className="flex h-full flex-col">
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                <button type="button" onClick={onBack} aria-label="Back to list" className="lg:hidden -ml-1 rounded-md p-1.5 cursor-pointer hover:bg-muted"><ArrowLeft className="h-4 w-4" /></button>
                <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{data.chatbot?.name ?? "Deleted chatbot"}</p>
                    <p className="text-xs text-muted-foreground">
                        {data.messages.length} message{data.messages.length === 1 ? "" : "s"} · {new Date(data.messages[0].createdAt).toLocaleString()} · {data.messages[0].source === "widget" ? "Website widget" : "Playground"}
                    </p>
                </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-4">
                {transcriptsOff && (
                    <p className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
                        Conversation history is turned off for this chatbot, so only usage and ratings are kept. Turn on &quot;Save conversation history&quot; in the chatbot settings to see messages.
                    </p>
                )}
                {data.messages.map((m) => (
                    <div key={m.id} className="space-y-2">
                        {m.question && (
                            <div className="flex items-start justify-end gap-2">
                                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-orange-500 px-3.5 py-2 text-sm text-white whitespace-pre-wrap break-words">{m.question}</div>
                                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted"><User className="h-3.5 w-3.5 text-muted-foreground" /></span>
                            </div>
                        )}
                        <div className="flex items-start gap-2">
                            <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-500/15"><Bot className="h-3.5 w-3.5 text-orange-500" /></span>
                            <div className="max-w-[85%] space-y-1.5">
                                {m.answer
                                    ? <div className="rounded-2xl rounded-tl-sm bg-muted px-3.5 py-2 text-foreground"><MarkdownRenderer content={m.answer} /></div>
                                    : <div className="rounded-2xl rounded-tl-sm bg-muted px-3.5 py-2 text-sm italic text-muted-foreground">Answer not stored</div>}
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                                    {!m.answered && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 font-medium text-amber-600 dark:text-amber-400"><AlertTriangle className="h-3 w-3" /> Not answered</span>}
                                    {m.feedback === 1 && <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><ThumbsUp className="h-3 w-3" /> Helpful</span>}
                                    {m.feedback === -1 && <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400"><ThumbsDown className="h-3 w-3" /> Not helpful</span>}
                                    {m.latencyMs !== null && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {(m.latencyMs / 1000).toFixed(1)}s</span>}
                                    <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" /> {m.sourcesUsed} source{m.sourcesUsed === 1 ? "" : "s"}</span>
                                    <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                                </div>
                                {!m.answered && (
                                    <Link href="/knowledge-base" className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline">
                                        <BookOpen className="h-3 w-3" /> Add a document that answers this
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function ConversationsPage() {
    // useSearchParams needs a Suspense boundary on statically rendered pages.
    return <Suspense><Conversations /></Suspense>;
}

function Conversations() {

    const params = useSearchParams();
    const [botId, setBotId] = useState(params.get("botId") ?? "all");
    const [days, setDays] = useState("30");
    const [filter, setFilter] = useState(FILTERS.some(f => f.value === params.get("filter")) ? params.get("filter")! : "all");
    const [query, setQuery] = useState(params.get("q") ?? "");
    const [selected, setSelected] = useState<string | null>(null);

    const { data, isLoading, isError } = useQuery({
        queryKey: ["conversations", botId, days, filter, query],
        queryFn: async () => (await axios.get<ListResponse>("/api/conversations", {
            params: { botId: botId === "all" ? undefined : botId, days, filter: filter === "all" ? undefined : filter, q: query || undefined },
        })).data,
        placeholderData: (prev) => prev,
        refetchInterval: 30_000,
    });

    const conversations = data?.conversations ?? [];

    return (
        <SidebarContainer>
            <PageHeader title="Conversations" description="See what visitors ask, spot unanswered questions, and track how helpful answers are." />

            {/* Filters */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <div className="flex rounded-lg border border-border p-0.5" role="tablist" aria-label="Filter conversations">
                    {FILTERS.map(f => (
                        <button key={f.value} type="button" role="tab" aria-selected={filter === f.value} onClick={() => setFilter(f.value)}
                            className={cn("rounded-md px-3 py-1.5 text-sm cursor-pointer transition-colors", filter === f.value ? "bg-orange-500 text-white" : "text-muted-foreground hover:text-foreground")}>
                            {f.label}
                        </button>
                    ))}
                </div>
                <Select value={botId} onValueChange={setBotId}>
                    <SelectTrigger aria-label="Chatbot" className="h-9 w-[170px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All chatbots</SelectItem>
                        {(data?.bots ?? []).map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                    </SelectContent>
                </Select>
                <Select value={days} onValueChange={setDays}>
                    <SelectTrigger aria-label="Time range" className="h-9 w-[150px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="7">Last 7 days</SelectItem>
                        <SelectItem value="30">Last 30 days</SelectItem>
                        <SelectItem value="90">Last 90 days</SelectItem>
                    </SelectContent>
                </Select>
                <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions" className="h-9 pl-8" />
                </div>
            </div>

            <Card className="overflow-hidden py-0 gap-0">
                <div className="grid lg:grid-cols-[minmax(280px,380px)_1fr] lg:h-[calc(100vh-260px)] lg:min-h-[480px]">

                    {/* List */}
                    <div className={cn("border-border lg:border-r lg:overflow-y-auto", selected && "hidden lg:block")}>
                        {isLoading ? (
                            <div className="space-y-2 p-3">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full bg-muted" />)}</div>
                        ) : isError ? (
                            <p className="p-6 text-sm text-muted-foreground">Couldn&apos;t load conversations.</p>
                        ) : conversations.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                                <Inbox className="h-8 w-8 text-muted-foreground" />
                                <p className="font-medium text-foreground">{filter === "attention" ? "Nothing needs attention" : "No conversations yet"}</p>
                                <p className="max-w-xs text-sm text-muted-foreground">
                                    {filter === "attention" ? "Unanswered questions and 👎 ratings will show up here." : "Chats from your website widget and playground will appear here."}
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-border">
                                {conversations.map((c) => (
                                    <li key={c.id}>
                                        <button type="button" onClick={() => setSelected(c.id)}
                                            className={cn("w-full px-4 py-3 text-left transition-colors cursor-pointer hover:bg-muted/60", selected === c.id && "bg-orange-500/5")}>
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="truncate text-xs font-medium text-muted-foreground">{c.chatbotName} · {c.source === "widget" ? "Website" : "Playground"}</span>
                                                <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(new Date(c.lastAt).getTime())}</span>
                                            </div>
                                            <p className="mt-1 line-clamp-2 text-sm text-foreground">{c.firstQuestion ?? <span className="italic text-muted-foreground">Message text not stored</span>}</p>
                                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                                <span className="inline-flex items-center gap-1"><MessagesSquare className="h-3 w-3" /> {c.messages}</span>
                                                {c.unanswered > 0 && <span className="rounded-full bg-amber-500/10 px-1.5 py-0.5 font-medium text-amber-600 dark:text-amber-400">{c.unanswered} unanswered</span>}
                                                {c.notHelpful > 0 && <span className="inline-flex items-center gap-0.5 text-red-600 dark:text-red-400"><ThumbsDown className="h-3 w-3" /> {c.notHelpful}</span>}
                                                {c.helpful > 0 && <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400"><ThumbsUp className="h-3 w-3" /> {c.helpful}</span>}
                                            </div>
                                        </button>
                                    </li>
                                ))}
                                {(data?.total ?? 0) > conversations.length && (
                                    <li className="px-4 py-3 text-center text-xs text-muted-foreground">Showing the latest {conversations.length} of {data?.total}. Narrow the filters to see more.</li>
                                )}
                            </ul>
                        )}
                    </div>

                    {/* Transcript */}
                    <div className={cn("min-h-[420px] lg:min-h-0 lg:overflow-hidden", !selected && "hidden lg:block")}>
                        {selected ? (
                            <motion.div key={selected} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full">
                                <TranscriptView id={selected} onBack={() => setSelected(null)} />
                            </motion.div>
                        ) : (
                            <div className="hidden h-full flex-col items-center justify-center gap-2 text-center lg:flex">
                                <MessagesSquare className="h-8 w-8 text-muted-foreground" />
                                <p className="text-sm text-muted-foreground">Select a conversation to read it</p>
                            </div>
                        )}
                    </div>

                </div>
            </Card>
        </SidebarContainer>
    );
}
