import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { MIN_PASSWORD_LENGTH } from "@/lib/mail";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(req: Request) {

    const limit = rateLimit(`reset:${getClientIp(req)}`, 10, 10 * 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter);

    const { token, password } = await req.json().catch(() => ({}));

    if (typeof token !== "string" || !token) {
        return NextResponse.json({ ok: false, error: "INVALID_TOKEN" }, { status: 400 });
    }

    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
        return NextResponse.json({ ok: false, error: "WEAK_PASSWORD" }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
        where: { resetToken: token, resetTokenExpiry: { gt: new Date() } },
    });

    if (!user) {
        return NextResponse.json({ ok: false, error: "INVALID_TOKEN" }, { status: 400 });
    }

    await prisma.user.update({
        where: { id: user.id },
        data: {
            password: await bcrypt.hash(password, 10),
            resetToken: null,
            resetTokenExpiry: null,
            // Using an emailed link proves ownership of the address.
            emailVerified: user.emailVerified ?? new Date(),
        },
    });

    return NextResponse.json({ ok: true });

}
