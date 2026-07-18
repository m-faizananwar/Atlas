import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata = { title: "Recover account · Atlas" };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <AuthShell eyebrow="Account recovery" title="Recover your workspace." description="We’ll email a short-lived link so you can set a new password without exposing your existing one.">
      <AuthForm variant="forgot" configured={isSupabaseConfigured()} />
    </AuthShell>
  );
}
