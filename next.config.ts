import type { NextConfig } from "next";

// viewTransition enables the cross-route animation in globals.css.
const nextConfig: NextConfig = {
  experimental: { viewTransition: true },
  typedRoutes: true,
  serverExternalPackages: ["better-sqlite3"],
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;
