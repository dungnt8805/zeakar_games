import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained Node server in .next/standalone (Dockerfile), with public/ and .next/static copied next to it.
  output: "standalone",
  trailingSlash: true,
  // Pages get their trailing slash from src/proxy.ts; API routes must not redirect (a POST would lose its body).
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
