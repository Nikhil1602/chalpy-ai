import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";

/* LIST FILES IN THE CURRENT WORKSPACE */
export async function GET() {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const files = await prisma.knowledgeFile.findMany({
            where: { workspaceId: auth.workspaceId },
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json({ success: true, files });

    } catch (error) {

        console.error("Get knowledge base error:", error);
        return NextResponse.json({ success: false, error: "Failed to load files" }, { status: 500 });

    }

}

/* GET SPECIFIC FILES BY ID (scoped to the workspace) */
export async function POST(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const { knowledgeIds } = await req.json();

        if (!Array.isArray(knowledgeIds) || knowledgeIds.length === 0) {
            return NextResponse.json({ success: true, files: [] });
        }

        const files = await prisma.knowledgeFile.findMany({
            where: { id: { in: knowledgeIds }, workspaceId: auth.workspaceId },
            select: { id: true, name: true, path: true, status: true, createdAt: true },
        });

        return NextResponse.json({ success: true, files });

    } catch (error) {

        console.error("Get knowledge base by ids error:", error);
        return NextResponse.json({ success: false, error: "Failed to load files" }, { status: 500 });

    }

}
