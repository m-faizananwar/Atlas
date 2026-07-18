import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata = { title: "Set new password · Atlas" };
export const dynamic = "force-dynamic";

export default function UpdatePasswordPage() {
  return (
    <AuthShell eyebrow="Secure session" title="Set a new password." description="Choose a unique password for your Atlas workspace. Existing sessions will be refreshed after the change.">
      <AuthForm variant="update" configured={isSupabaseConfigured()} />
    </AuthShell>
  );
}
