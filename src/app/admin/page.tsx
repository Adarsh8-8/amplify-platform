import { getRepository } from "@/lib/data/repository";
import { AdminConsoleClient } from "@/components/admin/admin-console-client";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

type AdminTab = "overview" | "campaigns" | "submissions" | "users" | "finance" | "settings" | "audit";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const validTabs: AdminTab[] = [
    "overview",
    "campaigns",
    "submissions",
    "users",
    "finance",
    "settings",
    "audit",
  ];
  const initialTab: AdminTab = validTabs.includes(tab as AdminTab)
    ? (tab as AdminTab)
    : "overview";

  const repo = getRepository();
  const data = await repo.getAdminDashboard();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#141713]">
              Administration Console
            </h1>
            <Badge variant="dark">RBAC Protected</Badge>
          </div>
          <p className="text-xs text-[#6B7069] mt-0.5">
            Moderate campaigns and submissions, verify organizations, reconcile ledger events, and audit platform actions.
          </p>
        </div>
      </div>

      <AdminConsoleClient key={initialTab} initialTab={initialTab} data={data} />
    </div>
  );
}
