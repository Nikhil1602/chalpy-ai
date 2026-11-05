"use client"

import { useState, useEffect, useSyncExternalStore } from 'react';
import { ArrowLeft, Save, Shield, Palette, ChevronLeft, ChevronRight, Clipboard, Play, FlaskConical, Settings, ExternalLink, TriangleAlert, ArrowUpRight, Info, LoaderCircle, CheckCircle2 } from 'lucide-react';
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
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useStepper, useToast } from '@/hooks';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { SidebarContainer } from '@/components/layout';
import { defaultTheme, formatSize, getFileExt, tones } from '@/lib/constants';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';

const noopSubscribe = () => () => { };

export default function ChatbotEditor() {

  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();

  const { guardrails, isChatbotsLoading, isSaving, fetchBot, resetForm, knowledgeFiles, formData, handleSaveAdd, handleSaveUpdate, setFormData, getFileIcon } = useWorkspace();
  const isNew = id === 'new';

  // Embed snippet points at whichever deployment the owner is using.
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => '');
  const position = formData.configuration?.position ?? 'bottom-right';
  const embedSnippet = `<script src="${origin}/widget.min.js" data-bot-id="${id}" data-position="${position}" async></script>`;
  const isActive = (formData.configuration?.status ?? 'active') === 'active';

  const [selectedGuardrailIds, setSelectedGuardrailIds] = useState<string[]>([]);
  const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<Set<string>>(new Set([]));

  const { showToast } = useToast();

  useEffect(() => {

    if (isNew) {
      resetForm();
      return;
    };

    const fetchChatBot = async () => {

      fetchBot(id as string, (data) => {
        setSelectedGuardrailIds(data.guardrails?.filter((g) => g.enabled).map((g) => g.id) || []);
        setSelectedKnowledgeIds(new Set(data.knowledge?.filter((k) => k.enabled).map((k) => k.id) || []));
      });

    }

    fetchChatBot();

  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const { steps, currentStep, completedSteps, goNext, goPrev, handleStepClick } = useStepper({ isNew, formData, initialStep: !isNew && searchParams.get('step') === 'deploy' ? 5 : 0 });

  const handleSave = async () => {

    if (isSaving) return;

    if (isNew) {
      const created = await handleSaveAdd({ selectedGuardrailIds, selectedKnowledgeIds });
      // Land on the new bot's Deploy step so the real embed code is right there.
      if (created) router.replace(`/chatbot/${created.id}?step=deploy`);
      return;
    }

    // Stay on the page (with the user's input intact) if the save failed.
    const saved = await handleSaveUpdate({ selectedGuardrailIds, selectedKnowledgeIds, id: id as string });
    if (saved) router.push(`/chatbot`);

  };

  const toggleGuardrail = (id: string) => {
    setSelectedGuardrailIds(selectedGuardrailIds.includes(id) ? selectedGuardrailIds.filter((gid) => gid !== id) : [...selectedGuardrailIds, id]);
  };

  const toggleAll = () => {
    setSelectedGuardrailIds(selectedGuardrailIds.length === guardrails.length ? [] : guardrails.map((g) => g.id));
  };

  const toggleSelectKnowledgeFile = (id: string) => {

    setSelectedKnowledgeIds(prev => {
      const next = new Set(prev);

      if (next.has(id)) next.delete(id);
      else next.add(id);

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
          {!isNew && (
            <Link href={`/chatbot/${id}/playground`}>
              <Button className='bg-secondary cursor-pointer hover:bg-secondary/80 text-foreground transition-colors duration-100' size="sm">
                <FlaskConical className="w-4 h-4 mr-2" /> Test
              </Button>
            </Link>
          )}
        </div>}

      </div>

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
              <SystemPromptStep systemPrompt={formData.systemPrompt || ''} onChange={(systemPrompt) => setFormData({ ...formData, systemPrompt })} />
            )}

            {/* Step 3: Guardrails */}
            {currentStep === 3 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <CardTitle>Safety Guardrails</CardTitle>
                      <CardDescription className='text-muted-foreground'>Select guardrails to apply to this chatbot</CardDescription>
                    </div>
                    <Link href="/guardrails">
                      <Button className='bg-orange-600 hover:bg-orange-700 cursor-pointer' size="sm">
                        <Settings className="w-4 h-4 mr-2" /> Manage Guardrails
                        <ExternalLink className="w-3 h-3 ml-1.5" />
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">

                  {guardrails.length === 0 ? (
                    <div className="text-center py-10 border rounded-md border-dashed">
                      <Shield className="w-10 h-10 text-orange-700 mx-auto mb-3" />
                      <p className="text-muted-foreground mb-3">No guardrails available yet.</p>
                      <Link href="/guardrails">
                        <Button className='bg-orange-500 hover:bg-orange-700 cursor-pointer' size="sm">Create Guardrails</Button>
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between pb-2 border-b border-border">
                        <span className="text-sm text-muted-foreground">
                          {selectedGuardrailIds.length} of {guardrails.length} selected
                        </span>
                        <Button className='bg-secondary hover:bg-secondary/80 cursor-pointer text-secondary-foreground' size="sm" onClick={toggleAll}>
                          {selectedGuardrailIds.length === guardrails.length ? 'Deselect All' : 'Select All'}
                        </Button>
                      </div>
                      {guardrails.map((rule) => (
                        <label key={rule.id} className="flex items-center justify-between gap-4 p-4 rounded-lg border cursor-pointer hover:bg-muted/50 transition-colors">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className='p-2 bg-orange-500/20 rounded-md'>
                              <Shield className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-foreground">{rule.name}</p>
                              <p className="text-sm text-muted-foreground">{rule.description}</p>
                            </div>
                          </div>
                          <Switch aria-label={`Use guardrail ${rule.name}`} checked={selectedGuardrailIds.includes(rule.id)} onCheckedChange={() => toggleGuardrail(rule.id)} className="mt-0.5" />
                        </label>
                      ))}
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Step 4: Knowledge */}
            {currentStep === 4 && (
              <Card>

                <CardHeader>
                  <CardTitle>Knowledge Base</CardTitle>
                  <CardDescription className='text-muted-foreground'>Upload documents to train your chatbot with custom knowledge</CardDescription>
                </CardHeader>

                <CardContent>

                  {knowledgeFiles.length === 0 ?
                    <div className="border-2 border-dashed border-border rounded-xl p-8 sm:p-12 text-center cursor-pointer transition-colors" onClick={() => { }} onDragOver={(e) => e.preventDefault()}>
                      <TriangleAlert className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                      <h3 className="text-base font-semibold text-foreground mb-1">No files in knowledge base</h3>
                      <p className="text-sm text-muted-foreground mb-3">kindly add files to knowledge base</p>
                      <Button onClick={() => router.push("/knowledge-base")} className='bg-orange-500 hover:bg-orange-600 cursor-pointer'>Go to knowledge base <ArrowUpRight /></Button>
                    </div> :
                    <div className="divide-y mt-2 divide-border rounded-lg border overflow-hidden">
                      {knowledgeFiles.map((file) => (
                        <div key={file.id} className={`flex items-center gap-3 px-4 py-3 transition-colors ${selectedKnowledgeIds.has(file.id || "") ? 'bg-orange-500/5' : 'hover:bg-muted/40'}`}>
                          <Checkbox checked={selectedKnowledgeIds.has(file.id || "")} onCheckedChange={() => toggleSelectKnowledgeFile(file.id)} />
                          {getFileIcon(file.type)}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                            <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>
                          </div>
                          <Badge className="text-[10px] bg-secondary shrink-0">
                            {getFileExt(file.name)}
                          </Badge>

                        </div>
                      ))}
                    </div>
                  }

                </CardContent>
              </Card>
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

