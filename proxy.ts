import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"

export async function proxy(req: NextRequest) {

    const { pathname } = req.nextUrl

    // allow landing page separately
    // Signed-in users don't need the sign-in page.
    if (pathname === "/auth") {
        const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
        if (token) return NextResponse.redirect(new URL("/dashboard", req.url));
        return NextResponse.next();
    }

    if (pathname === "/" || pathname.startsWith("/auth") || pathname.startsWith("/api") || pathname.startsWith("/verify") || pathname.startsWith("/reset") || pathname.startsWith("/invalid") || pathname.startsWith("/widget") || pathname.startsWith("/embed") || pathname.startsWith("/v1/embed")) {
        return NextResponse.next()
    }

    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

    // If no session → redirect to login
    if (!token) {
        const loginUrl = new URL("/auth", req.url)
        return NextResponse.redirect(loginUrl)
    }

    return NextResponse.next();

}

export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|widget|embed|v1/embed).*)",
    ],
};