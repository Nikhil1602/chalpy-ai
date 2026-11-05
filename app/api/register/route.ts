import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { NextResponse } from "next/server";
import { findUserByEmail, normalizeEmail } from "@/lib/auth";
import { EMAIL_REGEX, MIN_PASSWORD_LENGTH, sendVerificationEmail } from "@/lib/mail";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

const VERIFY_TTL_MS = 1000 * 60 * 60; // 1 hour

export async function POST(req: Request) {

    const limit = rateLimit(`register:${getClientIp(req)}`, 5, 10 * 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter);

    const body = await req.json().catch(() => ({}));
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";

    if (!name || !email || !password) {
        return NextResponse.json({ ok: false, error: "MISSING_FIELDS" }, { status: 400 });
    }

    if (!EMAIL_REGEX.test(email)) {
        return NextResponse.json({ ok: false, error: "INVALID_EMAIL" }, { status: 400 });
    }

    if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
        return NextResponse.json({ ok: false, error: "WEAK_PASSWORD" }, { status: 400 });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiry = new Date(Date.now() + VERIFY_TTL_MS);

    const existing = await findUserByEmail(email);

    if (existing) {

        // Unverified account (first email never arrived / expired): send a fresh link instead of a dead end.
        if (!existing.emailVerified && existing.password) {
            await prisma.user.update({
                where: { id: existing.id },
                data: { verificationToken: token, verificationTokenExpiry: expiry },
            });
            await sendVerificationEmail(existing.email, existing.name, token);
            return NextResponse.json({ ok: true, message: "We've sent a new verification link to your email." });
        }

        return NextResponse.json({ ok: false, error: "USER_EXISTS" }, { status: 400 });

    }

    await prisma.user.create({
        data: {
            name,
            email,
            password: await bcrypt.hash(password, 10),
            verificationToken: token,
            verificationTokenExpiry: expiry,
        },
    });

    const sent = await sendVerificationEmail(email, name, token);

    if (!sent) {
        // Account exists; signing up again (or "resend verification") will send a new link.
        return NextResponse.json({ ok: false, error: "EMAIL_SEND_FAILED" }, { status: 502 });
    }

    return NextResponse.json({ ok: true, message: "Account created. Please check your email to verify your account." });

}
