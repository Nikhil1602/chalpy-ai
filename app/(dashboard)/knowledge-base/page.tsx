"use client"

import { useState } from 'react';
import { SidebarContainer, PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatSize, getFileExt } from '@/lib/constants';
import { AlertCircle, CheckCircle2, LoaderCircle, RotateCw, Trash2, Upload, X } from 'lucide-react';
import { Ref } from 'react';
import { useWorkspace } from '@/store/WorkspaceContext';
import { motion } from 'motion/react';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { KnowledgeFile } from '@/types';

function StatusBadge({ file, retrying, onRetry }: { file: KnowledgeFile; retrying: boolean; onRetry: () => void }) {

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
                <button onClick={onRetry} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 cursor-pointer" aria-label={`Retry indexing ${file.name}`}>
                    <RotateCw className="h-3 w-3" /> Retry
                </button>
            </span>
        );
    }

    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3 w-3" /> Ready
        </span>
    );

}

const KnowledgeBase = () => {

    const { knowledgeFiles, inputRef, uploadProgress, selectedIds, getFileIcon, handleFiles, handleDrop, removeFile, removeSelectedFile, toggleAllFiles, toggleSelectFile, isFilesLoading, isUploading, retryingIds, retryFile } = useWorkspace();

    const [confirm, setConfirm] = useState<{ ids: string[]; label: string } | null>(null);
    const [dragging, setDragging] = useState(false);

    const processing = knowledgeFiles.filter(f => f.status === 'processing').length;

    return (
        <SidebarContainer>
            <PageHeader title="Knowledge Base" description="Upload documents your chatbots can answer from" />

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>

                {/* Drop zone */}
                <div
                    role="button"
                    tabIndex={0}
                    aria-label="Upload documents"
                    aria-disabled={isUploading}
                    className={`border-2 border-dashed rounded-xl p-6 sm:p-12 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 ${dragging ? 'border-orange-500 bg-orange-500/5' : 'border-border'} ${isUploading ? 'cursor-not-allowed opacity-80' : 'hover:border-orange-500/50 cursor-pointer hover:bg-muted/30'}`}
                    onClick={() => !isUploading && inputRef.current?.click()}
                    onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !isUploading) { e.preventDefault(); inputRef.current?.click(); } }}
                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => { setDragging(false); handleDrop(e); }}
                >
                    {isUploading ? (
                        <div className="mx-auto max-w-sm">
                            <LoaderCircle className="w-10 h-10 text-orange-500 mx-auto mb-3 animate-spin" />
                            <h3 className="text-base font-semibold text-foreground mb-3">Uploading… {uploadProgress}%</h3>
                            <Progress value={uploadProgress} />
                        </div>
                    ) : (
                        <>
                            <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                            <h3 className="text-base font-semibold text-foreground mb-1">Upload documents</h3>
                            <p className="text-sm text-muted-foreground mb-3">
                                <span className="hidden sm:inline">Drag and drop files here, or click to browse</span>
                                <span className="sm:hidden">Tap to choose files</span>
                            </p>
                            <Button tabIndex={-1} className="bg-secondary hover:bg-secondary/80 cursor-pointer text-secondary-foreground">Choose files</Button>
                            <p className="text-xs text-muted-foreground mt-3">PDF, TXT, DOCX, CSV, MD · up to 10MB each</p>
                        </>
                    )}
                    <input disabled={isUploading} ref={inputRef as Ref<HTMLInputElement>} type="file" multiple className="hidden" accept=".pdf,.txt,.docx,.csv,.md" onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }} />
                </div>

                {processing > 0 && (
                    <p className="mt-3 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        Indexing {processing} file{processing > 1 ? 's' : ''}. This page updates automatically.
                    </p>
                )}

                {isFilesLoading && knowledgeFiles.length === 0 ? (
                    <div className='my-4 space-y-3'>
                        <Skeleton className='h-6 w-48 bg-muted' />
                        <Skeleton className='h-14 w-full bg-muted' />
                        <Skeleton className='h-14 w-full bg-muted' />
                    </div>
                ) : knowledgeFiles.length > 0 ? (
                    <div className="my-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 min-h-9">
                            <label className="flex items-center gap-3 cursor-pointer">
                                <Checkbox aria-label="Select all files" checked={selectedIds.size === knowledgeFiles.length && knowledgeFiles.length > 0} onCheckedChange={toggleAllFiles} />
                                <span className="text-sm text-muted-foreground">
                                    {knowledgeFiles.length} file{knowledgeFiles.length !== 1 ? 's' : ''}
                                    {selectedIds.size > 0 && <span className='text-muted-foreground'> · {selectedIds.size} selected</span>}
                                </span>
                            </label>
                            {selectedIds.size > 0 && (
                                <Button className='text-red-600 dark:text-red-400 bg-transparent cursor-pointer hover:bg-red-500/15' size="sm" onClick={() => setConfirm({ ids: Array.from(selectedIds), label: `${selectedIds.size} selected file${selectedIds.size > 1 ? 's' : ''}` })}>
                                    <Trash2 className="w-4 h-4 mr-1.5" /> Delete selected
                                </Button>
                            )}
                        </div>

                        <ul className="divide-y mt-2 divide-border rounded-lg border border-border overflow-hidden">
                            {knowledgeFiles.map((file) => (
                                <li key={file.id} className={`flex items-center gap-3 px-3 sm:px-4 py-3 transition-colors ${selectedIds.has(file.id) ? 'bg-orange-500/5' : 'hover:bg-muted/40'}`}>
                                    <Checkbox aria-label={`Select ${file.name}`} checked={selectedIds.has(file.id)} onCheckedChange={() => toggleSelectFile(file.id)} />
                                    {getFileIcon(file.type)}
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium text-foreground truncate" title={file.name}>{file.name}</p>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                            <span>{formatSize(file.size)}</span>
                                            <span className="uppercase">{getFileExt(file.name)}</span>
                                            <StatusBadge file={file} retrying={retryingIds.has(file.id)} onRetry={() => retryFile(file.id)} />
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="icon" aria-label={`Delete ${file.name}`} className="h-9 w-9 shrink-0 text-muted-foreground hover:text-red-500 cursor-pointer" onClick={() => setConfirm({ ids: [file.id], label: `"${file.name}"` })}>
                                        <X className="w-4 h-4" />
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : (
                    <p className="mt-6 text-center text-sm text-muted-foreground">No documents yet. Upload one to start training your chatbots.</p>
                )}

            </motion.div>

            <ConfirmDialog
                open={!!confirm}
                onOpenChange={(o) => !o && setConfirm(null)}
                title="Delete documents?"
                description={<>This permanently deletes {confirm?.label} and removes it from every chatbot that uses it.</>}
                onConfirm={async () => {
                    if (!confirm) return;
                    if (confirm.ids.length === 1 && !selectedIds.has(confirm.ids[0])) await removeFile(confirm.ids[0]);
                    else await removeSelectedFile();
                }}
            />

        </SidebarContainer>
    );

}

export default KnowledgeBase
