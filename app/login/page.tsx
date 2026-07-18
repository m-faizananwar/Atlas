import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata = { title: "Sign in · Atlas" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell eyebrow="Welcome back" title="Enter your control plane." description="Resume the releases, incident evidence, and engineering memory attached to your workspace.">
      <AuthForm variant="login" next={params.next} externalError={params.error} />
    </AuthShell>
  );
}
