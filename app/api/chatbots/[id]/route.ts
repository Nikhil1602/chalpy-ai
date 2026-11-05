import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";
import { encryptSecret } from "@/lib/crypto";
import { chatbotInclude, pickConfiguration, pickLauncher, toClientChatbot, TONES } from "@/lib/chatbots";
import { SUPPORTED_PROVIDERS } from "@/lib/ai-router";

type Ctx = { params: Promise<{ id: string }> };

/* GET CHATBOT BY ID */
export async function GET(_req: Request, { params }: Ctx) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;
    const { workspaceId } = auth;

    try {

        const { id } = await params;

        const chatbot = await prisma.chatbot.findFirst({ where: { id, workspaceId }, include: chatbotInclude });

        if (!chatbot) {
            return NextResponse.json({ error: "Chatbot not found" }, { status: 404 });
        }

        const [allKnowledge, allGuardrails] = await Promise.all([
            prisma.knowledgeFile.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" } }),
            prisma.guardrail.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" } }),
        ]);

        const enabledGuardrails = new Set(chatbot.guardrailLinks.map(g => g.guardrailId));
        const enabledKnowledge = new Set(chatbot.knowledgeLinks.map(k => k.fileId));

        return NextResponse.json(toClientChatbot({
            ...chatbot,
            guardrails: allGuardrails.map(g => ({ ...g, enabled: enabledGuardrails.has(g.id) })),
            knowledge: allKnowledge.map(k => ({ ...k, enabled: enabledKnowledge.has(k.id) })),
        }));

    } catch (error) {

        console.error("Fetch chatbot error:", error);
        return NextResponse.json({ error: "Failed to fetch chatbot" }, { status: 500 });

    }

}

/* UPDATE CHATBOT */
export async function PUT(req: Request, { params }: Ctx) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;
    const { workspaceId } = auth;

    try {

        const { id } = await params;
        const body = await req.json();
        const { name, description, role, systemPrompt, tone, enableMemory, saveTranscripts, knowledgeIds = [], guardrailIds = [], configuration } = body;

        // Accept both the flat shape the UI sends and the legacy nested `aiModel` shape.
        const provider = body.provider ?? body.aiModel?.provider;
        const model = body.model ?? body.aiModel?.model;
        const apiKey: string | undefined = (body.apiKey ?? body.aiModel?.apiKey)?.trim() || undefined;

        const existing = await prisma.chatbot.findFirst({
            where: { id, workspaceId },
            select: { id: true, provider: true, apiKey: true, configurationId: true },
        });

        if (!existing) {
            return NextResponse.json({ error: "Chatbot not found" }, { status: 404 });
        }

        if (name !== undefined && !String(name).trim()) {
            return NextResponse.json({ error: "Name is required" }, { status: 400 });
        }

        if (provider !== undefined && !SUPPORTED_PROVIDERS.includes(provider)) {
            return NextResponse.json({ error: "Unsupported AI provider" }, { status: 400 });
        }

        // Switching provider without a new key would send the old provider's key to the new one.
        if (provider && provider !== existing.provider && !apiKey) {
            return NextResponse.json({ error: "Please enter an API key for the new provider" }, { status: 400 });
        }

        const [validFiles, validGuardrails] = await Promise.all([
            prisma.knowledgeFile.findMany({ where: { id: { in: knowledgeIds }, workspaceId }, select: { id: true } }),
            prisma.guardrail.findMany({ where: { id: { in: guardrailIds }, workspaceId }, select: { id: true } }),
        ]);

        const configData = pickConfiguration(configuration);
        const launcher = pickLauncher(configuration?.launcher);

        // Legacy bots without a configuration get one first.
        let configurationId = existing.configurationId;

        if (!configurationId) {
            const created = await prisma.configuration.create({
                data: { ...configData, launcher: launcher ? { create: launcher } : undefined },
            });
            configurationId = created.id;
        }

        // Batched (non-interactive) transaction: one round trip, so it can't hit the
        // interactive-transaction timeout on a high-latency database connection.
        const [, chatbot] = await prisma.$transaction([
            prisma.configuration.update({
                where: { id: configurationId },
                data: {
                    ...configData,
                    launcher: launcher ? { upsert: { create: launcher, update: launcher } } : undefined,
                },
            }),
            prisma.chatbot.update({
                where: { id },
                data: {
                    name: name !== undefined ? String(name).trim().slice(0, 100) : undefined,
                    description,
                    role,
                    systemPrompt,
                    tone: TONES.includes(tone) ? tone : undefined,
                    enableMemory: typeof enableMemory === "boolean" ? enableMemory : undefined,
                    saveTranscripts: typeof saveTranscripts === "boolean" ? saveTranscripts : undefined,
                    provider,
                    model,
                    apiKey: apiKey ? encryptSecret(apiKey) : undefined, // blank = keep saved key
                    configurationId,

                    knowledgeLinks: {
                        deleteMany: {},
                        create: validFiles.map(f => ({ fileId: f.id })),
                    },

                    guardrailLinks: {
                        deleteMany: {},
                        create: validGuardrails.map(g => ({ guardrailId: g.id })),
                    },
                },
                include: chatbotInclude,
            }),
        ]);

        return NextResponse.json(toClientChatbot(chatbot));

    } catch (error) {

        console.error("Update chatbot error:", error);
        return NextResponse.json({ error: "Failed to update chatbot" }, { status: 500 });

    }

}

/* DELETE CHATBOT */
export async function DELETE(_req: Request, { params }: Ctx) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;
    const { workspaceId } = auth;

    try {

        const { id } = await params;

        const chatbot = await prisma.chatbot.findFirst({
            where: { id, workspaceId },
            select: { id: true, configurationId: true },
        });

        if (!chatbot) {
            return NextResponse.json({ error: "Chatbot not found" }, { status: 404 });
        }

        // Launcher cascades from Configuration.
        await prisma.$transaction([
            prisma.chatbot.delete({ where: { id } }),
            ...(chatbot.configurationId ? [prisma.configuration.deleteMany({ where: { id: chatbot.configurationId } })] : []),
        ]);

        return NextResponse.json({ success: true, id: chatbot.id });

    } catch (error) {

        console.error("Delete chatbot error:", error);
        return NextResponse.json({ error: "Failed to delete chatbot" }, { status: 500 });

    }

}
