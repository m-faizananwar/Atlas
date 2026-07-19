import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: true,
  serverExternalPackages: ["better-sqlite3"],
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;
