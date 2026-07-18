import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata = { title: "Set new password · Atlas" };
export const dynamic = "force-dynamic";

export default function UpdatePasswordPage() {
  return (
    <AuthShell eyebrow="Secure session" title="Set a new password." description="Choose a unique password for your Atlas workspace. Existing sessions will be refreshed after the change.">
      <AuthForm variant="update" />
    </AuthShell>
  );
}
