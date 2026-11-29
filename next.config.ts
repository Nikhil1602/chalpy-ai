import type { NextConfig } from "next";

const nextConfig: NextConfig = {

  // Native ONNX runtime for local embeddings must stay a real node_modules package (not bundled).
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "sharp"],

  // Keep functions under Vercel's 250MB limit. onnxruntime-node ships binaries for every
  // platform (~290MB), and on Linux x64 its install script also downloads NVIDIA CUDA/TensorRT
  // GPU libraries (hundreds of MB) that Vercel's CPU-only functions can never use.
  // ("/*" matches every route: Next matches these keys with picomatch `contains: true`.)
  outputFileTracingExcludes: {
    "/*": [
      "node_modules/onnxruntime-node/bin/napi-v*/darwin/**",
      "node_modules/onnxruntime-node/bin/napi-v*/win32/**",
      "node_modules/onnxruntime-node/bin/napi-v*/linux/arm64/**",
      "node_modules/onnxruntime-node/bin/napi-v*/linux/x64/libonnxruntime_providers_*",
      "node_modules/onnxruntime-web/**",
      "node_modules/.prisma/client/*.tmp*",
    ],
  },

  // @huggingface/transformers loads onnxruntime-node with createRequire(), and onnxruntime-node picks
  // its binary by platform at runtime: the file tracer follows neither. Ship the package's own JS,
  // its onnxruntime-common dependency and exactly the two CPU files it needs (~45MB) with the routes
  // that compute embeddings. Without the JS files Vercel fails with "Cannot find module 'onnxruntime-node'".
  outputFileTracingIncludes: Object.fromEntries(
    ["/api/upload", "/api/index-document", "/api/chat", "/api/public/chat/**"].map(route => [route, [
      "node_modules/onnxruntime-node/package.json",
      "node_modules/onnxruntime-node/dist/*.js",
      "node_modules/onnxruntime-common/package.json",
      "node_modules/onnxruntime-common/dist/**",
      "node_modules/onnxruntime-node/bin/napi-v*/linux/x64/onnxruntime_binding.node",
      "node_modules/onnxruntime-node/bin/napi-v*/linux/x64/libonnxruntime.so*",
    ]]),
  ),

  async headers() {
    return [
      // The chat widget is meant to be framed by any customer website.
      {
        source: "/v1/embed/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors *" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // Everything else (dashboard, auth) must never be framed: blocks clickjacking.
      {
        source: "/((?!v1/embed).*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // Loader script: short cache so updates reach embedded sites quickly.
      {
        source: "/widget.min.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=300, stale-while-revalidate=86400" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
    ];
  },
};

export default nextConfig;