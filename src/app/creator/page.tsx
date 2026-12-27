import Link from "next/link";
import { Compass } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { formatCents, formatCompactNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CreatorOverviewClient } from "@/components/creator/creator-overview-client";

export const dynamic = "force-dynamic";

export default async function CreatorOverviewPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getCreatorDashboard(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#141713]">
              Welcome back, {user.displayName}
            </h1>
            {user.isDemo && <Badge variant="demo">Demo Creator</Badge>}
          </div>
          <p className="text-xs text-[#6B7069] mt-0.5">
            Track approved rewards, eligible view velocity, and active campaign submissions.
          </p>
        </div>

        <Button asChild variant="accent" size="sm">
          <Link href="/creator/discover">
            <Compass className="h-3.5 w-3.5" />
            Discover campaigns
          </Link>
        </Button>
      </div>

      {/* 5 Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Total Approved Earnings</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#244D37]">
            {formatCents(data.balance.lifetimeApprovedCents)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7069]">
            {user.isDemo ? "Demo ledger total" : "Verified rewards"}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Pending Rewards</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#B7791F]">
            {formatCents(data.balance.pendingCents)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7069]">Tracking / review</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Total Eligible Views</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141713]">
            {formatCompactNumber(data.totalEligibleViews)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7069]">Across {data.submissions.length} videos</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Active Campaigns</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141713]">
            {data.activeCampaignCount}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7069]">Currently joined</div>
        </Card>

        <Card className="p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-[#6B7069]">Approval Rate</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#20864D]">
            {data.approvalRate}%
          </div>
          <div className="mt-1 text-[11px] text-[#6B7069]">Reviewed submissions</div>
        </Card>
      </div>

      <CreatorOverviewClient
        chartSeries={data.chartSeries}
        recommendedCampaigns={data.recommendedCampaigns}
        recentSubmissions={data.submissions}
        campaignsLookup={data.campaignsLookup}
      />
    </div>
  );
}
