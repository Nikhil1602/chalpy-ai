import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

/* GET GUARDRAIL BY ID */
export async function GET(_req: Request, { params }: Ctx) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const { id } = await params;
        const guardrail = await prisma.guardrail.findFirst({ where: { id, workspaceId: auth.workspaceId } });

        if (!guardrail) {
            return NextResponse.json({ error: "Guardrail not found" }, { status: 404 });
        }

        return NextResponse.json(guardrail);

    } catch (error) {

        console.error("Fetch guardrail error:", error);
        return NextResponse.json({ error: "Failed to fetch guardrail" }, { status: 500 });

    }

}

/* UPDATE GUARDRAIL */
export async function PUT(req: Request, { params }: Ctx) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const { id } = await params;
        const { name, description } = await req.json();

        if (name !== undefined && !String(name).trim()) {
            return NextResponse.json({ error: "Guardrail name is required" }, { status: 400 });
        }

        const result = await prisma.guardrail.updateMany({
            where: { id, workspaceId: auth.workspaceId },
            data: {
                name: name !== undefined ? String(name).trim().slice(0, 120) : undefined,
                description: typeof description === "string" ? description.trim().slice(0, 1000) : undefined,
            },
        });

        if (result.count === 0) {
            return NextResponse.json({ error: "Guardrail not found" }, { status: 404 });
        }

        const updated = await prisma.guardrail.findUnique({ where: { id } });
        return NextResponse.json(updated);

    } catch (error) {

        console.error("Update guardrail error:", error);
        return NextResponse.json({ error: "Failed to update guardrail" }, { status: 500 });

    }

}

/* DELETE GUARDRAIL */
export async function DELETE(_req: Request, { params }: Ctx) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    try {

        const { id } = await params;
        const result = await prisma.guardrail.deleteMany({ where: { id, workspaceId: auth.workspaceId } });

        if (result.count === 0) {
            return NextResponse.json({ error: "Guardrail not found" }, { status: 404 });
        }

        return NextResponse.json({ success: true, id });

    } catch (error) {

        console.error("Delete guardrail error:", error);
        return NextResponse.json({ error: "Failed to delete guardrail" }, { status: 500 });

    }

}
