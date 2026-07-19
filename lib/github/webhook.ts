import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyGitHubWebhook(rawBody: string, signature: string | null, secret: string) {
  if (!signature?.startsWith("sha256=")) return false;
  const digest = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  const actualBuffer = Buffer.from(signature);
  const digestBuffer = Buffer.from(digest);
  return actualBuffer.length === digestBuffer.length && timingSafeEqual(actualBuffer, digestBuffer);
}
