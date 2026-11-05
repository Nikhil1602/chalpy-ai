"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SessionProvider } from "next-auth/react";
import { ToastContainer } from 'react-toastify';
import { useState } from "react";
import { AuthProvider } from "@/store/AuthContext";

/*
  App-wide providers only. Workspace data (chatbots, files, guardrails) is provided by
  app/(dashboard)/layout.tsx so public pages (landing, auth, embed) never load it.
*/
export function Providers({ children }: { children: React.ReactNode }) {

    const [queryClient] = useState(() => new QueryClient());

    return (
        <SessionProvider>
            <QueryClientProvider client={queryClient}>
                <AuthProvider>
                    <TooltipProvider>
                        {children}
                        <ToastContainer />
                    </TooltipProvider>
                </AuthProvider>
            </QueryClientProvider>
        </SessionProvider>
    );

}
