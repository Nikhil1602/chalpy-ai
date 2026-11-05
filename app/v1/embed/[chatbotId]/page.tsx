import { ChatWidget } from "@/components/chatbot/ChatWidget";

export const metadata = {
    title: "Chat",
    robots: { index: false, follow: false },
};

/*
  Rendered inside the iframe injected by /widget.min.js (or opened directly as a share link).
  The page itself must be fully transparent so only the launcher / panel is visible.
*/
export default async function EmbedPage({ params }: { params: Promise<{ chatbotId: string }> }) {

    const { chatbotId } = await params;

    return (
        <>
            <style>{`
                html, body { background: transparent !important; color-scheme: normal !important; overflow: hidden; }
                nextjs-portal { display: none; }
            `}</style>
            <ChatWidget chatbotId={chatbotId} />
        </>
    );
}
