"use client";

import { Message } from '@/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const META_MARKER = "\n__META__";

type TokenUsage = { promptTokens: number; completionTokens: number; totalTokens: number };
type Meta = TokenUsage & { latencyMs?: number; sourcesUsed?: number; messageId?: string | null };

export const DEFAULT_WELCOME = 'Hi there! 👋 How can I help you today?';

const greeting = (text?: string | null): Message => ({
    id: `msg-greeting`,
    role: 'assistant',
    content: text?.trim() || DEFAULT_WELCOME,
    timestamp: new Date(),
});

let idCounter = 0;
const newConversationId = () =>
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `c-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const nextId = () => `msg-${Date.now()}-${idCounter++}`;

/*
  mode "playground": signed-in owner → POST /api/chat (uses the saved bot config)
  mode "public":     embedded widget  → POST /api/public/chat/:id
*/
const useChat = (chatbotId: string, mode: "playground" | "public" = "playground", welcomeMessage?: string | null) => {

    // Only real turns live in state; the greeting is derived, so a welcome message that loads later just appears.
    const [conversation, setMessages] = useState<Message[]>([]);
    const messages = useMemo(() => [greeting(welcomeMessage), ...conversation], [welcomeMessage, conversation]);
    const [lastMeta, setLastMeta] = useState<Meta | null>(null);
    const [isMsgLoading, setIsMsgLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [tokens, setTokens] = useState<TokenUsage | null>(null);

    // Always read the latest messages without re-creating sendMessage.
    // Random id for this conversation (resets with "Reset"); used only to count conversations.
    const conversationIdRef = useRef<string>(newConversationId());
    const messagesRef = useRef(conversation);
    useEffect(() => { messagesRef.current = conversation; }, [conversation]);
    const inFlight = useRef(false);

    const sendMessage = useCallback(async (content: string) => {

        const text = content.trim();
        if (!text || inFlight.current) return;
        inFlight.current = true;

        // History = previous real turns (skip the canned greeting).
        const history = messagesRef.current
            .filter(m => m.id !== 'msg-greeting' && m.content.trim())
            .map(m => ({ role: m.role, content: m.content }));

        const userMessage: Message = { id: nextId(), role: 'user', content: text, timestamp: new Date() };
        const assistantId = nextId();

        setMessages(prev => [...prev, userMessage]);
        setIsMsgLoading(true);
        setError(null);

        const updateAssistant = (contentSoFar: string) => {
            setMessages(prev => {
                const exists = prev.some(m => m.id === assistantId);
                if (!exists) return [...prev, { id: assistantId, role: 'assistant', content: contentSoFar, timestamp: new Date() }];
                return prev.map(m => (m.id === assistantId ? { ...m, content: contentSoFar } : m));
            });
        };

        try {

            const url = mode === "public" ? `/api/public/chat/${chatbotId}` : "/api/chat";

            const response = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ chatbotId, message: text, history, conversationId: conversationIdRef.current }),
            });

            if (!response.ok || !response.body) {
                let reason = "Sorry, something went wrong while generating the response.";
                if (response.status === 429) reason = "You're sending messages too quickly. Please wait a moment and try again.";
                else {
                    const body = await response.text().catch(() => "");
                    try { reason = JSON.parse(body).message ?? reason; } catch { if (body && body.length < 300) reason = body; }
                }
                throw new Error(reason);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });

                // Never show a partially received "__META__" marker.
                const markerAt = buffer.indexOf(META_MARKER);
                const visible = markerAt >= 0 ? buffer.slice(0, markerAt) : buffer;
                if (visible) updateAssistant(visible);
            }

            buffer += decoder.decode();

            const markerAt = buffer.indexOf(META_MARKER);
            const finalText = markerAt >= 0 ? buffer.slice(0, markerAt) : buffer;
            updateAssistant(finalText || "_No response._");

            if (markerAt >= 0) {
                try {
                    const meta: Meta = JSON.parse(buffer.slice(markerAt + META_MARKER.length));
                    setTokens({ promptTokens: meta.promptTokens, completionTokens: meta.completionTokens, totalTokens: meta.totalTokens });
                    setLastMeta(meta);
                    setMessages(prev => prev.map(m => (m.id === assistantId
                        ? { ...m, metadata: { ...m.metadata, messageId: meta.messageId ?? null, latencyMs: meta.latencyMs, sourcesUsed: meta.sourcesUsed } }
                        : m)));
                } catch { /* ignore */ }
            }

        } catch (err) {

            console.error(err);
            const reason = err instanceof Error ? err.message : "Sorry, something went wrong while generating the response.";
            updateAssistant(reason);
            setError(reason);

        } finally {

            inFlight.current = false;
            setIsMsgLoading(false);

        }

    }, [chatbotId, mode]);

    /* 👍 / 👎 on an answer; clicking the same thumb again clears it. */
    const sendFeedback = useCallback(async (localId: string, value: 1 | -1) => {
        const msg = messagesRef.current.find(m => m.id === localId);
        const serverId = msg?.metadata?.messageId;
        if (!msg || !serverId) return;
        const next = msg.metadata?.feedback === value ? null : value;
        setMessages(prev => prev.map(m => (m.id === localId ? { ...m, metadata: { ...m.metadata, feedback: next } } : m)));
        try {
            await fetch('/api/public/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messageId: serverId, value: next ?? 0 }),
            });
        } catch { /* best effort */ }
    }, []);

    const clearMessages = useCallback(() => {
        conversationIdRef.current = newConversationId();
        setMessages([]);
        setTokens(null);
        setLastMeta(null);
        setError(null);
    }, []);

    return { messages, isMsgLoading, tokens, lastMeta, error, sendMessage, sendMessageEmbed: sendMessage, sendFeedback, clearMessages };

}

export default useChat
