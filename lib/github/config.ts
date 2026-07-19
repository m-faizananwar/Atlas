import "server-only";

import { readFileSync } from "node:fs";

export type GitHubAppConfig = {
  appId: string;
  clientId: string;
  clientSecret: string;
  appSlug: string;
  privateKey: string;
  webhookSecret: string;
  appUrl: string;
};

function privateKey() {
  const encoded = process.env.GITHUB_APP_PRIVATE_KEY_BASE64?.trim();
  if (encoded) return Buffer.from(encoded, "base64").toString("utf8");
  const keyPath = process.env.GITHUB_APP_PRIVATE_KEY_PATH?.trim();
  if (keyPath) {
    try {
      return readFileSync(keyPath, "utf8").trim();
    } catch {
      return "";
    }
  }
  return process.env.GITHUB_APP_PRIVATE_KEY?.replaceAll("\\n", "\n").trim() || "";
}

export function githubAppConfig(): GitHubAppConfig | null {
  const config = {
    appId: process.env.GITHUB_APP_ID?.trim() || "",
    clientId: process.env.GITHUB_APP_CLIENT_ID?.trim() || "",
    clientSecret: process.env.GITHUB_APP_CLIENT_SECRET?.trim() || "",
    appSlug: process.env.GITHUB_APP_SLUG?.trim() || "",
    privateKey: privateKey(),
    webhookSecret: process.env.GITHUB_WEBHOOK_SECRET?.trim() || "",
    appUrl: (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""),
  };
  return Object.values(config).every(Boolean) ? config : null;
}

export function isGitHubAppConfigured() {
  return githubAppConfig() !== null;
}

export function requireGitHubAppConfig() {
  const config = githubAppConfig();
  if (!config) {
    throw new Error("GitHub App is not configured. Complete docs/21_GITHUB_APP_SETUP.md and set all GITHUB_APP_* values.");
  }
  return config;
}
