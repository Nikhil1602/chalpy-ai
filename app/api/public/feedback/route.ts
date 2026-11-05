import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

/*
  Visitor 👍 / 👎 on an answer from the widget or playground.
  The message id is an unguessable id returned with that answer; only recent answers can be rated.
*/
export async function POST(req: Request) {

    const limit = rateLimit(`feedback:${getClientIp(req)}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter);

    const { messageId, value } = await req.json().catch(() => ({}));

    if (typeof messageId !== "string" || !/^[a-z0-9]{20,40}$/i.test(messageId) || ![1, -1, 0].includes(value)) {
        return NextResponse.json({ error: "Invalid feedback" }, { status: 400 });
    }

    const result = await prisma.messageLog.updateMany({
        where: { id: messageId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
        data: { feedback: value === 0 ? null : value },
    });

    if (result.count === 0) {
        return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });

}
