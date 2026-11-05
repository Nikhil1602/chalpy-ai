import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { STORAGE_BUCKET } from "@/lib/indexing";

/* Current user's profile (never the password hash). */
export async function GET() {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    const user = await prisma.user.findUnique({
        where: { id: auth.userId },
        select: { name: true, email: true, image: true, emailVerified: true, password: true, createdAt: true, accounts: { select: { provider: true } } },
    });

    if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

    const { password, accounts, ...profile } = user;

    return NextResponse.json({
        ...profile,
        hasPassword: Boolean(password),
        providers: accounts.map(a => a.provider),
    });

}

/* Update display name. */
export async function PATCH(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    const { name } = await req.json().catch(() => ({}));
    const clean = typeof name === "string" ? name.trim().slice(0, 80) : "";

    if (!clean) {
        return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const user = await prisma.user.update({ where: { id: auth.userId }, data: { name: clean }, select: { name: true } });
    return NextResponse.json(user);

}

/* Permanently delete the account and everything in its workspaces (bots, files, vectors, usage). */
export async function DELETE(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    const { confirmEmail } = await req.json().catch(() => ({}));

    const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { email: true } });
    if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

    if (typeof confirmEmail !== "string" || confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
        return NextResponse.json({ error: "Type your email address to confirm" }, { status: 400 });
    }

    try {

        const workspaces = await prisma.workspace.findMany({ where: { ownerId: auth.userId }, select: { id: true } });
        const workspaceIds = workspaces.map(w => w.id);

        // Uploaded documents live in Supabase Storage; remove them first.
        const files = await prisma.knowledgeFile.findMany({ where: { workspaceId: { in: workspaceIds } }, select: { path: true } });
        for (let i = 0; i < files.length; i += 100) {
            const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(files.slice(i, i + 100).map(f => f.path));
            if (error) console.error("Storage cleanup failed during account deletion:", error.message);
        }

        const bots = await prisma.chatbot.findMany({ where: { workspaceId: { in: workspaceIds } }, select: { configurationId: true } });
        const configIds = bots.map(b => b.configurationId).filter((id): id is string => Boolean(id));

        await prisma.$transaction([
            prisma.chatbot.deleteMany({ where: { workspaceId: { in: workspaceIds } } }),          // cascades links + usage logs
            prisma.configuration.deleteMany({ where: { id: { in: configIds } } }),                // cascades launcher
            prisma.chunk.deleteMany({ where: { workspaceId: { in: workspaceIds } } }),
            prisma.knowledgeFile.deleteMany({ where: { workspaceId: { in: workspaceIds } } }),
            prisma.guardrail.deleteMany({ where: { workspaceId: { in: workspaceIds } } }),
            prisma.user.delete({ where: { id: auth.userId } }),                                    // cascades accounts + workspaces
        ]);

        return NextResponse.json({ success: true });

    } catch (error) {

        console.error("Account deletion failed:", error);
        return NextResponse.json({ error: "Could not delete the account. Please try again." }, { status: 500 });

    }

}
