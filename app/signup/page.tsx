import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata = { title: "Create workspace · Atlas" };
export const dynamic = "force-dynamic";

export default function SignupPage() {
  return (
    <AuthShell eyebrow="Private beta" title="Give your systems a memory." description="Create the workspace where Atlas will connect releases, evidence, verified repairs, and postmortems.">
      <AuthForm variant="signup" configured={isSupabaseConfigured()} />
    </AuthShell>
  );
}
