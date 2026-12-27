import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { AdvertiserReportsClient } from "@/components/advertiser/reports-client";

export const dynamic = "force-dynamic";

export default async function AdvertiserReportsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getAdvertiserDashboard(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Reports &amp; Exports</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Generate revocable stakeholder report links and export authorized campaign CSV files.
        </p>
      </div>
      <AdvertiserReportsClient campaigns={data.campaigns} reportLinks={data.reportLinks} />
    </div>
  );
}
