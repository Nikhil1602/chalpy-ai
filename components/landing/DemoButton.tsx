"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";

/*
  With NEXT_PUBLIC_DEMO_BOT_ID set, the landing page embeds that chatbot (see app/page.tsx) and this
  button opens it. Without it, the button scrolls to "How it works".
*/
export const DEMO_BOT_ID = process.env.NEXT_PUBLIC_DEMO_BOT_ID ?? "";

type Props = { className?: string; onNavigate?: () => void };

export default function DemoButton({ className, onNavigate }: Props) {

    if (DEMO_BOT_ID) {
        return (
            <button
                type="button"
                className={cn("cursor-pointer", className)}
                onClick={() => {
                    onNavigate?.();
                    (window as unknown as { ChalpyWidget?: { open: (id: string) => void } }).ChalpyWidget?.open(DEMO_BOT_ID);
                }}
            >
                <Play size={14} className="text-orange-500" /> Try the live demo
            </button>
        );
    }

    return (
        <Link href="#how-it-works" onClick={onNavigate} className={className}>
            <Play size={14} className="text-orange-500" /> See how it works
        </Link>
    );
}
