import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/*
  Public widget config. Returns ONLY what the embedded widget needs to render —
  never the API key, system prompt, knowledge files or workspace data.
*/
export async function GET(_req: Request, { params }: { params: Promise<{ chatbotId: string }> }) {

    const { chatbotId } = await params;

    const chatbot = await prisma.chatbot.findUnique({
        where: { id: chatbotId },
        select: {
            id: true,
            name: true,
            saveTranscripts: true,
            configuration: {
                select: {
                    status: true,
                    backgroundColor: true,
                    gradient: true,
                    gradientFrom: true,
                    gradientTo: true,
                    textColor: true,
                    borderRadius: true,
                    fontFamily: true,
                    logoUrl: true,
                    position: true,
                    accentColor: true,
                    headerColor: true,
                    welcomeMessage: true,
                    suggestedQuestions: true,
                    launcher: {
                        select: { backgroundColor: true, borderRadius: true, padding: true, icon: true, logoUrl: true, size: true },
                    },
                },
            },
        },
    });

    if (!chatbot) {
        return NextResponse.json({ error: "Chatbot not found" }, { status: 404 });
    }

    return NextResponse.json(chatbot, { headers: { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60" } });

}
