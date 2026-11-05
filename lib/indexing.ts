import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import { prisma } from "./prisma";
import { supabase } from "./supabase";
import { extractText } from "./extract-text";
import { chunkText } from "./chunk-text";
import { embeddings } from "./embeddings";
import { cleanText } from "./constants";

export const STORAGE_BUCKET = "knowledge-base";

const UNREADABLE = "We couldn't read any text from this file. Make sure it's a valid, text-based document (scanned images aren't supported).";

/* Errors whose message is safe and useful to show the user. */
class UserFacingError extends Error { }

const EMBED_BATCH = 50;
const INSERT_BATCH = 200;

/*
  Extract → chunk → embed → store vectors for one uploaded file.
  Runs in-process (no self-HTTP call) and always leaves the file as "ready" or "failed".
*/
export async function indexFile(fileId: string): Promise<{ ok: boolean; chunks?: number; error?: string }> {

    const file = await prisma.knowledgeFile.findUnique({ where: { id: fileId } });
    if (!file) return { ok: false, error: "File not found" };

    try {

        await prisma.knowledgeFile.update({ where: { id: fileId }, data: { status: "processing" } });

        const { data, error } = await supabase.storage.from(STORAGE_BUCKET).download(file.path);
        if (error || !data) throw new Error(`Storage download failed: ${error?.message ?? "no data"}`);

        const blob = new File([data], file.name, { type: file.type || data.type });

        let text = "";
        try {
            text = cleanText(String(await extractText(blob)));
        } catch (e) {
            console.error(`Text extraction failed for ${file.name}:`, e);
            throw new UserFacingError(UNREADABLE);
        }

        if (!text) throw new UserFacingError(UNREADABLE);

        const chunks = await chunkText(text);

        const vectors: number[][] = [];
        for (let i = 0; i < chunks.length; i += EMBED_BATCH) {
            vectors.push(...(await embeddings.embedDocuments(chunks.slice(i, i + EMBED_BATCH))));
        }

        await prisma.$transaction(async (tx) => {

            // Re-indexing replaces previous chunks.
            await tx.chunk.deleteMany({ where: { fileId } });

            for (let i = 0; i < chunks.length; i += INSERT_BATCH) {
                const values = chunks.slice(i, i + INSERT_BATCH).map((content, j) => {
                    const vector = `[${vectors[i + j].join(",")}]`;
                    return Prisma.sql`(${randomUUID()}, ${content}, ${vector}::vector, ${file.workspaceId}, ${fileId})`;
                });

                await tx.$executeRaw`
                    INSERT INTO "Chunk" ("id", "content", "embedding", "workspaceId", "fileId")
                    VALUES ${Prisma.join(values)}
                `;
            }

        }, { timeout: 60_000, maxWait: 15_000 });

        await prisma.knowledgeFile.update({ where: { id: fileId }, data: { status: "ready" } });

        return { ok: true, chunks: chunks.length };

    } catch (error) {

        console.error(`Indexing failed for file ${fileId}:`, error);
        await prisma.knowledgeFile.update({ where: { id: fileId }, data: { status: "failed" } }).catch(() => { });
        return {
            ok: false,
            error: error instanceof UserFacingError ? error.message : "Indexing failed due to a server error. Please try again.",
        };

    }

}

/* Top-k chunks from the given files by cosine distance. All values are bound parameters. */
export async function searchChunks(workspaceId: string, fileIds: string[], queryVector: number[], limit = 8) {

    if (fileIds.length === 0) return [];

    const vector = `[${queryVector.join(",")}]`;

    return prisma.$queryRaw<{ content: string; fileId: string; distance: number }[]>`
        SELECT content, "fileId", (embedding <=> ${vector}::vector) AS distance
        FROM "Chunk"
        WHERE "workspaceId" = ${workspaceId}
          AND "fileId" IN (${Prisma.join(fileIds)})
        ORDER BY embedding <=> ${vector}::vector
        LIMIT ${limit}
    `;

}
