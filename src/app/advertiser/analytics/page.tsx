import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { AdvertiserAnalyticsClient } from "@/components/advertiser/advertiser-analytics-client";

export const dynamic = "force-dynamic";

export default async function AdvertiserAnalyticsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getAdvertiserDashboard(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Campaign Analytics</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Inspect views over time, platform share, approval rates, and top creator posts.
        </p>
      </div>
      <AdvertiserAnalyticsClient
        campaigns={data.campaigns}
        submissions={data.submissions}
        chartSeries={data.chartSeries}
        creatorsLookup={data.creatorsLookup}
      />
    </div>
  );
}
