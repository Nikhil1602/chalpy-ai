"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion } from 'motion/react';
import { Plus, X } from 'lucide-react';
import { SystemPromptStepProps } from '@/types';
import { constraintSuggestions, personaTemplates, responseFormats } from '@/lib/constants';

const CONSTRAINT_PREFIX = 'CONSTRAINT: ';

export function SystemPromptStep({ systemPrompt, onChange }: SystemPromptStepProps) {

    const [showPersona, setShowPersona] = useState(false);
    const [showConstraints, setShowConstraints] = useState(false);
    const [showFormat, setShowFormat] = useState(false);
    const [customConstraint, setCustomConstraint] = useState('');
    const [pendingPersona, setPendingPersona] = useState<string | null>(null);

    // Chips are read from the prompt itself, so they survive reloads and stay in sync with manual edits.
    const addedConstraints = systemPrompt
        .split('\n')
        .filter(line => line.startsWith(CONSTRAINT_PREFIX))
        .map(line => line.slice(CONSTRAINT_PREFIX.length).trim());

    const appendToPrompt = (text: string) => {
        onChange(systemPrompt.trim() ? `${systemPrompt.trimEnd()}\n\n${text}` : text);
    };

    const addConstraint = (constraint: string) => {
        if (!addedConstraints.includes(constraint)) appendToPrompt(`${CONSTRAINT_PREFIX}${constraint}`);
    };

    const removeConstraint = (constraint: string) => {
        const lines = systemPrompt.split('\n').filter(line => line.trim() !== `${CONSTRAINT_PREFIX}${constraint}`);
        onChange(lines.join('\n').replace(/\n{3,}/g, '\n\n').trim());
    };

    const applyPersona = (prompt: string) => {
        onChange(prompt);
        setPendingPersona(null);
        setShowPersona(false);
    };

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>System Prompt</CardTitle>
                    <CardDescription className='text-muted-foreground'>
                        Define how your chatbot should behave and respond to users
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Textarea aria-label="System prompt" className="min-h-[240px] sm:min-h-[300px] font-mono text-sm" placeholder="You are a helpful AI assistant..." value={systemPrompt} onChange={(e) => onChange(e.target.value)} />
                    <p className="mt-1.5 text-right text-xs text-muted-foreground">{systemPrompt.length.toLocaleString()} characters</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" onClick={() => setShowPersona(true)} className="inline-flex items-center rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground cursor-pointer hover:bg-orange-500/10 hover:border-orange-500/40 transition-colors">
                            <Plus className="w-3 h-3 mr-1" /> Add persona template
                        </button>
                        <button type="button" onClick={() => setShowConstraints(true)} className="inline-flex items-center rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground cursor-pointer hover:bg-orange-500/10 hover:border-orange-500/40 transition-colors">
                            <Plus className="w-3 h-3 mr-1" /> Add constraints
                        </button>
                        <button type="button" onClick={() => setShowFormat(true)} className="inline-flex items-center rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground cursor-pointer hover:bg-orange-500/10 hover:border-orange-500/40 transition-colors">
                            <Plus className="w-3 h-3 mr-1" /> Add response format
                        </button>
                    </div>

                    {/* Added constraints tags */}
                    {addedConstraints.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                            {addedConstraints.map((c) => (
                                <motion.span key={c} initial={{ scale: 0 }} animate={{ scale: 1 }} title={c} className="inline-flex max-w-full items-center gap-1 text-xs pl-2.5 pr-1 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400">
                                    <span className="truncate">{c.length > 40 ? `${c.slice(0, 40)}…` : c}</span>
                                    <button type="button" aria-label={`Remove constraint: ${c}`} className="rounded-full p-1 hover:bg-orange-500/20 cursor-pointer" onClick={() => removeConstraint(c)}>
                                        <X className="w-3 h-3" />
                                    </button>
                                </motion.span>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Persona Template Dialog */}
            <Dialog open={showPersona} onOpenChange={(o) => { setShowPersona(o); if (!o) setPendingPersona(null); }}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="text-foreground">Choose a persona template</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 max-h-[400px] overflow-y-auto hide-scrollbar">
                        {personaTemplates.map((tmpl) => (
                            <button key={tmpl.name} onClick={() => (systemPrompt.trim() && systemPrompt.trim() !== tmpl.prompt.trim() ? setPendingPersona(tmpl.prompt) : applyPersona(tmpl.prompt))} className="w-full text-left cursor-pointer p-4 rounded-xl border border-border hover:border-orange-500/40 hover:bg-orange-500/5 transition-all">
                                <p className="font-semibold text-foreground">{tmpl.name}</p>
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{tmpl.prompt}</p>
                            </button>
                        ))}
                    </div>
                    {pendingPersona && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                            <p className="text-amber-600 dark:text-amber-300">This replaces your current system prompt.</p>
                            <div className="mt-2 flex gap-2">
                                <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-black cursor-pointer" onClick={() => applyPersona(pendingPersona)}>Replace prompt</Button>
                                <Button size="sm" className="bg-secondary hover:bg-secondary/80 text-secondary-foreground cursor-pointer" onClick={() => setPendingPersona(null)}>Keep mine</Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Constraints Dialog */}
            <Dialog open={showConstraints} onOpenChange={setShowConstraints}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="text-foreground">Add constraints</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 max-h-[300px] overflow-y-auto hide-scrollbar">
                        {constraintSuggestions.map((c, i) => (
                            <button key={i} onClick={() => addConstraint(c)} disabled={addedConstraints.includes(c)} className="w-full cursor-pointer text-left p-3 rounded-lg border border-border hover:border-orange-500/40 hover:bg-orange-500/5 hover:text-orange-600 dark:hover:text-orange-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed text-sm">
                                {c}
                            </button>
                        ))}
                    </div>
                    <div className="flex gap-2 mt-2">
                        <Input aria-label="Custom constraint" placeholder="Add custom constraint..." value={customConstraint} onChange={(e) => setCustomConstraint(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && customConstraint.trim()) { e.preventDefault(); addConstraint(customConstraint.trim()); setCustomConstraint(''); } }} />
                        <Button size="sm" className='bg-orange-500 text-white hover:bg-orange-800 cursor-pointer p-4' onClick={() => { if (customConstraint.trim()) { addConstraint(customConstraint.trim()); setCustomConstraint(''); } }}>
                            Add
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Response Format Dialog */}
            <Dialog open={showFormat} onOpenChange={setShowFormat}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle className='text-foreground'>Choose Response Format</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3">
                        {responseFormats.map((fmt) => (
                            <button key={fmt.name} onClick={() => { appendToPrompt(`RESPONSE FORMAT: ${fmt.instruction}`); setShowFormat(false); }} className="w-full cursor-pointer text-left p-4 rounded-xl border border-border hover:border-orange-500/40 hover:bg-orange-500/5 transition-all">
                                <p className="font-semibold text-foreground">{fmt.name}</p>
                                <p className="text-xs text-muted-foreground mt-1">{fmt.instruction}</p>
                            </button>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );

}