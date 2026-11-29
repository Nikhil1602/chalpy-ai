"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Send, Bot, X, MessageSquare, Sparkles, Headphones, HelpCircle, WifiOff, ThumbsUp, ThumbsDown } from "lucide-react";
import { ChatbotPosition, LauncherIcon } from "@/types";
import { useChat } from "@/hooks";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { defaultLauncher, defaultTheme, fonts, isValidColor } from "@/lib/constants";

/* ---------- theme helpers (all values come from the DB, so validate before use) ---------- */

type PublicBot = {
    id: string;
    name: string;
    saveTranscripts?: boolean;
    configuration: Record<string, unknown> & { launcher?: Record<string, unknown> | null } | null;
};

const color = (value: unknown, fallback: string) => (typeof value === "string" && isValidColor(value) ? value : fallback);

const num = (value: unknown, fallback: number, min: number, max: number) =>
    typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

function gradientOrNull(value: unknown): string | null {
    if (typeof value !== "string" || value === "none") return null;
    // Only plain linear gradients of colours/percentages: no url(), no expressions.
    return /^linear-gradient\(\s*[-\d.]+deg\s*,[#\w\s.,%()-]+\)$/i.test(value) && !/url\s*\(/i.test(value) ? value : null;
}

function fontStack(value: unknown) {
    const match = fonts.find(f => typeof value === "string" && f.value.toLowerCase() === value.toLowerCase());
    return `${match ? `"${match.value}", ` : ""}system-ui, -apple-system, "Segoe UI", sans-serif`;
}

function isLight(hex: string) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
    if (!m) return true;
    const h = m[1].length === 3 ? m[1].split("").map(c => c + c).join("") : m[1];
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
}

const POSITIONS: ChatbotPosition[] = ["bottom-right", "bottom-left", "top-right", "top-left"];

const launcherIconMap: Record<LauncherIcon, React.ReactNode> = {
    message: <MessageSquare className="w-6 h-6" />,
    bot: <Bot className="w-6 h-6" />,
    sparkles: <Sparkles className="w-6 h-6" />,
    headphones: <Headphones className="w-6 h-6" />,
    help: <HelpCircle className="w-6 h-6" />,
};

/* ---------- component ---------- */

export function ChatWidget({ chatbotId }: { chatbotId: string }) {

    const [bot, setBot] = useState<PublicBot | null>(null);
    const [isOpen, setIsOpen] = useState(false);
    // True from opening until the panel's close animation has finished. The launcher only comes
    // back after that, once the host has shrunk the iframe, so it never flashes mid-screen.
    const [panelMounted, setPanelMounted] = useState(false);
    const [input, setInput] = useState("");
    // Read from the browser on first render. Safe for hydration because nothing is rendered
    // until the bot config has loaded on the client.
    const isBrowser = typeof window !== "undefined";
    const [embedded] = useState(() => (isBrowser ? window.self !== window.top : true));
    // Phone-sized? Only meaningful when opened directly (share link). Inside the iframe the window is
    // panel-sized, so there the host page (widget.min.js) tells us instead, via `host` below.
    const [compact, setCompact] = useState(() => (isBrowser ? window.innerWidth < 480 : false));
    const [host, setHost] = useState<{ mobile: boolean; margin: number }>({ mobile: false, margin: 0 });
    const [online, setOnline] = useState(() => (isBrowser ? navigator.onLine : true));
    const welcome = typeof bot?.configuration?.welcomeMessage === "string" ? bot.configuration.welcomeMessage : null;
    const { messages, isMsgLoading, sendMessage, sendFeedback } = useChat(chatbotId, "public", welcome);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const config = bot?.configuration ?? null;
    const launcherConfig = config?.launcher ?? {};
    const position: ChatbotPosition = POSITIONS.includes(config?.position as ChatbotPosition) ? (config?.position as ChatbotPosition) : "bottom-right";
    const launcherSize = num(launcherConfig.size, defaultLauncher.size, 40, 96);

    /* Tell the host page (widget.min.js) how big the iframe must be. */
    const postLayout = useCallback((state: "hidden" | "closed" | "open") => {
        if (window.parent === window) return;
        window.parent.postMessage({ source: "chalpy", type: "layout", state, position, launcherSize, title: bot ? `Chat with ${bot.name}` : undefined }, "*");
    }, [position, launcherSize, bot]);

    // The host page reports the real screen size and the margin it leaves around the panel.
    useEffect(() => {
        if (!embedded) return;
        const onFrame = (e: MessageEvent) => {
            if (e.source !== window.parent || e.data?.source !== "chalpy-host" || e.data.type !== "frame") return;
            const margin = typeof e.data.margin === "number" ? Math.min(32, Math.max(0, e.data.margin)) : 0;
            setHost({ mobile: e.data.mobile === true, margin });
        };
        window.addEventListener("message", onFrame);
        return () => window.removeEventListener("message", onFrame);
    }, [embedded]);

    // Environment: inside an iframe? phone-sized? online?
    useEffect(() => {
        const update = () => setCompact(window.innerWidth < 480);
        const goOnline = () => setOnline(true);
        const goOffline = () => setOnline(false);
        window.addEventListener("resize", update);
        window.addEventListener("online", goOnline);
        window.addEventListener("offline", goOffline);
        return () => {
            window.removeEventListener("resize", update);
            window.removeEventListener("online", goOnline);
            window.removeEventListener("offline", goOffline);
        };
    }, []);

    // Load the public (safe) bot config. Unknown or inactive bots stay hidden.
    useEffect(() => {
        let cancelled = false;
        fetch(`/api/public/bot/${chatbotId}`)
            .then(res => (res.ok ? res.json() : null))
            .then((data: PublicBot | null) => {
                if (cancelled) return;
                const active = data?.configuration && (data.configuration.status ?? "active") === "active";
                if (active) setBot(data);
                else if (window.parent !== window) window.parent.postMessage({ source: "chalpy", type: "layout", state: "hidden" }, "*");
            })
            .catch(() => {
                if (!cancelled && window.parent !== window) window.parent.postMessage({ source: "chalpy", type: "layout", state: "hidden" }, "*");
            });
        return () => { cancelled = true; };
    }, [chatbotId]);

    // Once loaded, show the launcher.
    useEffect(() => {
        if (bot && !isOpen) postLayout("closed");
    }, [bot]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [messages, isMsgLoading]);

    const open = () => {
        postLayout("open");          // grow the iframe first, then animate the panel in
        setPanelMounted(true);
        setIsOpen(true);
    };

    const close = () => setIsOpen(false);   // iframe shrinks after the exit animation (onExitComplete)

    // Host page can open the chat via window.ChalpyWidget.open() (widget.min.js).
    useEffect(() => {
        if (!bot || isOpen) return;
        const onHostOpen = (e: MessageEvent) => {
            if (e.source === window.parent && e.data?.source === "chalpy-host" && e.data.type === "open") {
                postLayout("open");
                setPanelMounted(true);
                setIsOpen(true);
            }
        };
        window.addEventListener("message", onHostOpen);
        return () => window.removeEventListener("message", onHostOpen);
    }, [bot, isOpen, postLayout]);

    useEffect(() => {
        if (!isOpen) return;
        if (!(embedded ? host.mobile : compact)) setTimeout(() => inputRef.current?.focus(), 250);
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsOpen(false); };
        // The host page forwards Escape when focus is outside the iframe.
        const onHostMessage = (e: MessageEvent) => {
            if (e.source === window.parent && e.data?.source === "chalpy-host" && e.data.type === "close") setIsOpen(false);
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("message", onHostMessage);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("message", onHostMessage);
        };
    }, [isOpen, compact, embedded, host.mobile]);

    const submit = (e?: React.FormEvent) => {
        e?.preventDefault();
        const text = input.trim();
        if (!text || isMsgLoading || !online) return;
        setInput("");
        sendMessage(text);
    };

    if (!bot || !config) return null;

    /* ---------- resolved theme ---------- */
    const bg = color(config.backgroundColor, defaultTheme.backgroundColor);
    const text = color(config.textColor, defaultTheme.textColor);
    const accent = color(config.accentColor, defaultTheme.accentColor);
    const headerBg = gradientOrNull(config.gradient) ?? color(config.headerColor, defaultTheme.headerColor);
    const radius = num(config.borderRadius, defaultTheme.borderRadius, 0, 32);
    const light = isLight(bg);
    const bubbleBg = light ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.10)";
    const lineColor = light ? "rgba(0,0,0,0.10)" : "rgba(255,255,255,0.15)";
    const logoUrl = typeof config.logoUrl === "string" ? config.logoUrl : "";
    const starters = Array.isArray(config.suggestedQuestions)
        ? (config.suggestedQuestions as unknown[]).filter((q): q is string => typeof q === "string" && q.trim() !== "").slice(0, 4)
        : [];
    const showStarters = starters.length > 0 && messages.length === 1 && !isMsgLoading;

    const launcher = {
        bg: color(launcherConfig.backgroundColor, defaultLauncher.backgroundColor),
        radius: num(launcherConfig.borderRadius, defaultLauncher.borderRadius, 0, 50),
        padding: num(launcherConfig.padding, defaultLauncher.padding, 0, 24),
        icon: (launcherConfig.icon as LauncherIcon) in launcherIconMap ? (launcherConfig.icon as LauncherIcon) : "message",
        logoUrl: typeof launcherConfig.logoUrl === "string" ? launcherConfig.logoUrl : "",
    };

    // Full screen only on a real phone (embedded: as reported by the host; direct link: by our own width).
    const fullScreen = embedded ? host.mobile : compact;
    const top = position.startsWith("top");
    const left = position.endsWith("left");

    // Pin the launcher to its corner. In the iframe that's 10px in (the host leaves 10px around the
    // launcher), so it sits in the same place whether the iframe is launcher-sized or still panel-sized
    // while it resizes; centring it made it jump across the screen on open and close.
    const launcherInset = embedded ? 10 : 20;
    const launcherBox: React.CSSProperties = { position: "fixed", [top ? "top" : "bottom"]: launcherInset, [left ? "left" : "right"]: launcherInset };

    // Embedded: fill the iframe, leaving the margin the host reserved for the shadow (none on phones).
    const panelBox: React.CSSProperties = fullScreen
        ? { position: "fixed", inset: 0 }
        : embedded
            ? { position: "fixed", inset: host.margin }
            : { position: "fixed", [top ? "top" : "bottom"]: 20, [left ? "left" : "right"]: 20, width: 380, height: "min(640px, calc(100vh - 40px))" };
    // A shadow that fits inside the host's margin, plus a hairline edge so the panel stands out on white pages.
    const panelShadow = fullScreen ? "none" : "0 10px 24px -6px rgba(0,0,0,0.28), 0 2px 6px rgba(0,0,0,0.10)";

    return (
        <div style={{ fontFamily: fontStack(config.fontFamily) }}>

            <AnimatePresence>
                {!isOpen && !panelMounted && (
                    <div style={launcherBox}>
                        <motion.button
                            key="launcher"
                            type="button"
                            aria-label={`Open chat with ${bot.name}`}
                            aria-expanded={false}
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            whileHover={{ scale: 1.06 }}
                            whileTap={{ scale: 0.94 }}
                            onClick={open}
                            className="cursor-pointer flex items-center justify-center text-white shadow-lg outline-none focus-visible:ring-4 focus-visible:ring-white/60"
                            style={{ backgroundColor: launcher.bg, borderRadius: `${launcher.radius}%`, width: launcherSize, height: launcherSize, padding: launcher.padding }}
                        >
                            {launcher.logoUrl
                                // eslint-disable-next-line @next/next/no-img-element
                                ? <img src={launcher.logoUrl} alt="" className="h-full w-full rounded-full object-contain" />
                                : launcherIconMap[launcher.icon]}
                        </motion.button>
                    </div>
                )}
            </AnimatePresence>

            <AnimatePresence onExitComplete={() => { postLayout("closed"); setPanelMounted(false); }}>
                {isOpen && (
                    <motion.div
                        key="panel"
                        role="dialog"
                        aria-label={`Chat with ${bot.name}`}
                        initial={{ opacity: 0, y: top ? -16 : 16, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: top ? -16 : 16, scale: 0.98 }}
                        transition={{ type: "spring", bounce: 0.2, duration: 0.35 }}
                        className="flex flex-col overflow-hidden"
                        style={{ ...panelBox, borderRadius: fullScreen ? 0 : radius, backgroundColor: bg, color: text, boxShadow: panelShadow, border: fullScreen ? "none" : `1px solid ${lineColor}` }}
                    >

                        {/* Header */}
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-white shrink-0" style={{ background: headerBg, paddingTop: fullScreen ? "max(10px, env(safe-area-inset-top))" : undefined }}>
                            <div className="flex items-center gap-2.5 min-w-0">
                                {logoUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={logoUrl} alt="" className="w-9 h-9 rounded-full object-contain bg-white/20 p-0.5 shrink-0" />
                                ) : (
                                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                                        <Bot className="w-5 h-5" />
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <p className="font-semibold text-[15px] leading-tight truncate">{bot.name}</p>
                                    <p className="text-xs opacity-85 flex items-center gap-1.5">
                                        <span className={`inline-block h-1.5 w-1.5 rounded-full ${online ? "bg-green-300" : "bg-gray-300"}`} />
                                        {online ? "Online" : "Offline"}
                                    </p>
                                </div>
                            </div>
                            <button type="button" onClick={close} aria-label="Close chat" className="h-10 w-10 shrink-0 cursor-pointer rounded-full flex items-center justify-center hover:bg-white/20 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/70">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-2.5" aria-live="polite">
                            {messages.map((msg) => (
                                <motion.div key={msg.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}>
                                    <div className="max-w-[85%] px-3 py-2 text-sm leading-relaxed break-words" style={{ borderRadius: Math.max(8, radius * 0.75), backgroundColor: msg.role === "user" ? accent : bubbleBg, color: msg.role === "user" ? "#ffffff" : text }}>
                                        <MarkdownRenderer content={msg.content} />
                                    </div>
                                    {/* Was this helpful? (answers only) */}
                                    {msg.role === "assistant" && msg.metadata?.messageId && (
                                        <div className="mt-1 flex items-center gap-0.5" role="group" aria-label="Rate this answer">
                                            {([1, -1] as const).map((v) => {
                                                const active = msg.metadata?.feedback === v;
                                                const Icon = v === 1 ? ThumbsUp : ThumbsDown;
                                                return (
                                                    <button key={v} type="button" aria-label={v === 1 ? "Helpful" : "Not helpful"} aria-pressed={active}
                                                        onClick={() => sendFeedback(msg.id, v)}
                                                        className="h-7 w-7 cursor-pointer rounded-full flex items-center justify-center transition-opacity hover:opacity-100"
                                                        style={{ color: active ? accent : text, opacity: active ? 1 : 0.45 }}>
                                                        <Icon className="h-3.5 w-3.5" fill={active ? "currentColor" : "none"} />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </motion.div>
                            ))}

                            {/* Starter questions: one tap to begin */}
                            {showStarters && online && (
                                <div className="flex flex-wrap gap-2 pt-1" aria-label="Suggested questions">
                                    {starters.map((q) => (
                                        <button key={q} type="button" onClick={() => sendMessage(q)}
                                            className="cursor-pointer rounded-full border px-3 py-1.5 text-left text-sm transition-colors hover:opacity-90"
                                            style={{ borderColor: accent, color: accent, backgroundColor: light ? "rgba(255,255,255,0.6)" : "transparent" }}>
                                            {q}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {isMsgLoading && messages[messages.length - 1]?.role === "user" && (
                                <div className="flex gap-1 px-3 py-3 w-fit" style={{ borderRadius: Math.max(8, radius * 0.75), backgroundColor: bubbleBg }} aria-label="Assistant is typing">
                                    {[0, 1, 2].map((i) => (
                                        <motion.span key={i} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }} />
                                    ))}
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {!online && (
                            <div className="flex items-center gap-2 px-3 py-2 text-xs shrink-0" style={{ backgroundColor: bubbleBg }}>
                                <WifiOff className="w-3.5 h-3.5" /> You are offline. Messages will send when you reconnect.
                            </div>
                        )}

                        {/* Input */}
                        <form onSubmit={submit} className="flex items-center gap-2 px-3 py-2.5 border-t shrink-0" style={{ borderColor: lineColor, paddingBottom: fullScreen ? "max(10px, env(safe-area-inset-bottom))" : undefined }}>
                            <input
                                ref={inputRef}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                maxLength={4000}
                                aria-label="Type your message"
                                placeholder="Type a message…"
                                enterKeyHint="send"
                                autoComplete="off"
                                // 16px prevents iOS Safari from zooming in on focus
                                className="flex-1 min-w-0 bg-transparent outline-none text-base py-1.5 placeholder:opacity-60"
                                style={{ color: text }}
                            />
                            <button type="submit" aria-label="Send message" disabled={!input.trim() || isMsgLoading || !online} className="h-10 w-10 shrink-0 cursor-pointer rounded-full flex items-center justify-center text-white transition-opacity disabled:opacity-40 disabled:cursor-not-allowed outline-none focus-visible:ring-2 focus-visible:ring-offset-1" style={{ backgroundColor: accent }}>
                                <Send className="w-4 h-4" />
                            </button>
                        </form>

                        <p className="text-center text-[11px] pb-1.5 shrink-0" style={{ color: text }}>
                            {bot.saveTranscripts !== false && <span className="opacity-50">Chats may be saved to improve answers · </span>}
                            <a href="/" target="_blank" rel="noopener noreferrer" className="opacity-50 hover:opacity-80">Powered by Chalpy AI</a>
                        </p>

                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
