import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";

/* The signed-in user's workspace (created on first call). */
export async function GET() {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    return NextResponse.json(auth.workspace);

}
