"use client";

import { useCallback, useEffect, useRef, useState } from 'react';

/*
  Autosaves the chatbot builder to localStorage so nothing is lost when the owner leaves the page,
  refreshes, or closes the tab. A draft is written only when the form differs from its starting
  point (the saved bot, or the empty form), and is cleared after a successful save or a discard.
  Never put secrets (API keys) in `snapshot`.
*/
export default function useBuilderDraft<T extends object>(key: string, { ready, snapshot }: { ready: boolean; snapshot: T }) {

    const [savedAt, setSavedAt] = useState<number | null>(null);
    const baselineRef = useRef<string | null>(null);
    const serialized = JSON.stringify(snapshot);

    const read = useCallback((): (T & { savedAt: number }) | null => {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }, [key]);

    const clear = useCallback(() => {
        try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
        baselineRef.current = null;
    }, [key]);

    useEffect(() => {
        // Not loaded yet: the next loaded state becomes the baseline.
        if (!ready) { baselineRef.current = null; return; }
        if (baselineRef.current === null) { baselineRef.current = serialized; return; }
        if (serialized === baselineRef.current) return;

        const timer = setTimeout(() => {
            const now = Date.now();
            try {
                localStorage.setItem(key, JSON.stringify({ ...JSON.parse(serialized), savedAt: now }));
                setSavedAt(now);
            } catch { /* quota exceeded or storage disabled: autosave is best effort */ }
        }, 500);

        return () => clearTimeout(timer);
    }, [key, ready, serialized]);

    return { read, clear, savedAt };
}

/* "just now", "3 min ago", "2 h ago", or a date. */
export function timeAgo(ts: number) {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(ts).toLocaleDateString();
}
