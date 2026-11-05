"use client";

import { useState } from 'react';
import { LoaderCircle, Plus, Shield, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { GuardrailRule } from '@/types';

/* Ready-made rules owners can add with one click. */
const TEMPLATES = [
    { name: 'Stay on topic', description: 'Only answer questions about our business, products and services. Politely decline anything unrelated.' },
    { name: 'No professional advice', description: 'Do not give medical, legal or financial advice. Suggest consulting a qualified professional instead.' },
    { name: 'Respectful language', description: 'Always be polite and professional. Never use offensive, discriminatory or profane language.' },
    { name: 'Protect privacy', description: 'Never ask for passwords, payment card numbers or other sensitive personal data.' },
    { name: 'Escalate to a human', description: 'If the user is frustrated or asks for a person, apologise and tell them how to contact the support team.' },
    { name: 'No made-up facts', description: 'If the answer is not in the knowledge base, say you do not know instead of guessing.' },
];

type Props = {
    guardrails: GuardrailRule[];
    selectedIds: string[];
    onToggle: (id: string) => void;
    onSetSelected: (ids: string[]) => void;
    addGuardrail: (rule: { name: string; description: string }) => Promise<GuardrailRule | null>;
};

export function GuardrailsStep({ guardrails, selectedIds, onToggle, onSetSelected, addGuardrail }: Props) {

    const [dialogOpen, setDialogOpen] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [saving, setSaving] = useState(false);
    const [addingTemplate, setAddingTemplate] = useState<string | null>(null);

    const existingNames = new Set(guardrails.map(g => g.name.toLowerCase()));
    const templates = TEMPLATES.filter(t => !existingNames.has(t.name.toLowerCase()));
    const allSelected = guardrails.length > 0 && selectedIds.length === guardrails.length;

    // New rules are switched on for this bot straight away.
    const create = async (rule: { name: string; description: string }) => {
        const created = await addGuardrail(rule);
        if (created) onSetSelected([...selectedIds, created.id]);
        return created;
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !description.trim()) return;
        setSaving(true);
        const created = await create({ name: name.trim(), description: description.trim() });
        setSaving(false);
        if (created) { setDialogOpen(false); setName(''); setDescription(''); }
    };

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <CardTitle>Safety guardrails</CardTitle>
                        <CardDescription>Rules added to every conversation. Turn on the ones this chatbot should follow.</CardDescription>
                    </div>
                    <Button type="button" size="sm" className="bg-orange-500 text-white hover:bg-orange-600 cursor-pointer" onClick={() => setDialogOpen(true)}>
                        <Plus className="w-4 h-4 mr-1.5" /> New guardrail
                    </Button>
                </div>
            </CardHeader>

            <CardContent className="space-y-5">

                {guardrails.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between pb-1">
                            <span className="text-sm text-muted-foreground">{selectedIds.length} of {guardrails.length} active for this chatbot</span>
                            <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={() => onSetSelected(allSelected ? [] : guardrails.map(g => g.id))}>
                                {allSelected ? 'Turn all off' : 'Turn all on'}
                            </Button>
                        </div>
                        {guardrails.map((rule) => {
                            const on = selectedIds.includes(rule.id);
                            return (
                                <label key={rule.id} className={`flex items-center justify-between gap-4 p-3 sm:p-4 rounded-lg border cursor-pointer transition-colors ${on ? 'border-orange-500/40 bg-orange-500/5' : 'border-border hover:bg-muted/60'}`}>
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className="p-2 bg-orange-500/15 rounded-md shrink-0"><Shield className="w-4 h-4 text-orange-500" /></div>
                                        <div className="min-w-0">
                                            <p className="font-medium text-foreground">{rule.name}</p>
                                            <p className="text-sm text-muted-foreground line-clamp-2">{rule.description}</p>
                                        </div>
                                    </div>
                                    <Switch aria-label={`Use guardrail ${rule.name}`} checked={on} onCheckedChange={() => onToggle(rule.id)} />
                                </label>
                            );
                        })}
                    </div>
                )}

                {templates.length > 0 && (
                    <div>
                        <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-foreground"><Sparkles className="h-4 w-4 text-orange-500" /> Quick add</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {templates.map(t => (
                                <button
                                    key={t.name}
                                    type="button"
                                    disabled={addingTemplate !== null}
                                    onClick={async () => { setAddingTemplate(t.name); await create(t); setAddingTemplate(null); }}
                                    className="flex items-start gap-2 rounded-lg border border-dashed border-border p-3 text-left text-sm transition-colors hover:border-orange-500/50 hover:bg-orange-500/5 cursor-pointer disabled:opacity-60"
                                >
                                    {addingTemplate === t.name ? <LoaderCircle className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-orange-500" /> : <Plus className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />}
                                    <span>
                                        <span className="block font-medium text-foreground">{t.name}</span>
                                        <span className="block text-xs text-muted-foreground line-clamp-2">{t.description}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {guardrails.length === 0 && templates.length === 0 && (
                    <p className="text-sm text-muted-foreground">No guardrails yet.</p>
                )}

            </CardContent>

            <Dialog open={dialogOpen} onOpenChange={(o) => !saving && setDialogOpen(o)}>
                <DialogContent>
                    <form onSubmit={submit}>
                        <DialogHeader>
                            <DialogTitle className="text-foreground">New guardrail</DialogTitle>
                            <DialogDescription>It will be saved to your workspace and turned on for this chatbot.</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label htmlFor="step-gr-name">Name</Label>
                                <Input id="step-gr-name" autoFocus maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Stay on topic" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="step-gr-desc">Rule</Label>
                                <Textarea id="step-gr-desc" rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g., Only answer questions about our products." />
                            </div>
                        </div>
                        <DialogFooter className="gap-2">
                            <Button type="button" disabled={saving} className="bg-secondary text-secondary-foreground hover:bg-secondary/80 cursor-pointer" onClick={() => setDialogOpen(false)}>Cancel</Button>
                            <Button type="submit" disabled={saving || !name.trim() || !description.trim()} className="bg-orange-500 text-white hover:bg-orange-600 cursor-pointer">
                                {saving && <LoaderCircle className="w-4 h-4 mr-2 animate-spin" />} Add &amp; turn on
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
