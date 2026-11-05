"use client"

import { ChatbotCard } from '@/components/chatbot/ChatbotCard';
import { PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkspace } from '@/store/WorkspaceContext';
import { useStats } from '@/hooks';
import { Bot, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import SidebarContainer from '@/components/layout/SidebarContainer';
import Link from 'next/link';

const Chatbot = () => {

    const { chatbots, deleteChatbot, isChatbotsLoading, getAllChatbots } = useWorkspace();
    const router = useRouter();
    const { data: stats } = useStats();

    useEffect(() => {

        getAllChatbots();

    }, [getAllChatbots]);

    return (
        <SidebarContainer>

            <PageHeader title="Chatbots" description="Manage and configure your AI chatbots">
                <Button onClick={() => router.push("/chatbot/new")} className="bg-orange-500 text-white cursor-pointer hover:bg-orange-600">
                    <Plus className="w-4 h-4 mr-2" />
                    New Chatbot
                </Button>
            </PageHeader>

            {isChatbotsLoading && chatbots.length === 0
                ?
                <div className='grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 sm:gap-6 my-3'>
                    <Skeleton className='h-64 w-full bg-muted' />
                    <Skeleton className='h-64 w-full bg-muted' />
                    <Skeleton className='h-64 w-full bg-muted' />
                </div>
                :
                <div>

                    {chatbots.length === 0 ? (
                        <EmptyState icon={Bot} title="No chatbots yet" description="Create your first chatbot to start engaging with your users through intelligent conversations."
                            action={
                                <Link href="/chatbot/new">
                                    <Button className="bg-orange-500 text-white cursor-pointer hover:bg-orange-600">
                                        <Plus className="w-4 h-4 mr-2" />
                                        Create Chatbot
                                    </Button>
                                </Link>
                            }
                        />
                    ) : (
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 sm:gap-6">
                            {chatbots.map((chatbot, index) => (
                                <div key={chatbot.id}>
                                    <ChatbotCard deleteChatbot={deleteChatbot} chatbot={chatbot} index={index} messages7d={stats?.usage.perBot[chatbot.id] ?? (stats ? 0 : undefined)} />
                                </div>
                            ))}
                        </div>
                    )}

                </div>
            }


        </SidebarContainer>
    );

}

export default Chatbot