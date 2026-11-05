import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";

/* The signed-in user's workspace (created on first call). */
export async function GET() {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    return NextResponse.json(auth.workspace);

}

/* Rename the workspace. */
export async function PATCH(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    const { name } = await req.json().catch(() => ({}));
    const clean = typeof name === "string" ? name.trim().slice(0, 60) : "";

    if (!clean) {
        return NextResponse.json({ error: "Workspace name is required" }, { status: 400 });
    }

    const workspace = await prisma.workspace.update({
        where: { id: auth.workspaceId },
        data: { name: clean },
        select: { id: true, name: true },
    });

    return NextResponse.json(workspace);

}
