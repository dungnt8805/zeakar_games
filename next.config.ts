import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: true,
  // Pages get their trailing slash from src/proxy.ts; API routes must not redirect (a POST would lose its body).
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
