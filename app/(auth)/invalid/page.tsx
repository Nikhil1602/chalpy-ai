import Image from "next/image";
import Link from "next/link";

export const metadata = { title: "Link expired — Chalpy AI" };

export default async function InvalidLinkPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {

    const { reason } = await searchParams;

    const copy = reason === "reset"
        ? { title: "Reset link expired", body: "This password reset link is invalid or has expired. Request a new one from the sign-in page." }
        : reason === "verify"
            ? { title: "Verification link expired", body: "This verification link is invalid or has expired. Sign in to request a new verification email." }
            : { title: "Link not valid", body: "This link is invalid or has expired." };

    return (
        <main className="min-h-screen flex items-center justify-center px-4 bg-black">
            <div className="w-full max-w-md rounded-2xl border border-gray-700 p-8 text-center">
                <Image src="/logo.png" alt="Chalpy AI" width={50} height={50} className="mx-auto mb-4" />
                <h1 className="text-2xl font-bold text-gray-100">{copy.title}</h1>
                <p className="text-gray-400 text-sm mt-2">{copy.body}</p>
                <Link href="/auth" className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-orange-500 py-3 font-semibold text-white hover:bg-orange-600 transition">
                    Go to sign in
                </Link>
            </div>
        </main>
    );

}
