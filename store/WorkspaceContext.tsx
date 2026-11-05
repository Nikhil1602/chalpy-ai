"use client";

import { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { Workspace, WorkspaceContextType } from '@/types';
import { useChatbot, useGuardrails, useKnowledgeBase } from '@/hooks';
import { signOut } from 'next-auth/react';
import axios from 'axios';

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {

    const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null);
    const [isWorkspaceLoading, setWorkspaceLoading] = useState(true);

    useEffect(() => {

        let cancelled = false;

        axios.get<Workspace>("/api/workspace")
            .then(res => { if (!cancelled) setCurrentWorkspace(res.data); })
            .catch(err => {
                console.error("Failed to load workspace", err);
                // Session expired or user deleted → back to sign in.
                if (err?.response?.status === 401) signOut({ callbackUrl: "/auth" });
            })
            .finally(() => { if (!cancelled) setWorkspaceLoading(false); });

        return () => { cancelled = true; };

    }, []);

    // The server derives the workspace from the session; the id here only gates when data loads.
    const workspaceId = currentWorkspace?.id ?? "";
    const guardrails = useGuardrails(workspaceId);
    const chatbots = useChatbot(workspaceId);
    const knowledgeBase = useKnowledgeBase(workspaceId);

    return (
        <WorkspaceContext.Provider value={{ currentWorkspace, setCurrentWorkspace, isWorkspaceLoading, ...chatbots, ...guardrails, ...knowledgeBase }}>
            {children}
        </WorkspaceContext.Provider>
    );
}

export function useWorkspace() {

    const context = useContext(WorkspaceContext);

    if (context === undefined) {
        throw new Error('useWorkspace must be used within a WorkspaceProvider');
    }

    return context;

}
