import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { NextResponse } from "next/server";
import { findUserByEmail, normalizeEmail } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/mail";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

const GENERIC = { ok: true, message: "If an account with that email exists and is not verified, a new verification email has been sent." };

export async function POST(req: Request) {

    const limit = rateLimit(`resend:${getClientIp(req)}`, 5, 10 * 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter);

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);

    if (!email) {
        return NextResponse.json({ ok: false, error: "MISSING_EMAIL" }, { status: 400 });
    }

    if (!rateLimit(`resend-email:${email}`, 1, 2 * 60_000).ok) {
        return NextResponse.json(GENERIC);
    }

    const user = await findUserByEmail(email);

    if (!user || user.emailVerified) {
        return NextResponse.json(GENERIC);
    }

    const token = crypto.randomBytes(32).toString("hex");

    await prisma.user.update({
        where: { id: user.id },
        data: { verificationToken: token, verificationTokenExpiry: new Date(Date.now() + 1000 * 60 * 60) },
    });

    await sendVerificationEmail(user.email, user.name, token);

    return NextResponse.json(GENERIC);

}
