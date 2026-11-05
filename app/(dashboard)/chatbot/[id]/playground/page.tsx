"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowLeft, RotateCcw, ChevronDown, ChevronUp, File, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { Badge } from '@/components/ui/badge';
import { useWorkspace } from '@/store/WorkspaceContext';
import { useChat } from '@/hooks';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import SidebarContainer from '@/components/layout/SidebarContainer';
import { Chatbot, KnowledgeFile } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';

export default function Playground() {

    const { id } = useParams();
    const { fetchBot, getSelectiveFiles } = useWorkspace();
    const [chatbot, setChatbot] = useState<Chatbot | null>(null);
    const { messages, isMsgLoading, sendMessage, tokens, lastMeta, clearMessages } = useChat(id as string, "playground", chatbot?.configuration?.welcomeMessage);
    const starters = (chatbot?.configuration?.suggestedQuestions ?? []).filter(q => q.trim());
    const router = useRouter();

    const showDevMode = false;
    const [showPrompt, setShowPrompt] = useState(false);
    const [showPrompt2, setShowPrompt2] = useState(false);

    const [currentKnowledgeBase, setCurrentKnowledgeBase] = useState<KnowledgeFile[]>([]);
    const [currentKnowledgeIds, setCurrentKnowledgeIds] = useState<string[] | []>([]);

    useEffect(() => {

        const getKnowledgeBases = async (chatbot: Chatbot) => {
            const knowledgeIds = chatbot?.knowledge?.filter(x => x.enabled).map(x => x.id) ?? [];
            const result = await getSelectiveFiles(knowledgeIds);
            setCurrentKnowledgeBase(result);
            setCurrentKnowledgeIds(knowledgeIds);
        }

        const fetchChatBot = async () => {

            fetchBot(id as string, (data) => {
                setChatbot(data);
                getKnowledgeBases(data);
            });

        }

        fetchChatBot();

    }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!chatbot) {
        return (
            <SidebarContainer>
                <div className='mb-6'>
                    <Skeleton className='h-150 w-full bg-muted' />
                </div>
            </SidebarContainer>
        );
    }

    return (
        <SidebarContainer>

            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">

                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <Button aria-label="Back" onClick={() => router.back()} className='bg-secondary hover:bg-secondary/80 transition-colors duration-100 cursor-pointer text-secondary-foreground shrink-0' size="icon">
                        <ArrowLeft className="w-5 h-5" />
                    </Button>
                    <div>
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">{chatbot.name}</h1>
                            <Badge variant="outline" className="capitalize shrink-0">{chatbot.configuration?.status ?? 'active'}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">Playground · test with your saved settings</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">

                    <Button asChild className='bg-secondary hover:bg-secondary/80 text-secondary-foreground cursor-pointer' size="sm">
                        <Link href={`/chatbot/${id}`}>Edit</Link>
                    </Button>

                    <Button className='bg-indigo-600 hover:bg-indigo-700 transition-colors duration-100 cursor-pointer text-white' size="sm" onClick={clearMessages}>
                        <RotateCcw className="w-4 h-4 mr-2" />
                        Reset
                    </Button>

                </div>
            </div>

            {/* Main Content */}
            <div className="flex flex-col md:flex-row gap-5 w-full md:h-[600px]">

                {/* Chat Panel */}
                <Card className='w-full md:w-[60%] h-[70vh] min-h-[420px] md:h-full py-0 overflow-hidden'>
                    <ChatInterface messages={messages} chatbot={chatbot} isLoading={isMsgLoading} selectedIds={currentKnowledgeIds} onSendMessage={sendMessage} placeholder="Type a message to test your chatbot..." showSources={showDevMode} starters={starters} />
                </Card>

                {/* Developer Panel */}
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4 w-full md:w-[40%] md:overflow-y-auto md:pr-1">

                    {/* System Prompt */}
                    <Card>
                        <CardHeader className="cursor-pointer" onClick={() => setShowPrompt(!showPrompt)}>
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base">System Prompt</CardTitle>
                                {showPrompt ? (
                                    <ChevronUp className="w-5 h-5 text-muted-foreground" />
                                ) : (
                                    <ChevronDown className="w-5 h-5 text-muted-foreground" />
                                )}
                            </div>
                        </CardHeader>
                        {showPrompt && (
                            <CardContent>
                                <div className="bg-muted selection:bg-orange-600 selection:text-white rounded-lg p-3 text-sm text-muted-foreground font-mono max-h-[200px] overflow-y-auto">
                                    {chatbot.systemPrompt}
                                </div>
                            </CardContent>
                        )}
                    </Card>

                    {/* Knowledge Base */}
                    <Card>
                        <CardHeader className="cursor-pointer" onClick={() => setShowPrompt2(!showPrompt2)}>
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base">Sources</CardTitle>
                                {showPrompt2 ? (
                                    <ChevronUp className="w-5 h-5 text-muted-foreground" />
                                ) : (
                                    <ChevronDown className="w-5 h-5 text-muted-foreground" />
                                )}
                            </div>
                        </CardHeader>
                        {showPrompt2 && (
                            <CardContent className='max-h-[150px] hide-scrollbar overflow-y-scroll'>
                                {currentKnowledgeBase.length === 0 ?

                                    <div className='bg-muted p-3 rounded-sm text-muted-foreground'>
                                        <div className='flex flex-col items-center justify-center text-sm'>
                                            <TriangleAlert className='mb-2' />
                                            No sources found!
                                        </div>
                                    </div> :
                                    currentKnowledgeBase.map((x) => (
                                        <div key={x.id} className='flex gap-2 items-center bg-muted p-2 rounded-sm mb-1'>
                                            <File size={16} className='text-muted-foreground shrink-0' />
                                            <p className='text-xs text-foreground truncate flex-1'>{x.name}</p>
                                            {x.status && x.status !== 'ready' && (
                                                <span className={`text-[10px] ${x.status === 'failed' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>{x.status === 'failed' ? 'not indexed' : 'indexing'}</span>
                                            )}
                                        </div>
                                    ))
                                }
                            </CardContent>
                        )}
                    </Card>

                    {/* Configuration */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Configuration</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 bg-muted py-3 text-sm">
                            <div className="flex justify-between">
                                <span className="text-foreground">Tone</span>
                                <span className="text-orange-500 px-2  rounded-full capitalize">{chatbot.tone}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-foreground">Memory</span>
                                <span className={`px-2 rounded-full ${chatbot.enableMemory ? 'bg-green-500/20 text-green-600 dark:text-green-400' : 'bg-secondary text-foreground'}`}>{chatbot.enableMemory ? 'Enabled' : 'Disabled'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-foreground">Guardrails</span>
                                <span className="text-blue-500 px-2 rounded-full">{chatbot.guardrails.filter(g => g.enabled).length} active</span>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Last Message Stats */}
                    {tokens && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Last answer</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-foreground">Response time</span>
                                    <span className="bg-muted px-2 font-medium rounded-full text-foreground tabular-nums">
                                        {lastMeta?.latencyMs !== undefined ? `${(lastMeta.latencyMs / 1000).toFixed(1)}s` : "-"}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-foreground">Document passages used</span>
                                    <span className="bg-muted px-2 font-medium rounded-full text-foreground tabular-nums">
                                        {lastMeta?.sourcesUsed ?? "-"}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-foreground">Prompt Tokens</span>
                                    <span className="bg-muted px-2 font-medium rounded-full text-foreground">
                                        {tokens?.promptTokens || "-"}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-foreground">Completion Tokens</span>
                                    <span className="bg-muted px-2 font-medium rounded-full text-foreground">
                                        {tokens?.completionTokens || "-"}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-foreground">Total Tokens</span>
                                    <span className="bg-muted px-2 font-medium rounded-full text-foreground">
                                        {tokens?.totalTokens || "-"}
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                </motion.div>

            </div>
        </SidebarContainer>
    );
}