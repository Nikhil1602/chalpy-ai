import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";
import { indexFile } from "@/lib/indexing";

export const runtime = "nodejs";
export const maxDuration = 60;

/* Re-run indexing for a file in the caller's workspace (used by "Retry"). */
export async function POST(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    const { fileId } = await req.json().catch(() => ({}));

    if (!fileId) {
        return NextResponse.json({ error: "fileId is required" }, { status: 400 });
    }

    const file = await prisma.knowledgeFile.findFirst({
        where: { id: fileId, workspaceId: auth.workspaceId },
        select: { id: true },
    });

    if (!file) {
        return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const result = await indexFile(file.id);

    if (!result.ok) {
        return NextResponse.json({ success: false, error: result.error }, { status: 422 });
    }

    return NextResponse.json({ success: true, chunks: result.chunks });

}
