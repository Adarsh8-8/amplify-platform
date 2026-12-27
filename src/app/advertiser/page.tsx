import Link from "next/link";
import Image from "next/image";
import { PlusSquare } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRemainingPoolCents, getRepository } from "@/lib/data/repository";
import { formatCents, formatCompactNumber, formatDate } from "@/lib/format";
import { Badge, CampaignStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdvertiserOverviewChart } from "@/components/advertiser/advertiser-overview-chart";

export const dynamic = "force-dynamic";

export default async function AdvertiserOverviewPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getAdvertiserDashboard(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#141713]">
              {data.organization?.name || "Advertiser Overview"}
            </h1>
            {data.organization?.verificationStatus === "verified" ? (
              <Badge variant="success">Verified Organization</Badge>
            ) : (
              <Badge variant="warning">Pending Verification</Badge>
            )}
          </div>
          <p className="text-xs text-[#6B7069] mt-0.5">
            Monitor active music campaigns, creator moderation, and remaining reward pools.
          </p>
        </div>

        <Button asChild variant="accent" size="sm">
          <Link href="/advertiser/campaigns/new">
            <PlusSquare className="h-3.5 w-3.5" />
            Launch campaign
          </Link>
        </Button>
      </div>

      {/* 6 Required Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <Card className="p-4">
          <div className="text-[11px] text-[#6B7069]">Total Spending</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141713]">
            {formatCents(data.metrics.totalSpentCents)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] text-[#6B7069]">Active Campaigns</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141713]">
            {data.metrics.activeCampaigns}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] text-[#6B7069]">Total Eligible Views</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#244D37]">
            {formatCompactNumber(data.metrics.totalEligibleViews)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] text-[#6B7069]">Approved Posts</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141713]">
            {data.metrics.approvedPosts}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] text-[#6B7069]">Avg Cost / 1K Views</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141713]">
            {formatCents(data.metrics.avgCostPer1kCents)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] text-[#6B7069]">Remaining Budgets</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#20864D]">
            {formatCents(data.metrics.remainingBudgetCents)}
          </div>
        </Card>
      </div>

      <AdvertiserOverviewChart data={data.chartSeries} />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Campaigns</CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link href="/advertiser/campaigns">Manage all</Link>
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {data.campaigns.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B7069]">
              No campaigns created yet. Launch your first campaign to reach creators.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Campaign</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium text-right">Rate / 1K</th>
                  <th className="py-2 pr-4 font-medium text-right">Reward Pool</th>
                  <th className="py-2 pr-4 font-medium text-right">Remaining</th>
                  <th className="py-2 font-medium text-right">Deadline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DF]">
                {data.campaigns.slice(0, 6).map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        <Image
                          src={c.coverArtworkUrl}
                          alt={c.title}
                          width={36}
                          height={36}
                          className="h-9 w-9 rounded-[5px] border border-[#E2E5DF] object-cover"
                        />
                        <div>
                          <Link
                            href={`/campaigns/${c.id}`}
                            className="font-semibold text-[#141713] hover:text-[#244D37]"
                          >
                            {c.title}
                          </Link>
                          <div className="text-[11px] text-[#6B7069]">{c.artistOrBrandName}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4">
                      <CampaignStatusBadge status={c.status} />
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {formatCents(c.rewardRatePer1kCents)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {formatCents(c.budget.rewardPoolCents)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono font-semibold tabular-nums text-[#244D37]">
                      {formatCents(getRemainingPoolCents(c.budget))}
                    </td>
                    <td className="py-2.5 text-right text-[#6B7069]">{formatDate(c.deadlineAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
