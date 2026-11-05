import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { findUserByEmail, normalizeEmail } from "@/lib/auth";
import { appUrl, sendLinkEmail } from "@/lib/mail";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

const GENERIC = { ok: true, message: "If an account with that email exists, a password reset link has been sent." };

export async function POST(req: Request) {

    const limit = rateLimit(`forgot:${getClientIp(req)}`, 5, 10 * 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter);

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);

    if (!email) {
        return NextResponse.json({ ok: false, error: "MISSING_EMAIL" }, { status: 400 });
    }

    // At most one email per address every 2 minutes; the response is identical either way.
    if (!rateLimit(`forgot-email:${email}`, 1, 2 * 60_000).ok) {
        return NextResponse.json(GENERIC);
    }

    const user = await findUserByEmail(email);
    if (!user) return NextResponse.json(GENERIC);

    const token = crypto.randomBytes(32).toString("hex");

    await prisma.user.update({
        where: { id: user.id },
        data: { resetToken: token, resetTokenExpiry: new Date(Date.now() + 1000 * 60 * 30) },
    });

    await sendLinkEmail({
        to: user.email,
        name: user.name,
        subject: "Reset your password",
        title: "Reset Your Password",
        description: "Click the button below to reset your password. If you did not request a password reset, you can safely ignore this email.",
        link: `${appUrl()}/reset/${token}`,
        linkText: "Reset my password",
        expiry: "30 minutes",
    });

    return NextResponse.json(GENERIC);

}
