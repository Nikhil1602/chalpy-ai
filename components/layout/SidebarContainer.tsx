"use client";

import Link from "next/link";
import { SidebarTrigger } from "@/components/ui/sidebar";
import ThemeToggle from "@/components/layout/ThemeToggle";

/*
  Page frame for dashboard pages. The sidebar itself is rendered once by app/(dashboard)/layout.tsx.
  min-w-0 lets wide children (code blocks, step bars) scroll instead of stretching the page on phones.
*/
export default function SidebarContainer({ children }: Readonly<{ children: React.ReactNode }>) {

    return (
        <main className="flex-1 min-w-0 overflow-x-clip bg-background text-foreground">

            <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border bg-background/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-4">
                <div className="flex items-center gap-2">
                    <SidebarTrigger className="h-9 w-9 cursor-pointer" aria-label="Toggle sidebar" />
                    <Link href="/dashboard" className="flex items-center gap-2 md:hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/logo.png" alt="" width={24} height={24} />
                        <span className="text-sm font-semibold text-orange-500">Chalpy AI</span>
                    </Link>
                </div>
                <ThemeToggle />
            </header>

            <div className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-6 sm:py-8">
                {children}
            </div>

        </main>
    );

}
