import { cookies } from "next/headers";
import { z } from "zod";

const COOKIE_NAME = "atlas_mvp_session";
const sessionSchema = z.object({
  email: z.string().email().max(254),
  fullName: z.string().min(2).max(80),
  createdAt: z.string().datetime(),
});

export type MvpSession = z.infer<typeof sessionSchema>;

function encodeSession(session: MvpSession) {
  return Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
}

function decodeSession(value?: string): MvpSession | null {
  if (!value || value.length > 2048) return null;
  try {
    return sessionSchema.parse(JSON.parse(Buffer.from(value, "base64url").toString("utf8")));
  } catch {
    return null;
  }
}

export async function createMvpSession(input: { email: string; fullName: string }) {
  const cookieStore = await cookies();
  cookieStore.set(
    COOKIE_NAME,
    encodeSession({ ...input, createdAt: new Date().toISOString() }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.APP_URL?.startsWith("https://") ?? false,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    },
  );
}

export async function getMvpSession() {
  const cookieStore = await cookies();
  return decodeSession(cookieStore.get(COOKIE_NAME)?.value);
}

export async function clearMvpSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
