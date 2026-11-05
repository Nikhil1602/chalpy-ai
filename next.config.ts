import type { NextConfig } from "next";

const nextConfig: NextConfig = {

  // Native ONNX runtime for local embeddings must stay a real node_modules package (not bundled).
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "sharp"],

  // Ship only the Linux x64 ONNX binaries to Vercel. All platforms together are ~290MB,
  // over Vercel's 250MB function limit; Linux x64 alone is ~45MB.
  outputFileTracingExcludes: {
    "/*": [
      "node_modules/onnxruntime-node/bin/napi-v*/darwin/**",
      "node_modules/onnxruntime-node/bin/napi-v*/win32/**",
      "node_modules/onnxruntime-node/bin/napi-v*/linux/arm64/**",
      "node_modules/onnxruntime-web/**",
    ],
  },

  // onnxruntime-node picks its binary by platform at runtime, which the file tracer can't follow.
  // Explicitly ship the Linux x64 binary with the routes that compute embeddings.
  outputFileTracingIncludes: {
    "/api/upload": ["node_modules/onnxruntime-node/bin/napi-v*/linux/x64/**"],
    "/api/index-document": ["node_modules/onnxruntime-node/bin/napi-v*/linux/x64/**"],
    "/api/chat": ["node_modules/onnxruntime-node/bin/napi-v*/linux/x64/**"],
    "/api/public/chat/**": ["node_modules/onnxruntime-node/bin/napi-v*/linux/x64/**"],
  },

  async headers() {
    return [
      {
        source: "/embed/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "ALLOWALL",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
