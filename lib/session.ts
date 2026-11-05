import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "./auth";
import { prisma } from "./prisma";

/*
  Every dashboard API route must go through requireWorkspace().
  The workspace is always derived from the signed-in user — never from client input.
*/

// Data created before real workspaces existed lives under this id.
const LEGACY_WORKSPACE_ID = "workspace-1";

export async function getOrCreateWorkspace(userId: string, email?: string | null, name?: string | null) {

    const existing = await prisma.workspace.findFirst({
        where: { ownerId: userId },
        orderBy: { createdAt: "asc" },
    });

    if (existing) return existing;

    // First visit: the dashboard fires several API calls at once. A per-user advisory lock makes
    // them queue, so only the first creates the workspace and the rest find it (no duplicates).
    return prisma.$transaction(async (tx) => {

        // $executeRaw: the lock function returns `void`, which $queryRaw can't deserialize.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`workspace:${userId}`}))`;

        const created = await tx.workspace.findFirst({ where: { ownerId: userId }, orderBy: { createdAt: "asc" } });
        if (created) return created;

        // The session can outlive the account (e.g. deleted on another device): don't create orphans.
        const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
        if (!user) return null;

        const workspaceName = name ? `${name.split(" ")[0]}'s Workspace` : "My Workspace";

        // Hand the pre-launch shared data to the configured owner (once).
        const legacyOwner = process.env.LEGACY_WORKSPACE_OWNER_EMAIL?.trim().toLowerCase();

        if (legacyOwner && email && email.toLowerCase() === legacyOwner) {
            const legacyTaken = await tx.workspace.findUnique({ where: { id: LEGACY_WORKSPACE_ID } });
            if (!legacyTaken) {
                return tx.workspace.create({ data: { id: LEGACY_WORKSPACE_ID, name: workspaceName, ownerId: userId } });
            }
        }

        return tx.workspace.create({ data: { name: workspaceName, ownerId: userId } });

    }, { timeout: 20_000, maxWait: 15_000 });

}

type WorkspaceResult =
    | { ok: true; userId: string; workspaceId: string; workspace: { id: string; name: string } }
    | { ok: false; response: NextResponse };

export async function requireWorkspace(): Promise<WorkspaceResult> {

    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;

    if (!userId) {
        return { ok: false, response: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }) };
    }

    const workspace = await getOrCreateWorkspace(userId, session.user?.email, session.user?.name);

    if (!workspace) {
        return { ok: false, response: NextResponse.json({ error: "SESSION_EXPIRED" }, { status: 401 }) };
    }

    return { ok: true, userId, workspaceId: workspace.id, workspace: { id: workspace.id, name: workspace.name } };

}
