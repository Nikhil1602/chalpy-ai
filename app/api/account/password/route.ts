import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/lib/session";
import { MIN_PASSWORD_LENGTH } from "@/lib/mail";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

/*
  Change password (requires the current one), or set a first password for accounts
  that signed up with Google/GitHub.
*/
export async function POST(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;

    const limit = rateLimit(`change-password:${auth.userId}`, 5, 10 * 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter);

    const { currentPassword, newPassword } = await req.json().catch(() => ({}));

    if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > 128) {
        return NextResponse.json({ error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters` }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { password: true } });
    if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

    if (user.password) {
        const ok = typeof currentPassword === "string" && await bcrypt.compare(currentPassword, user.password);
        if (!ok) return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
        if (await bcrypt.compare(newPassword, user.password)) {
            return NextResponse.json({ error: "New password must be different from the current one" }, { status: 400 });
        }
    }

    await prisma.user.update({
        where: { id: auth.userId },
        data: { password: await bcrypt.hash(newPassword, 10), resetToken: null, resetTokenExpiry: null },
    });

    return NextResponse.json({ success: true, message: user.password ? "Password changed" : "Password set. You can now also sign in with email and password." });

}
