"use client";

import { useState } from 'react';
import { motion } from 'motion/react';
import { Bot, Cpu, MoreVertical, Pencil, Play, Trash } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import { aiPlatforms } from '@/lib/constants';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ChatbotCardProps } from '@/types';
import Link from "next/link";

const statusColors: Record<string, string> = {
    active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    draft: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    paused: 'bg-muted/10 text-muted-foreground border-border/30',
};

const toneColors: Record<string, string> = {
    professional: 'border-blue-500/60',
    friendly: 'border-green-500/60',
    casual: 'border-yellow-500/60',
    formal: 'border-red-500/60',
};

export function ChatbotCard({ deleteChatbot, chatbot, index, messages7d }: ChatbotCardProps) {

    const [confirmOpen, setConfirmOpen] = useState(false);

    const status = chatbot.configuration?.status ?? 'active';
    const platform = aiPlatforms.find(p => p.id === chatbot.provider);
    const modelLabel = platform?.models.find(m => m.value === chatbot.model)?.label ?? chatbot.model;

    return (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: Math.min(index, 6) * 0.06 }}>
            <Card className="group h-full">
                <CardContent className="px-4 sm:px-6 flex flex-col h-full">
                    <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 shrink-0 rounded-xl bg-orange-500/20 flex items-center justify-center">
                                <Bot className="w-6 h-6 text-orange-500" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-semibold text-foreground truncate">{chatbot.name}</h3>
                                <p className="text-sm text-muted-foreground truncate">{chatbot.role}</p>
                            </div>
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" aria-label={`More actions for ${chatbot.name}`} className="cursor-pointer shrink-0 bg-orange-500/20 hover:bg-orange-500/40">
                                    <MoreVertical className="w-4 h-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuGroup>
                                    <DropdownMenuItem onSelect={() => setConfirmOpen(true)} className='text-red-600 dark:text-red-400 focus:text-red-600 dark:focus:text-red-300 focus:bg-red-500/10 cursor-pointer'>
                                        <Trash className="w-4 h-4 mr-2" />
                                        Delete
                                    </DropdownMenuItem>
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-[2.5rem]">
                        {chatbot.description || 'No description'}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 mb-4">
                        <Badge variant="outline" className={cn('capitalize', statusColors[status])}>{status}</Badge>
                        <Badge variant="outline" className={cn('capitalize', toneColors[chatbot.tone] ?? 'border-border')}>{chatbot.tone}</Badge>
                        {chatbot.enableMemory && <Badge className='border-orange-500/60' variant="outline">Memory</Badge>}
                        {messages7d !== undefined && (
                            <Link href={`/conversations?botId=${chatbot.id}`} className="ml-auto text-xs text-muted-foreground tabular-nums hover:text-orange-600 dark:hover:text-orange-400 hover:underline" title="Messages answered in the last 7 days · open conversations">
                                {messages7d.toLocaleString()} msg{messages7d === 1 ? '' : 's'} · 7d
                            </Link>
                        )}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
                            <Cpu className="w-4 h-4 shrink-0" />
                            <span className="truncate">{platform?.name ?? chatbot.provider} · {modelLabel}</span>
                        </div>
                        <div className="flex gap-2">
                            <Button asChild className='cursor-pointer bg-orange-500 hover:bg-orange-600 text-white' size="sm">
                                <Link href={`/chatbot/${chatbot.id}/playground`}>
                                    <Play className="w-4 h-4 mr-1" /> Test
                                </Link>
                            </Button>
                            <Button asChild className='cursor-pointer bg-secondary hover:bg-secondary/80 text-secondary-foreground' size="sm">
                                <Link href={`/chatbot/${chatbot.id}`}>
                                    <Pencil className="w-4 h-4 mr-1" /> Edit
                                </Link>
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title="Delete chatbot?"
                description={<>&quot;{chatbot.name}&quot; will stop working on every website it is embedded on. This cannot be undone.</>}
                onConfirm={() => deleteChatbot(chatbot.id)}
            />
        </motion.div>
    );
}
