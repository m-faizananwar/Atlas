import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { requireGitHubAppConfig } from "@/lib/github/config";

export const GITHUB_FLOW_COOKIE = "atlas_github_flow";

export type GitHubFlow = {
  stage: "oauth" | "installation";
  workspaceId: string;
  provider: "local" | "supabase";
  state?: string;
  verifier?: string;
  userToken?: string;
  githubUserId?: string;
  githubLogin?: string;
  expiresAt: number;
};

function encryptionKey() {
  const config = requireGitHubAppConfig();
  return createHash("sha256")
    .update(`${config.clientSecret}:${config.webhookSecret}`)
    .digest();
}

export function sealGitHubFlow(value: GitHubFlow) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function openGitHubFlow(value: string | undefined): GitHubFlow | null {
  if (!value) return null;
  try {
    const packed = Buffer.from(value, "base64url");
    if (packed.length < 29) return null;
    const iv = packed.subarray(0, 12);
    const tag = packed.subarray(12, 28);
    const encrypted = packed.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    const parsed = JSON.parse(Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8")) as GitHubFlow;
    return parsed.expiresAt > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}
