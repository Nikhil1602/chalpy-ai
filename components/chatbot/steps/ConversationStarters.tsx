"use client";

import { MessageCircleQuestion, Plus, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { DEFAULT_WELCOME } from '@/hooks/useChat';

const MAX_QUESTIONS = 4;

type Props = {
    welcomeMessage: string;
    questions: string[];
    onChange: (next: { welcomeMessage: string; suggestedQuestions: string[] }) => void;
};

/* Welcome message + starter questions shown as tappable chips in the widget. */
export function ConversationStarters({ welcomeMessage, questions, onChange }: Props) {

    const setQuestion = (i: number, value: string) => {
        const next = [...questions];
        next[i] = value;
        onChange({ welcomeMessage, suggestedQuestions: next });
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><MessageCircleQuestion className="h-5 w-5 text-orange-500" /> Conversation starters</CardTitle>
                <CardDescription>The first thing visitors see. Suggested questions show as buttons, so people can start with one tap.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">

                <div className="space-y-2">
                    <Label htmlFor="welcome-message">Welcome message</Label>
                    <Textarea id="welcome-message" rows={2} maxLength={500} value={welcomeMessage} placeholder={DEFAULT_WELCOME}
                        onChange={(e) => onChange({ welcomeMessage: e.target.value, suggestedQuestions: questions })} />
                    <p className="text-xs text-muted-foreground">Leave empty to use the default greeting.</p>
                </div>

                <div className="space-y-2">
                    <Label>Suggested questions <span className="font-normal text-muted-foreground">({questions.length}/{MAX_QUESTIONS})</span></Label>
                    {questions.map((q, i) => (
                        <div key={i} className="flex items-center gap-2">
                            <Input aria-label={`Suggested question ${i + 1}`} value={q} maxLength={100} placeholder="e.g., What is your refund policy?" onChange={(e) => setQuestion(i, e.target.value)} />
                            <Button type="button" variant="ghost" size="icon" aria-label={`Remove question ${i + 1}`} className="shrink-0 cursor-pointer text-muted-foreground hover:text-red-500"
                                onClick={() => onChange({ welcomeMessage, suggestedQuestions: questions.filter((_, idx) => idx !== i) })}>
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                    ))}
                    {questions.length < MAX_QUESTIONS && (
                        <Button type="button" variant="outline" size="sm" className="cursor-pointer" onClick={() => onChange({ welcomeMessage, suggestedQuestions: [...questions, ''] })}>
                            <Plus className="mr-1.5 h-4 w-4" /> Add question
                        </Button>
                    )}
                </div>

            </CardContent>
        </Card>
    );
}
