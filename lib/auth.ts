import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import GitHubProvider from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";
import { rateLimit } from "./rate-limit";

export function normalizeEmail(email: unknown): string {
    return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/* Case-insensitive lookup so accounts created before normalisation still match. */
export function findUserByEmail(email: string) {
    return prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
}

export const authOptions: NextAuthOptions = {

    adapter: PrismaAdapter(prisma),

    providers: [

        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),

        GitHubProvider({
            clientId: process.env.GITHUB_CLIENT_ID!,
            clientSecret: process.env.GITHUB_CLIENT_SECRET!,
        }),

        Credentials({
            name: "credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },

            async authorize(credentials) {

                const email = normalizeEmail(credentials?.email);
                const password = credentials?.password;

                if (!email || !password) {
                    throw new Error("MISSING_CREDENTIALS");
                }

                if (!rateLimit(`login:${email}`, 10, 10 * 60_000).ok) {
                    throw new Error("RATE_LIMITED");
                }

                const user = await findUserByEmail(email);

                // Same error for unknown email and wrong password (no account enumeration).
                if (!user || !user.password) {
                    throw new Error("INVALID_CREDENTIALS");
                }

                const isValid = await bcrypt.compare(password, user.password);

                if (!isValid) {
                    throw new Error("INVALID_CREDENTIALS");
                }

                // Only reveal verification state once the password is proven.
                if (!user.emailVerified) {
                    throw new Error("EMAIL_NOT_VERIFIED");
                }

                return {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    image: user.image,
                };
            },

        }),

    ],

    callbacks: {
        async jwt({ token, user, trigger, session }) {
            if (user?.id) token.uid = user.id;
            // Settings page calls useSession().update({ name }) after renaming.
            if (trigger === "update" && typeof session?.name === "string") token.name = session.name.slice(0, 80);
            return token;
        },
        async session({ session, token }) {
            if (session.user) session.user.id = (token.uid ?? token.sub) as string;
            return session;
        },
    },

    pages: {
        signIn: "/auth",
        error: "/auth",
    },

    session: { strategy: "jwt" },
    secret: process.env.NEXTAUTH_SECRET,

};
