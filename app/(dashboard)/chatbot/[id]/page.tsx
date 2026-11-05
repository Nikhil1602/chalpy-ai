"use client"

import { useState, useEffect, useSyncExternalStore, useMemo } from 'react';
import { ArrowLeft, Save, Palette, ChevronLeft, ChevronRight, Clipboard, Play, FlaskConical, TriangleAlert, Info, LoaderCircle, CheckCircle2, History, CloudUpload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWorkspace } from '@/store/WorkspaceContext';
import { Chatbot, statusType, ThemeConfig } from '@/types';
import { motion, AnimatePresence } from 'motion/react';
import { StepIndicator } from '@/components/chatbot/StepIndicator';
import { ThemeCustomizer } from '@/components/chatbot/ThemeCustomizer';
import { AIModelStep } from '@/components/chatbot/AIModelStep';
import { SystemPromptStep } from '@/components/chatbot/SystemPromptStep';
import { GuardrailsStep } from '@/components/chatbot/steps/GuardrailsStep';
import { KnowledgeStep } from '@/components/chatbot/steps/KnowledgeStep';
import { ConversationStarters } from '@/components/chatbot/steps/ConversationStarters';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useStepper, useToast } from '@/hooks';
import useBuilderDraft, { timeAgo } from '@/hooks/useBuilderDraft';
import { SidebarContainer } from '@/components/layout';
import { defaultTheme, tones } from '@/lib/constants';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';

const noopSubscribe = () => () => { };

/* Everything the builder edits, minus secrets (the API key is never written to drafts). */
type DraftSnapshot = {
  form: Pick<Chatbot, 'name' | 'description' | 'role' | 'systemPrompt' | 'tone' | 'enableMemory' | 'saveTranscripts' | 'provider' | 'model' | 'configuration'>;
  guardrailIds: string[];
  knowledgeIds: string[];
};

function toSnapshot(form: Partial<Chatbot>, guardrailIds: string[], knowledgeIds: Iterable<string>): DraftSnapshot {
  return {
    form: {
      name: form.name ?? '', description: form.description ?? '', role: form.role ?? '', systemPrompt: form.systemPrompt ?? '',
      tone: form.tone ?? 'professional', enableMemory: form.enableMemory ?? true, saveTranscripts: form.saveTranscripts ?? true,
      provider: form.provider ?? 'groq', model: form.model ?? '', configuration: form.configuration ?? defaultTheme,
    },
    guardrailIds: [...guardrailIds].sort(),
    knowledgeIds: [...knowledgeIds].sort(),
  };
}

export default function ChatbotEditor() {

  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();

  const { guardrails, addGuardrail, isChatbotsLoading, isSaving, fetchBot, resetForm, formData, handleSaveAdd, handleSaveUpdate, setFormData } = useWorkspace();
  const isNew = id === 'new';

  // Embed snippet points at whichever deployment the owner is using.
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => '');
  const position = formData.configuration?.position ?? 'bottom-right';
  const embedSnippet = `<script src="${origin}/widget.min.js" data-bot-id="${id}" data-position="${position}" async></script>`;
  const isActive = (formData.configuration?.status ?? 'active') === 'active';

  const [selectedGuardrailIds, setSelectedGuardrailIds] = useState<string[]>([]);
  const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<Set<string>>(new Set([]));
  const [ready, setReady] = useState(false);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);

  const { showToast } = useToast();
  const { steps, currentStep, completedSteps, goNext, goPrev, handleStepClick, restoreStep } = useStepper({ isNew, formData, initialStep: !isNew && searchParams.get('step') === 'deploy' ? 5 : 0 });

  /* ---------- autosaved draft ---------- */
  const snapshot = useMemo(() => ({ ...toSnapshot(formData, selectedGuardrailIds, selectedKnowledgeIds), step: currentStep }), [formData, selectedGuardrailIds, selectedKnowledgeIds, currentStep]);
  const draft = useBuilderDraft(`chalpy:draft:${id}`, { ready, snapshot });

  const applyDraft = () => {
    const saved = draft.read();
    if (!saved?.form) return;
    setFormData(prev => ({ ...prev, ...saved.form }));
    setSelectedGuardrailIds(saved.guardrailIds ?? []);
    setSelectedKnowledgeIds(new Set(saved.knowledgeIds ?? []));
    if (typeof (saved as { step?: number }).step === 'number') restoreStep((saved as { step?: number }).step!);
    setRestoredAt(saved.savedAt);
  };

  const load = () => {
    setReady(false);
    if (isNew) {
      resetForm();
      setSelectedGuardrailIds([]);
      setSelectedKnowledgeIds(new Set());
      applyDraft();
      setReady(true);
      return;
    }
    fetchBot(id as string, (data) => {
      setSelectedGuardrailIds(data.guardrails?.filter((g) => g.enabled).map((g) => g.id) || []);
      setSelectedKnowledgeIds(new Set(data.knowledge?.filter((k) => k.enabled).map((k) => k.id) || []));
      applyDraft();
      setReady(true);
    });
  };

  // Load the bot (or a blank form), then layer any unsaved draft on top. Runs after mount
  // because drafts live in localStorage, which only exists in the browser.
  useEffect(() => {
    queueMicrotask(load);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const discardDraft = () => {
    draft.clear();
    setRestoredAt(null);
    if (isNew) restoreStep(0);
    load();
    showToast('Unsaved changes discarded', 'info');
  };

  const handleSave = async () => {

    if (isSaving) return;

    if (isNew) {
      const created = await handleSaveAdd({ selectedGuardrailIds, selectedKnowledgeIds });
      // Land on the new bot's Deploy step so the real embed code is right there.
      if (created) { draft.clear(); router.replace(`/chatbot/${created.id}?step=deploy`); }
      return;
    }

    // Stay on the page (with the user's input intact) if the save failed.
    const saved = await handleSaveUpdate({ selectedGuardrailIds, selectedKnowledgeIds, id: id as string });
    if (saved) { draft.clear(); router.push(`/chatbot`); }

  };

  const toggleGuardrail = (gid: string) => {
    setSelectedGuardrailIds(prev => prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid]);
  };

  const toggleSelectKnowledgeFile = (fid: string) => {
    setSelectedKnowledgeIds(prev => {
      const next = new Set(prev);
      if (next.has(fid)) next.delete(fid); else next.add(fid);
      return next;
    });
  };

  return (
    <SidebarContainer>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">

        <div className="flex items-center gap-3 sm:gap-4 min-w-0">

          <Button aria-label="Back to chatbots" onClick={() => router.push('/chatbot')} className='bg-secondary cursor-pointer hover:bg-secondary/80 text-secondary-foreground shrink-0' size="icon">
            <ArrowLeft className="w-5 h-5" />
          </Button>

          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">
              {isNew ? 'Create New Chatbot' : 'Edit Chatbot'}
            </h1>
            <p className="text-muted-foreground text-sm">
              Step {currentStep + 1} of {steps.length} — {steps[currentStep].label}
            </p>
          </div>

        </div>

        {!isChatbotsLoading && <div className="flex items-center gap-3">
          {draft.savedAt && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-muted-foreground" title="Your changes are kept on this device until you save">
              <CloudUpload className="h-3.5 w-3.5" /> Draft saved {timeAgo(draft.savedAt)}
            </span>
          )}
          {!isNew && (
            <Link href={`/chatbot/${id}/playground`}>
              <Button className='bg-secondary cursor-pointer hover:bg-secondary/80 text-foreground transition-colors duration-100' size="sm">
                <FlaskConical className="w-4 h-4 mr-2" /> Test
              </Button>
            </Link>
          )}
        </div>}

      </div>

      {restoredAt && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-orange-500/30 bg-orange-500/5 px-4 py-3 text-sm">
          <span className="flex items-start gap-2 text-foreground">
            <History className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
            <span>
              Restored your unsaved changes from {timeAgo(restoredAt)}.
              {isNew && <span className="text-muted-foreground"> For security, the API key isn&apos;t kept in drafts, so re-enter it in the AI Model step.</span>}
            </span>
          </span>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={discardDraft}>Discard</Button>
            <Button type="button" size="sm" className="bg-orange-500 text-white hover:bg-orange-600 cursor-pointer" onClick={() => setRestoredAt(null)}>Keep editing</Button>
          </div>
        </div>
      )}

      {/* Step Indicator */}
      {isChatbotsLoading ?
        <div className='mb-6'>
          <Skeleton className='h-20 w-full bg-muted' />
        </div>
        : <div className="mb-6">
          <StepIndicator steps={steps} currentStep={currentStep} completedSteps={completedSteps} onStepClick={handleStepClick} />
        </div>}

      {/* Step Content */}
      {isChatbotsLoading ?
        <div className='my-3'>
          <Skeleton className='h-120 w-full bg-muted' />
        </div>
        :
        <AnimatePresence mode="wait">

          <motion.div key={currentStep} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>

            {/* Step 0: General */}
            {currentStep === 0 && (
              <div className="space-y-6">
                <div className="grid gap-6 xl:grid-cols-2">

                  <Card>
                    <CardHeader>
                      <CardTitle>Basic Information</CardTitle>
                      <CardDescription className='text-muted-foreground'>Set up your chatbot&apos;s identity</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Name <span className="text-red-500">*</span></Label>
                        <Input id="name" placeholder="e.g., Customer Support Bot" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="description">Description</Label>
                        <Textarea id="description" placeholder="Briefly describe what this chatbot does..." value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="role">Role <span className="text-red-500">*</span></Label>
                        <Input id="role" placeholder="e.g., Support Agent" value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })} required />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Behavior Settings</CardTitle>
                      <CardDescription className='text-muted-foreground'>Configure how your chatbot responds</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="tone">Conversation Tone</Label>
                        <Select value={formData.tone} onValueChange={(v: Chatbot['tone']) => setFormData({ ...formData, tone: v })}>
                          <SelectTrigger id="tone"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {tones.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex items-center justify-between py-4 border-b border-border">
                        <div className="space-y-0.5">
                          <Label htmlFor="memory">Conversation Memory</Label>
                          <p className="text-sm text-muted-foreground">Remember context from previous messages</p>
                        </div>
                        <Switch id="memory" checked={formData.enableMemory} onCheckedChange={(c) => setFormData({ ...formData, enableMemory: c })} />
                      </div>
                      <div className="flex items-center justify-between gap-4 py-4 border-b border-border">
                        <div className="space-y-0.5">
                          <Label htmlFor="transcripts">Save conversation history</Label>
                          <p className="text-sm text-muted-foreground">Review chats in Conversations and spot questions the bot couldn&apos;t answer</p>
                        </div>
                        <Switch id="transcripts" checked={formData.saveTranscripts ?? true} onCheckedChange={(c) => setFormData({ ...formData, saveTranscripts: c })} />
                      </div>
                      <div className="flex items-center justify-between py-4">
                        <div className="space-y-0.5">
                          <Label htmlFor="status">Status</Label>
                          <p className="text-sm text-muted-foreground">Make this chatbot active</p>
                        </div>
                        <Select value={formData?.configuration?.status} onValueChange={(v: statusType) => setFormData({ ...formData, configuration: { ...formData.configuration, status: v } as ThemeConfig })}>
                          <SelectTrigger id="status" className="w-32"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="paused">Paused</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </CardContent>
                  </Card>

                </div>

                {/* Theme Customizer */}
                <div className="pt-2">
                  <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                    <Palette className="w-5 h-5 text-orange-500" /> Theme & Appearance
                  </h2>
                  <ThemeCustomizer theme={formData.configuration || defaultTheme} onChange={(theme) => setFormData({ ...formData, configuration: theme })} botName={formData.name || ''} />
                </div>
              </div>
            )}

            {/* Step 1: AI Model */}
            {currentStep === 1 && (
              <AIModelStep formData={formData} setFormData={setFormData} />
            )}

            {/* Step 2: System Prompt */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <SystemPromptStep systemPrompt={formData.systemPrompt || ''} onChange={(systemPrompt) => setFormData({ ...formData, systemPrompt })} />
                <ConversationStarters
                  welcomeMessage={formData.configuration?.welcomeMessage ?? ''}
                  questions={formData.configuration?.suggestedQuestions ?? []}
                  onChange={({ welcomeMessage, suggestedQuestions }) => setFormData({ ...formData, configuration: { ...(formData.configuration ?? defaultTheme), welcomeMessage, suggestedQuestions } as ThemeConfig })}
                />
              </div>
            )}

            {/* Step 3: Guardrails (create inline: never leave the builder) */}
            {currentStep === 3 && (
              <GuardrailsStep
                guardrails={guardrails}
                selectedIds={selectedGuardrailIds}
                onToggle={toggleGuardrail}
                onSetSelected={setSelectedGuardrailIds}
                addGuardrail={addGuardrail}
              />
            )}

            {/* Step 4: Knowledge (upload inline) */}
            {currentStep === 4 && (
              <KnowledgeStep selectedIds={selectedKnowledgeIds} onToggle={toggleSelectKnowledgeFile} onSetSelected={setSelectedKnowledgeIds} />
            )}

            {/* Step 5: Deploy */}
            {currentStep === 5 && (
              <Card>
                <CardHeader>
                  <CardTitle>Deployment</CardTitle>
                  <CardDescription className='text-muted-foreground'>Add this chatbot to any website with one line of code</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">

                  {isNew ? (
                    <div className="p-4 rounded-lg bg-orange-500/5 border border-orange-500/20 flex items-start gap-3">
                      <Info className="w-5 h-5 text-orange-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-medium text-foreground">Create the chatbot to get your embed code</p>
                        <p className="text-sm text-muted-foreground mt-1">Click <span className="text-foreground">Create Chatbot</span> below. You will come straight back here with a ready-to-paste script.</p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {isActive ? (
                        <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20 flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-4 h-4 shrink-0" /> This chatbot is active and will appear on your website.
                        </div>
                      ) : (
                        <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <TriangleAlert className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="font-medium text-foreground">This chatbot is {formData.configuration?.status}</p>
                              <p className="text-sm text-muted-foreground mt-1">The widget stays hidden on your website until the chatbot is active. Save after changing it.</p>
                            </div>
                          </div>
                          <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-black cursor-pointer" onClick={() => setFormData({ ...formData, configuration: { ...formData.configuration, status: 'active' } as ThemeConfig })}>
                            Set active
                          </Button>
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label>Embed script</Label>
                        <div className="bg-muted rounded-lg p-4 font-mono text-xs sm:text-sm overflow-x-auto">
                          <code className="text-foreground whitespace-pre-wrap break-all">{embedSnippet}</code>
                        </div>
                        <p className='text-xs text-muted-foreground flex items-start gap-2'><Info size={15} className="shrink-0 mt-px" />Paste this just before the closing &lt;/body&gt; tag of your website.</p>
                        <Button className="bg-orange-600 hover:bg-orange-700 cursor-pointer" size="sm" onClick={async () => {
                          try { await navigator.clipboard.writeText(embedSnippet); showToast('Copied to clipboard!', 'success'); }
                          catch { showToast('Copy failed. Select the code and copy it manually.', 'error'); }
                        }}>
                          <Clipboard className="w-4 h-4 mr-2" /> Copy embed code
                        </Button>
                      </div>

                      <div className="space-y-2">
                        <Label>Direct link</Label>
                        <div className="bg-muted rounded-lg p-4 font-mono text-xs sm:text-sm overflow-x-auto">
                          <code className="text-foreground break-all">{`${origin}/v1/embed/${id}`}</code>
                        </div>
                        <p className="text-xs text-muted-foreground">Opens the widget on its own page, handy for sharing or quick testing.</p>
                      </div>
                    </>
                  )}

                </CardContent>
              </Card>
            )}

          </motion.div>

        </AnimatePresence>
      }

      {/* Navigation Buttons */}
      {isChatbotsLoading ?
        <div className='mt-8'>
          <Skeleton className='h-20 w-full bg-muted' />
        </div> :
        <div className="flex flex-wrap items-center justify-between gap-3 mt-8 pt-6 border-t border-border">

          <Button className='cursor-pointer bg-secondary hover:bg-secondary/80 text-secondary-foreground' onClick={goPrev} disabled={currentStep === 0 || isSaving}>
            <ChevronLeft className="w-4 h-4 mr-1" /> Previous
          </Button>

          <div className="hidden sm:block text-sm text-muted-foreground">
            {currentStep + 1} / {steps.length}
          </div>

          {currentStep < steps.length - 1 ? (
            <Button className='cursor-pointer bg-orange-500 hover:bg-orange-700' onClick={goNext}>
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <div className='flex flex-wrap gap-2 sm:gap-3'>
              {!isNew && (
                <Link href={`/chatbot/${id}/playground`}>
                  <Button className='bg-secondary hover:bg-secondary/80 text-secondary-foreground cursor-pointer transition-colors duration-150'>
                    <Play className="w-4 h-4 mr-1" />
                    Playground
                  </Button>
                </Link>
              )}
              <Button disabled={isSaving} className='bg-orange-500 hover:bg-orange-600 text-white cursor-pointer transition-colors duration-150' onClick={handleSave}>
                {isSaving ? <LoaderCircle className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                {isSaving ? 'Saving…' : isNew ? 'Create Chatbot' : 'Save Changes'}
              </Button>
            </div>
          )}
        </div>}

    </SidebarContainer>
  );
};

