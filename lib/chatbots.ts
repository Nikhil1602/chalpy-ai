import { maskSecret } from "./crypto";

/* ---------- input sanitising ---------- */

const MAX_LOGO_LENGTH = 400_000; // ~300KB image as base64 data URL

const str = (v: unknown, max = 200): string | undefined =>
    typeof v === "string" ? v.slice(0, max) : undefined;

const int = (v: unknown, min: number, max: number): number | undefined => {
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : undefined;
};

const logo = (v: unknown): string | undefined => {
    if (v === null || v === "") return "";
    if (typeof v !== "string" || v.length > MAX_LOGO_LENGTH) return undefined;
    return /^(https:\/\/|data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,)/i.test(v) ? v : undefined;
};

const STATUSES = ["draft", "active", "paused"];
const POSITIONS = ["bottom-right", "bottom-left", "top-right", "top-left"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function pickConfiguration(c: any) {
    if (!c || typeof c !== "object") return {};
    return {
        status: STATUSES.includes(c.status) ? c.status : undefined,
        backgroundColor: str(c.backgroundColor, 64),
        gradient: str(c.gradient, 200),
        gradientFrom: str(c.gradientFrom, 64),
        gradientTo: str(c.gradientTo, 64),
        textColor: str(c.textColor, 64),
        borderRadius: int(c.borderRadius, 0, 40),
        fontFamily: str(c.fontFamily, 64),
        logoUrl: logo(c.logoUrl),
        position: POSITIONS.includes(c.position) ? c.position : undefined,
        accentColor: str(c.accentColor, 64),
        headerColor: str(c.headerColor, 64),
        welcomeMessage: c.welcomeMessage === null ? null : str(c.welcomeMessage, 500),
        suggestedQuestions: questions(c.suggestedQuestions),
    };
}

/* Up to 4 non-empty starter questions, 100 chars each. */
function questions(v: unknown): string[] | undefined {
    if (!Array.isArray(v)) return undefined;
    return v.filter((q): q is string => typeof q === "string" && q.trim() !== "").map(q => q.trim().slice(0, 100)).slice(0, 4);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function pickLauncher(l: any) {
    if (!l || typeof l !== "object") return null;
    return {
        backgroundColor: str(l.backgroundColor, 64),
        borderRadius: int(l.borderRadius, 0, 50),
        padding: int(l.padding, 0, 32),
        icon: str(l.icon, 32),
        logoUrl: logo(l.logoUrl),
        size: int(l.size, 32, 96),
    };
}

export const TONES = ["professional", "casual", "friendly", "formal"];

/* ---------- output shaping ---------- */

/* Never send the provider key to the browser — only whether one is saved and its last 4 chars. */
export function toClientChatbot<T extends { apiKey?: string | null }>(bot: T) {
    const { apiKey, ...rest } = bot;
    return { ...rest, apiKey: "", hasApiKey: Boolean(apiKey), apiKeyPreview: maskSecret(apiKey) };
}

export const chatbotInclude = {
    configuration: { include: { launcher: true } },
    knowledgeLinks: true,
    guardrailLinks: { include: { guardrail: true } },
} as const;
