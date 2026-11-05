import type { FeatureExtractionPipeline } from "@huggingface/transformers";

/*
  Free, keyless embeddings: BAAI/bge-small-en-v1.5 (384 dims) runs locally inside the server
  function via transformers.js + ONNX Runtime. No API key, no credits, no rate limits.

  The model (~34MB, 8-bit quantised) is downloaded from the Hugging Face Hub on first use and
  cached on disk (/tmp on serverless), then kept in memory for the life of the instance.
*/

const MODEL_ID = "Xenova/bge-small-en-v1.5";

// bge models retrieve better when *queries* (not documents) carry this instruction.
const QUERY_PREFIX = "Represent this sentence for searching relevant passages: ";

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

async function getExtractor() {
    if (!extractorPromise) {
        extractorPromise = (async () => {
            const { pipeline, env } = await import("@huggingface/transformers");
            // Serverless file systems are read-only except /tmp.
            env.cacheDir = process.env.VERCEL ? "/tmp/transformers-cache" : "./.cache/transformers";
            env.allowLocalModels = false;
            return pipeline("feature-extraction", MODEL_ID, { dtype: "q8" });
        })().catch((err) => {
            extractorPromise = null; // allow a retry on the next call
            throw err;
        });
    }
    return extractorPromise;
}

async function embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await getExtractor();
    // bge uses the [CLS] token embedding, L2-normalised (so cosine distance == dot product).
    const output = await extractor(texts, { pooling: "cls", normalize: true });
    return output.tolist() as number[][];
}

export const embeddings = {
    embedDocuments: (texts: string[]) => embed(texts),
    embedQuery: async (text: string) => (await embed([QUERY_PREFIX + text]))[0],
};

export async function createEmbedding(text: string) {
    return embeddings.embedQuery(text);
}
