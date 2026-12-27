import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { CreatorAnalyticsClient } from "@/components/creator/creator-analytics-client";

export const dynamic = "force-dynamic";

export default async function CreatorAnalyticsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getCreatorDashboard(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Analytics</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          View velocity, platform distribution, and average submission performance.
        </p>
      </div>

      <CreatorAnalyticsClient chartSeries={data.chartSeries} submissions={data.submissions} />
    </div>
  );
}
