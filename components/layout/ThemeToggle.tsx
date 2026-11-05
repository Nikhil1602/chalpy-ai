"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { THEME_STORAGE_KEY } from "@/lib/theme";


/* ---- tiny store over the <html class="dark"> flag, so every toggle stays in sync ---- */

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
    listeners.add(cb);
    return () => { listeners.delete(cb); };
}

const getIsDark = () => document.documentElement.classList.contains("dark");

export function setTheme(theme: "light" | "dark") {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* private mode */ }
    listeners.forEach(l => l());
}

export function useIsDark() {
    return useSyncExternalStore(subscribe, getIsDark, () => true);
}

export default function ThemeToggle({ className }: { className?: string }) {

    const isDark = useIsDark();

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Light theme" : "Dark theme"}
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className={cn("h-9 w-9 cursor-pointer text-muted-foreground hover:text-foreground", className)}
        >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
    );
}
