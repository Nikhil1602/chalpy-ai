"use client";

import { ChatWidget } from "@/components/chatbot/ChatWidget";
import { isValidColor } from "@/lib/constants";
import { useParams, useSearchParams } from "next/navigation";

export default function EmbedPage() {

    const { chatbotId } = useParams<{ chatbotId: string }>();
    const searchParams = useSearchParams();

    const bg = searchParams.get("bg");
    const safeBg = isValidColor(bg) ? bg : "transparent";

    return (
        <div id={`embed-widget-container-${chatbotId}`} style={{ height: "100vh", width: "100%", background: safeBg }}>
            <ChatWidget chatbotId={chatbotId} />
        </div>
    );
}
