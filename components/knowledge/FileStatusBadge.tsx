"use client";

import { AlertCircle, CheckCircle2, LoaderCircle, RotateCw } from 'lucide-react';
import { KnowledgeFile } from '@/types';

/* Indexing / Ready / Failed (+ Retry) badge shared by the Knowledge Base page and the builder. */
export function FileStatusBadge({ file, retrying = false, onRetry }: { file: KnowledgeFile; retrying?: boolean; onRetry?: () => void }) {

    if (file.status === 'processing' || retrying) {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                <LoaderCircle className="h-3 w-3 animate-spin" /> Indexing
            </span>
        );
    }

    if (file.status === 'failed') {
        return (
            <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:text-red-400">
                    <AlertCircle className="h-3 w-3" /> Failed
                </span>
                {onRetry && (
                    <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 cursor-pointer" aria-label={`Retry indexing ${file.name}`}>
                        <RotateCw className="h-3 w-3" /> Retry
                    </button>
                )}
            </span>
        );
    }

    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3 w-3" /> Ready
        </span>
    );

}
