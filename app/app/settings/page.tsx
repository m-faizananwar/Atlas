import { SettingsPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings · Atlas" };

export default async function Page() {
  return <SettingsPage data={await requireWorkspaceData("/app/settings")} />;
}
