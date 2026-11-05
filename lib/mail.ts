import { Resend } from 'resend';
import { htmlTemplate } from './constants';

export const resend = new Resend(process.env.RESEND_API_KEY!);

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

export function appUrl() {
    return (process.env.NEXTAUTH_URL ?? "").replace(/\/+$/, "");
}

export async function sendLinkEmail({ to, subject, title, description, link, linkText, name, expiry }: {
    to: string; subject: string; title: string; description: string; link: string; linkText: string; name?: string | null; expiry: string;
}) {
    const { error } = await resend.emails.send({
        from: process.env.RESEND_FROM!,
        to: [to],
        subject,
        html: htmlTemplate({ title, description, link, linkText, name: name ?? "", expiry }),
    });
    if (error) console.error(`Email "${subject}" to ${to} failed:`, error);
    return !error;
}

export function sendVerificationEmail(to: string, name: string | null | undefined, token: string) {
    return sendLinkEmail({
        to, name,
        subject: "Verify your account",
        title: "Verify Your Account",
        description: "Click the button below to verify your account. If you did not sign up, you can safely ignore this email.",
        link: `${appUrl()}/verify/${token}`,
        linkText: "Verify my account",
        expiry: "1 hour",
    });
}
