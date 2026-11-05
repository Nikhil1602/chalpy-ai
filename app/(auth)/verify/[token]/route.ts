import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {

    const { token } = await context.params;

    const user = await prisma.user.findFirst({
        where: { verificationToken: token, verificationTokenExpiry: { gt: new Date() } },
        select: { id: true },
    });

    if (!user) redirect("/invalid?reason=verify");

    await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: new Date(), verificationToken: null, verificationTokenExpiry: null },
    });

    redirect("/auth?verified=true");

}
