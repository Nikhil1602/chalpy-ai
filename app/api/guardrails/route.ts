import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";

/* CREATE GUARDRAIL */
export async function POST(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const { name, description } = await req.json();

        if (!name?.trim()) {
            return NextResponse.json({ error: "Guardrail name is required" }, { status: 400 });
        }

        const guardrail = await prisma.guardrail.create({
            data: {
                name: String(name).trim().slice(0, 120),
                description: typeof description === "string" ? description.trim().slice(0, 1000) : null,
                workspaceId: auth.workspaceId,
            },
        });

        return NextResponse.json(guardrail);

    } catch (error) {

        console.error("Create guardrail error:", error);
        return NextResponse.json({ error: "Failed to create guardrail" }, { status: 500 });

    }

}

/* LIST GUARDRAILS */
export async function GET() {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const guardrails = await prisma.guardrail.findMany({
            where: { workspaceId: auth.workspaceId },
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json(guardrails);

    } catch (error) {

        console.error("Fetch guardrails error:", error);
        return NextResponse.json({ error: "Failed to fetch guardrails" }, { status: 500 });

    }

}
