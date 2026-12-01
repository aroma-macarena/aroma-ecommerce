import type { NextConfig } from "next";

const mediaBaseUrl = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.replace(
  /\/+$/,
  "",
);

const nextConfig: NextConfig = {
  // The end-to-end suite builds apart, so it never mixes with `.next`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // A self-contained server (server.js) for Node.js hosts such as cPanel,
  // built by `pnpm package:cpanel`. `next start` does not run it.
  output: process.env.NEXT_STANDALONE === "true" ? "standalone" : undefined,
  // VS Code forwards the dev port as 127.0.0.1; without this, Next blocks
  // its dev chunks for that origin and nothing hydrates (Clerk included).
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    serverActions: {
      // Product images arrive already reduced by the browser (up to 4 MB).
      bodySizeLimit: "5mb",
    },
  },
  images: {
    remotePatterns: mediaBaseUrl ? [new URL(`${mediaBaseUrl}/**`)] : [],
  },
};

export default nextConfig;
