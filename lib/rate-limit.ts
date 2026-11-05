/*
  Lightweight fixed-window rate limiter.
  NOTE: state is per server instance. On serverless (Vercel) each warm instance has its own
  counters, so this stops casual abuse but not a distributed attack. For stronger limits,
  swap the Map for Upstash Redis / Vercel KV behind the same function signature.
*/

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {

    const now = Date.now();

    // Occasionally drop expired buckets so the map can't grow forever.
    if (now - lastSweep > 60_000) {
        for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
        lastSweep = now;
    }

    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return { ok: true, retryAfter: 0 };
    }

    bucket.count += 1;

    if (bucket.count > limit) {
        return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
    }

    return { ok: true, retryAfter: 0 };

}

export function getClientIp(req: Request): string {
    const forwarded = req.headers.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0].trim();
    return req.headers.get("x-real-ip") ?? "unknown";
}

export function tooManyRequests(retryAfter: number) {
    return new Response(JSON.stringify({ error: "RATE_LIMITED", message: "Too many requests. Please try again shortly." }), {
        status: 429,
        headers: { "Content-Type": "application/json", "Retry-After": String(retryAfter) },
    });
}
