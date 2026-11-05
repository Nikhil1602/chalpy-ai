"use client";

import { Ref, useState } from 'react';
import { LoaderCircle, Search, Upload } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { FileStatusBadge } from '@/components/knowledge/FileStatusBadge';
import { useWorkspace } from '@/store/WorkspaceContext';
import { formatSize, getFileExt } from '@/lib/constants';

type Props = {
    selectedIds: Set<string>;
    onToggle: (id: string) => void;
    onSetSelected: (ids: Set<string>) => void;
};

/* Pick documents for this chatbot, and upload new ones without leaving the builder. */
export function KnowledgeStep({ selectedIds, onToggle, onSetSelected }: Props) {

    const { knowledgeFiles, handleFiles, isUploading, uploadProgress, getFileIcon, retryingIds, retryFile, isFilesLoading } = useWorkspace();
    const [query, setQuery] = useState('');
    const [dragging, setDragging] = useState(false);
    const [inputEl, setInputEl] = useState<HTMLInputElement | null>(null);

    const upload = async (list: FileList | null) => {
        const uploaded = await handleFiles(list);
        // Newly uploaded documents are attached to this chatbot automatically.
        if (uploaded.length) onSetSelected(new Set([...selectedIds, ...uploaded.map(f => f.id)]));
    };

    const visible = knowledgeFiles.filter(f => f.name.toLowerCase().includes(query.trim().toLowerCase()));
    const allVisibleSelected = visible.length > 0 && visible.every(f => selectedIds.has(f.id));

    return (
        <Card>
            <CardHeader>
                <CardTitle>Knowledge</CardTitle>
                <CardDescription>Choose the documents this chatbot answers from, or upload new ones. Without documents it answers from its prompt only.</CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">

                <div
                    role="button"
                    tabIndex={0}
                    aria-label="Upload documents"
                    onClick={() => !isUploading && inputEl?.click()}
                    onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !isUploading) { e.preventDefault(); inputEl?.click(); } }}
                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files); }}
                    className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 ${dragging ? 'border-orange-500 bg-orange-500/5' : 'border-border'} ${isUploading ? 'cursor-not-allowed' : 'cursor-pointer hover:border-orange-500/50 hover:bg-muted/40'}`}
                >
                    {isUploading ? (
                        <div className="mx-auto max-w-xs">
                            <LoaderCircle className="mx-auto mb-2 h-6 w-6 animate-spin text-orange-500" />
                            <p className="mb-2 text-sm font-medium text-foreground">Uploading… {uploadProgress}%</p>
                            <Progress value={uploadProgress} />
                        </div>
                    ) : (
                        <>
                            <Upload className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                            <p className="text-sm font-medium text-foreground">Drop files here or click to upload</p>
                            <p className="mt-1 text-xs text-muted-foreground">PDF, TXT, DOCX, CSV, MD · up to 10MB · added to this chatbot automatically</p>
                        </>
                    )}
                    <input ref={setInputEl as Ref<HTMLInputElement>} type="file" multiple className="hidden" accept=".pdf,.txt,.docx,.csv,.md" disabled={isUploading}
                        onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
                </div>

                {knowledgeFiles.length > 0 && (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm text-muted-foreground">{selectedIds.size} of {knowledgeFiles.length} selected</span>
                            <div className="flex items-center gap-2">
                                {knowledgeFiles.length > 5 && (
                                    <div className="relative">
                                        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                                        <Input aria-label="Search documents" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="h-8 w-40 pl-8 text-sm" />
                                    </div>
                                )}
                                <Button type="button" size="sm" variant="ghost" className="cursor-pointer"
                                    onClick={() => {
                                        const next = new Set(selectedIds);
                                        visible.forEach(f => (allVisibleSelected ? next.delete(f.id) : next.add(f.id)));
                                        onSetSelected(next);
                                    }}>
                                    {allVisibleSelected ? 'Deselect all' : 'Select all'}
                                </Button>
                            </div>
                        </div>

                        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                            {visible.map((file) => {
                                const selected = selectedIds.has(file.id);
                                return (
                                    <li key={file.id} className={`flex items-center gap-3 px-3 sm:px-4 py-3 transition-colors ${selected ? 'bg-orange-500/5' : 'hover:bg-muted/40'}`}>
                                        <Checkbox aria-label={`Use ${file.name}`} checked={selected} onCheckedChange={() => onToggle(file.id)} />
                                        {getFileIcon(file.type)}
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium text-foreground" title={file.name}>{file.name}</p>
                                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                                <span>{formatSize(file.size)}</span>
                                                <span className="uppercase">{getFileExt(file.name)}</span>
                                                <FileStatusBadge file={file} retrying={retryingIds.has(file.id)} onRetry={() => retryFile(file.id)} />
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                            {visible.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No documents match &quot;{query}&quot;.</li>}
                        </ul>
                    </>
                )}

                {!isFilesLoading && knowledgeFiles.length === 0 && !isUploading && (
                    <p className="text-center text-sm text-muted-foreground">No documents yet. Upload your FAQs, policies or product docs above.</p>
                )}

            </CardContent>
        </Card>
    );
}
