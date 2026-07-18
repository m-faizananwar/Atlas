"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { Route } from "next";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  registerLocalAccount,
  signInLocalAccount,
  signOutLocalAccount,
  updateLocalAccountPassword,
} from "@/lib/auth/local";

export type AuthActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fields?: { email?: string; fullName?: string };
};

const emailSchema = z.string().trim().email("Enter a valid work email.").max(254);
const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(128);
const fullNameSchema = z.string().trim().min(2, "Enter your name.").max(80);

function unavailable(fields?: AuthActionState["fields"]): AuthActionState {
  return {
    status: "error",
    message: "Email recovery is available when the hosted identity provider is connected. For this local MVP, create a new account.",
    fields,
  };
}

function safeNext(value: FormDataEntryValue | null): Route {
  const next = typeof value === "string" ? value : "/app";
  return (next.startsWith("/app") && !next.startsWith("//") ? next : "/app") as Route;
}

function publicSiteUrl() {
  const candidate = process.env.APP_URL || "http://localhost:3000";
  try {
    return new URL(candidate).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export async function signIn(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const parsed = z.object({ email: emailSchema, password: passwordSchema }).safeParse({ email, password });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message, fields: { email } };
  }
  if (!isSupabaseConfigured()) {
    const signedIn = await signInLocalAccount(parsed.data);
    if (!signedIn) {
      return { status: "error", message: "We couldn’t sign you in. Check your email and password.", fields: { email } };
    }
    revalidatePath("/", "layout");
    redirect(safeNext(formData.get("next")));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { status: "error", message: "We couldn’t sign you in. Check your email and password.", fields: { email } };
  }
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signUp(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const fullName = String(formData.get("fullName") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const parsed = z.object({ fullName: fullNameSchema, email: emailSchema, password: passwordSchema }).safeParse({ fullName, email, password });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message, fields: { email, fullName } };
  }
  if (!isSupabaseConfigured()) {
    const result = await registerLocalAccount(parsed.data);
    if (!result.ok) {
      return {
        status: "error",
        message: result.reason === "exists"
          ? "An account already uses that email. Sign in instead."
          : "We couldn’t create the account. Please try again.",
        fields: { email, fullName },
      };
    }
    revalidatePath("/", "layout");
    redirect("/app");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${publicSiteUrl()}/auth/callback?next=/app`,
    },
  });
  if (error) {
    return { status: "error", message: "We couldn’t create that account. Check the details or try signing in.", fields: { email, fullName } };
  }
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/app");
  }
  return {
    status: "success",
    message: "Check your inbox to confirm your email, then Atlas will open your workspace.",
    fields: { email, fullName },
  };
}

export async function requestPasswordReset(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") || "").trim();
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message, fields: { email } };
  if (!isSupabaseConfigured()) return unavailable({ email });

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${publicSiteUrl()}/auth/callback?next=/update-password`,
  });
  if (error) return { status: "error", message: "We couldn’t send a recovery link right now. Please try again shortly.", fields: { email } };
  return { status: "success", message: "If that account exists, a recovery link is on its way.", fields: { email } };
}

export async function updatePassword(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = String(formData.get("password") || "");
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };
  if (!isSupabaseConfigured()) {
    const updated = await updateLocalAccountPassword(parsed.data);
    if (!updated) return { status: "error", message: "Your recovery session has expired. Sign in and try again." };
    revalidatePath("/", "layout");
    redirect("/app");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { status: "error", message: "We couldn’t update the password. Request a fresh recovery link and try again." };
  revalidatePath("/", "layout");
  redirect("/app");
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } else {
    await signOutLocalAccount();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
