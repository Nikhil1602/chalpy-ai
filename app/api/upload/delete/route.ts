import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";
import { STORAGE_BUCKET } from "@/lib/indexing";

export async function POST(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const { fileIds } = await req.json();
        const ids: string[] = Array.isArray(fileIds) ? fileIds.filter((x) => typeof x === "string") : [];

        if (!ids.length) {
            return NextResponse.json({ success: false, error: "MISSING_FILE_IDS" }, { status: 400 });
        }

        // Only files that belong to the caller's workspace.
        const files = await prisma.knowledgeFile.findMany({
            where: { id: { in: ids }, workspaceId: auth.workspaceId },
            select: { id: true, path: true },
        });

        if (!files.length) {
            return NextResponse.json({ success: false, error: "FILES_NOT_FOUND" }, { status: 404 });
        }

        const ownedIds = files.map(f => f.id);
        const paths = files.map(f => f.path);

        const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(paths);

        if (error) {
            console.error("Storage delete failed:", error.message);
            return NextResponse.json({ success: false, error: "STORAGE_DELETE_FAILED" }, { status: 500 });
        }

        // Chunks and chatbot links cascade from KnowledgeFile.
        await prisma.$transaction([
            prisma.chunk.deleteMany({ where: { fileId: { in: ownedIds } } }),
            prisma.knowledgeFile.deleteMany({ where: { id: { in: ownedIds } } }),
        ]);

        return NextResponse.json({ success: true, deleted: ownedIds, message: "File(s) deleted successfully" });

    } catch (error) {

        console.error("Delete error:", error);
        return NextResponse.json({ success: false, error: "DELETE_FAILED" }, { status: 500 });

    }

}
