import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {

    const { token } = await context.params;

    const user = await prisma.user.findFirst({
        where: { resetToken: token, resetTokenExpiry: { gt: new Date() } },
        select: { id: true },
    });

    if (!user) redirect("/invalid?reason=reset");

    redirect(`/reset/${token}/form`);

}
