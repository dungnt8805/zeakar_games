import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained Node server in .next/standalone (Dockerfile), with public/ and .next/static copied next to it.
  output: "standalone",
  trailingSlash: true,
  // Pages get their trailing slash from src/proxy.ts; API routes must not redirect (a POST would lose its body).
  skipTrailingSlashRedirect: true,
  // Rendered pages are cached in memory only, up to this size. On disk the wikis' ~47,000 URLs would take ~30 GB
  // (~650 KB a page), more than the server has; a page that drops out is rendered again from Postgres.
  cacheMaxMemorySize: 256 * 1024 * 1024,
  experimental: { isrFlushToDisk: false },
};

export default nextConfig;
