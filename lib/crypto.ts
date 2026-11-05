import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/*
  AES-256-GCM encryption for secrets stored in the database (chatbot provider API keys).
  Stored format: enc:v1:<iv b64>:<auth tag b64>:<ciphertext b64>
  Values without the prefix are treated as legacy plaintext and returned as-is,
  so existing rows keep working until they are re-saved.
*/

const PREFIX = "enc:v1:";

function getKey(): Buffer {
    const secret = process.env.ENCRYPTION_KEY;
    if (!secret) {
        throw new Error("ENCRYPTION_KEY is not set. Add a long random value to your environment variables.");
    }
    // Derive a fixed 32-byte key from whatever string is configured.
    return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
    const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
}

export function decryptSecret(stored: string | null | undefined): string | null {
    if (!stored) return null;
    if (!stored.startsWith(PREFIX)) return stored; // legacy plaintext

    const [ivB64, tagB64, dataB64] = stored.slice(PREFIX.length).split(":");
    const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}

/* "••••abcd" style preview so the UI can show a key is saved without revealing it. */
export function maskSecret(stored: string | null | undefined): string | null {
    try {
        const plain = decryptSecret(stored);
        if (!plain) return null;
        return `••••${plain.slice(-4)}`;
    } catch {
        return "••••";
    }
}
