import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";
import { encryptSecret } from "@/lib/crypto";
import { chatbotInclude, pickConfiguration, pickLauncher, toClientChatbot, TONES } from "@/lib/chatbots";
import { SUPPORTED_PROVIDERS } from "@/lib/ai-router";

/* CREATE CHATBOT */
export async function POST(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;
    const { workspaceId } = auth;

    try {

        const body = await req.json();
        const { name, description, role, systemPrompt, tone, enableMemory, saveTranscripts, provider, model, apiKey, knowledgeIds = [], guardrailIds = [], configuration } = body;

        if (!name?.trim()) {
            return NextResponse.json({ error: "Name is required" }, { status: 400 });
        }

        if (!SUPPORTED_PROVIDERS.includes(provider) || !model) {
            return NextResponse.json({ error: "Please select a supported AI provider and model" }, { status: 400 });
        }

        if (!apiKey?.trim()) {
            return NextResponse.json({ error: "API key is required" }, { status: 400 });
        }

        const [validFiles, validGuardrails] = await Promise.all([
            prisma.knowledgeFile.findMany({ where: { id: { in: knowledgeIds }, workspaceId }, select: { id: true } }),
            prisma.guardrail.findMany({ where: { id: { in: guardrailIds }, workspaceId }, select: { id: true } }),
        ]);

        const launcher = pickLauncher(configuration?.launcher);

        const chatbot = await prisma.chatbot.create({
            data: {
                name: String(name).trim().slice(0, 100),
                description: description ?? "",
                role: role || "Assistant",
                systemPrompt,
                tone: TONES.includes(tone) ? tone : "professional",
                enableMemory: Boolean(enableMemory),
                saveTranscripts: saveTranscripts !== false,
                workspaceId,
                provider,
                model,
                apiKey: encryptSecret(apiKey.trim()),

                configuration: {
                    create: {
                        ...pickConfiguration(configuration),
                        launcher: launcher ? { create: launcher } : undefined,
                    },
                },

                knowledgeLinks: { create: validFiles.map(f => ({ fileId: f.id })) },
                guardrailLinks: { create: validGuardrails.map(g => ({ guardrailId: g.id })) },
            },
            include: chatbotInclude,
        });

        return NextResponse.json(toClientChatbot(chatbot));

    } catch (error) {

        console.error("Create chatbot error:", error);
        return NextResponse.json({ error: "Failed to create chatbot" }, { status: 500 });

    }

}

/* LIST CHATBOTS IN THE CURRENT WORKSPACE */
export async function GET() {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;
    const { workspaceId } = auth;

    try {

        const [chatbots, allKnowledge, allGuardrails] = await Promise.all([
            prisma.chatbot.findMany({ where: { workspaceId }, include: chatbotInclude, orderBy: { createdAt: "desc" } }),
            prisma.knowledgeFile.findMany({ where: { workspaceId } }),
            prisma.guardrail.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" } }),
        ]);

        const result = chatbots.map(({ guardrailLinks, knowledgeLinks, ...rest }) => {

            const enabledGuardrails = new Set(guardrailLinks.map(g => g.guardrailId));
            const enabledKnowledge = new Set(knowledgeLinks.map(k => k.fileId));

            return toClientChatbot({
                ...rest,
                guardrails: allGuardrails.map(g => ({ ...g, enabled: enabledGuardrails.has(g.id) })),
                knowledge: allKnowledge.map(k => ({ ...k, enabled: enabledKnowledge.has(k.id) })),
            });

        });

        return NextResponse.json(result);

    } catch (error) {

        console.error("Fetch chatbots error:", error);
        return NextResponse.json({ error: "Failed to fetch chatbots" }, { status: 500 });

    }

}
