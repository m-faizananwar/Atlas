"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import {
  requestPasswordReset,
  signIn,
  signUp,
  updatePassword,
  type AuthActionState,
} from "@/app/auth/actions";
import { cn } from "@/lib/utils";

type Variant = "login" | "signup" | "forgot" | "update";
type AuthAction = (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;

const actions: Record<Variant, AuthAction> = {
  login: signIn,
  signup: signUp,
  forgot: requestPasswordReset,
  update: updatePassword,
};

const initialAuthState: AuthActionState = { status: "idle" };

const submitLabels: Record<Variant, string> = {
  login: "Enter workspace",
  signup: "Create workspace",
  forgot: "Send recovery link",
  update: "Set new password",
};

function SubmitButton({ variant }: { variant: Variant }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_14px_40px_-18px_rgba(111,232,199,0.7)] transition-all hover:-translate-y-0.5 hover:brightness-105 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Securing session…" : submitLabels[variant]}
      {!pending && <ArrowRight className="size-4" />}
    </button>
  );
}

function Field({
  label,
  name,
  type = "text",
  icon: Icon,
  autoComplete,
  defaultValue,
  placeholder,
  minLength,
  showPassword,
  onTogglePassword,
}: {
  label: string;
  name: string;
  type?: string;
  icon: typeof Mail;
  autoComplete?: string;
  defaultValue?: string;
  placeholder: string;
  minLength?: number;
  showPassword?: boolean;
  onTogglePassword?: () => void;
}) {
  const resolvedType = type === "password" && showPassword ? "text" : type;
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-medium text-white/65">{label}</span>
      <span className="group relative block">
        <Icon className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-white/25 transition-colors group-focus-within:text-primary" strokeWidth={1.7} />
        <input
          name={name}
          type={resolvedType}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          placeholder={placeholder}
          className="h-12 w-full rounded-xl border border-white/10 bg-white/[0.035] pr-11 pl-10 text-sm text-white outline-none transition-all placeholder:text-white/20 focus:border-primary/45 focus:bg-primary/[0.035] focus:ring-4 focus:ring-primary/5"
        />
        {type === "password" && (
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={onTogglePassword}
            className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-md text-white/25 transition-colors hover:bg-white/5 hover:text-white/60"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </span>
    </label>
  );
}

export function AuthForm({
  variant,
  configured,
  next = "/app",
  externalError,
}: {
  variant: Variant;
  configured: boolean;
  next?: string;
  externalError?: string;
}) {
  const [state, action] = useActionState(actions[variant], initialAuthState);
  const [showPassword, setShowPassword] = useState(false);
  const needsPassword = variant !== "forgot";
  const needsEmail = variant !== "update";

  return (
    <>
      {(variant === "login" || variant === "signup") && (
        <div className="mb-7 grid grid-cols-2 rounded-xl border border-white/10 bg-black/20 p-1">
          <Link href="/login" className={cn("flex h-9 items-center justify-center rounded-lg text-xs font-medium transition-colors", variant === "login" ? "bg-white text-black" : "text-white/45 hover:text-white/75")}>Sign in</Link>
          <Link href="/signup" className={cn("flex h-9 items-center justify-center rounded-lg text-xs font-medium transition-colors", variant === "signup" ? "bg-white text-black" : "text-white/45 hover:text-white/75")}>Create account</Link>
        </div>
      )}

      <form action={action} className="space-y-5">
        <input type="hidden" name="next" value={next} />
        {variant === "signup" && (
          <Field label="Your name" name="fullName" icon={UserRound} autoComplete="name" defaultValue={state.fields?.fullName} placeholder="Faizan Anwar" />
        )}
        {needsEmail && (
          <Field label="Work email" name="email" type="email" icon={Mail} autoComplete="email" defaultValue={state.fields?.email} placeholder="you@company.com" />
        )}
        {needsPassword && (
          <div>
            <div className="flex items-center justify-between gap-3">
              {variant === "login" && (
                <Link href="/forgot-password" className="order-2 mb-2 text-[11px] text-primary/75 transition-colors hover:text-primary">Forgot password?</Link>
              )}
            </div>
            <Field
              label={variant === "update" ? "New password" : "Password"}
              name="password"
              type="password"
              icon={LockKeyhole}
              autoComplete={variant === "login" ? "current-password" : "new-password"}
              placeholder="At least 8 characters"
              minLength={8}
              showPassword={showPassword}
              onTogglePassword={() => setShowPassword((shown) => !shown)}
            />
          </div>
        )}

        {(externalError || state.message) && (
          <div
            aria-live="polite"
            className={cn(
              "flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-5",
              state.status === "success"
                ? "border-ok/25 bg-ok/[0.055] text-ok/85"
                : "border-fail/25 bg-fail/[0.055] text-fail/85",
            )}
          >
            {state.status === "success" && <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
            <span>{externalError || state.message}</span>
          </div>
        )}

        <SubmitButton variant={variant} />
      </form>

      <div className="mt-7 border-t border-white/8 pt-6 text-center text-xs text-white/35">
        {variant === "login" && <>New to Atlas? <Link href="/signup" className="font-medium text-white/75 hover:text-white">Create a workspace</Link></>}
        {variant === "signup" && <>Already have a workspace? <Link href="/login" className="font-medium text-white/75 hover:text-white">Sign in</Link></>}
        {(variant === "forgot" || variant === "update") && <Link href="/login" className="font-medium text-white/75 hover:text-white">Back to sign in</Link>}
      </div>

      {(variant === "login" || variant === "signup") && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Link href="/app" className="flex h-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/[0.06] text-xs font-medium text-primary/80 transition-colors hover:bg-primary/[0.11] hover:text-primary">
            {configured ? "Open workspace" : "Open MVP dashboard"}
          </Link>
          <Link href="/demo" className="flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.025] text-xs font-medium text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white/80">
            Run incident demo
          </Link>
        </div>
      )}
    </>
  );
}
