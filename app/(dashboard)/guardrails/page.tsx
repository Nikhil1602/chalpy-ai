"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Shield, Plus, Pencil, Trash2, LoaderCircle } from 'lucide-react';
import { useWorkspace } from '@/store/WorkspaceContext';
import { GuardrailRule } from '@/types';
import { useToast } from '@/hooks';
import { SidebarContainer, PageHeader } from '@/components/layout';
import { motion } from "motion/react";
import { Skeleton } from '@/components/ui/skeleton';

export default function Guardrails() {

    const { guardrails, addGuardrail, updateGuardrail, deleteGuardrail, isGuardrailLoading, isGuardrailSaving } = useWorkspace();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingRule, setEditingRule] = useState<GuardrailRule | null>(null);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [deleteTarget, setDeleteTarget] = useState<GuardrailRule | null>(null);
    const { showToast } = useToast();

    const openCreate = () => {
        setEditingRule(null);
        setName('');
        setDescription('');
        setDialogOpen(true);
    };

    const openEdit = (rule: GuardrailRule) => {
        setEditingRule(rule);
        setName(rule.name);
        setDescription(rule.description ?? '');
        setDialogOpen(true);
    };

    const handleSave = async (e?: React.FormEvent) => {

        e?.preventDefault();
        if (!name.trim()) { showToast("Name is required", "error"); return; }
        if (!description.trim()) { showToast("Description is required", "error"); return; }

        const ok = editingRule
            ? await updateGuardrail(editingRule.id, { name: name.trim(), description: description.trim() })
            : await addGuardrail({ name: name.trim(), description: description.trim() });

        // Keep the dialog (and what was typed) open if the request failed.
        if (ok) setDialogOpen(false);

    };

    return (
        <SidebarContainer>

            <PageHeader title="Guardrails" description="Rules your chatbots must always follow">
                <Button onClick={openCreate} className="bg-orange-500 text-white cursor-pointer hover:bg-orange-600">
                    <Plus className="w-4 h-4 mr-2" />
                    Add guardrail
                </Button>
            </PageHeader>

            {isGuardrailLoading && guardrails.length === 0 ?
                <div className='my-3 space-y-3'>
                    <Skeleton className='h-16 w-full bg-muted' />
                    <Skeleton className='h-16 w-full bg-muted' />
                    <Skeleton className='h-16 w-full bg-muted' />
                </div>
                : <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>

                    {guardrails.length === 0 ? (
                        <Card>
                            <CardContent className="flex flex-col items-center justify-center py-12 sm:py-16 text-center">
                                <div className='bg-orange-500/20 mb-4 p-2 rounded-lg'>
                                    <Shield className="w-12 h-12 text-orange-500" />
                                </div>
                                <h3 className="text-lg font-semibold text-foreground mb-2">No guardrails yet</h3>
                                <p className="text-muted-foreground mb-4 max-w-sm">Guardrails are rules added to every answer, for example &quot;Never discuss pricing&quot; or &quot;Only answer questions about our product&quot;.</p>
                                <Button className='bg-orange-500 hover:bg-orange-700 cursor-pointer' onClick={openCreate}><Plus className="w-4 h-4 mr-2" /> Create guardrail</Button>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid gap-3">
                            {guardrails.map((rule) => (
                                <Card key={rule.id} className="group py-4">
                                    <CardContent className="flex items-center justify-between gap-3 px-4 sm:px-6">
                                        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                                            <div className="shrink-0 w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center">
                                                <Shield className="w-5 h-5 text-orange-500" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-medium text-foreground truncate">{rule.name}</p>
                                                <p className="text-sm text-muted-foreground line-clamp-2 sm:truncate">{rule.description}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                                            <Button size="icon" aria-label={`Edit ${rule.name}`} onClick={() => openEdit(rule)} className="h-9 w-9 cursor-pointer bg-blue-500/20 text-blue-600 dark:text-blue-300 transition-colors duration-150 hover:bg-blue-500/30">
                                                <Pencil className="w-4 h-4" />
                                            </Button>
                                            <Button size="icon" aria-label={`Delete ${rule.name}`} onClick={() => setDeleteTarget(rule)} className="h-9 w-9 cursor-pointer bg-red-500/15 text-red-600 dark:text-red-300 hover:bg-red-500/30">
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}

                </motion.div>}

            {/* Create/Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={(o) => !isGuardrailSaving && setDialogOpen(o)}>
                <DialogContent>
                    <form onSubmit={handleSave}>
                        <DialogHeader>
                            <DialogTitle className='text-foreground'>{editingRule ? 'Edit guardrail' : 'New guardrail'}</DialogTitle>
                            <DialogDescription className="text-muted-foreground">Write the rule the way you would explain it to a new support agent.</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label className="text-muted-foreground" htmlFor="gr-name">Name <span className='text-red-500'>*</span></Label>
                                <Input className='text-foreground' id="gr-name" maxLength={120} placeholder="e.g., Stay on topic" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-muted-foreground" htmlFor="gr-desc">Rule <span className='text-red-500'>*</span></Label>
                                <Textarea className='text-foreground' id="gr-desc" maxLength={1000} placeholder="e.g., Only answer questions about our products. Politely decline anything else." value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
                            </div>
                        </div>
                        <DialogFooter className="gap-2">
                            <Button type="button" disabled={isGuardrailSaving} className='bg-secondary text-secondary-foreground hover:bg-secondary/80 cursor-pointer' onClick={() => setDialogOpen(false)}>Cancel</Button>
                            <Button type="submit" disabled={isGuardrailSaving} className='bg-orange-500 hover:bg-orange-700 text-white cursor-pointer'>
                                {isGuardrailSaving && <LoaderCircle className="w-4 h-4 mr-2 animate-spin" />}
                                {editingRule ? 'Update' : 'Create'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={!!deleteTarget}
                onOpenChange={(o) => !o && setDeleteTarget(null)}
                title="Delete guardrail?"
                description={<>&quot;{deleteTarget?.name}&quot; will be removed from every chatbot that uses it.</>}
                onConfirm={async () => { if (deleteTarget) await deleteGuardrail(deleteTarget.id); }}
            />

        </SidebarContainer>
    );

}
