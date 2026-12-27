"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import type { CampaignWithDetails, Profile, Submission } from "@/types/domain";
import { formatCents, formatCompactNumber, formatInteger } from "@/lib/format";
import { SubmissionStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";

export function AdvertiserAnalyticsClient({
  campaigns,
  submissions,
  chartSeries,
  creatorsLookup,
}: {
  campaigns: CampaignWithDetails[];
  submissions: Submission[];
  chartSeries: Array<{ date: string; views: number; spentCents: number }>;
  creatorsLookup: Record<string, Profile>;
}) {
  const [selectedCampaignId, setSelectedCampaignId] = React.useState<string>("all");

  const scopedCampaigns = React.useMemo(() => {
    if (selectedCampaignId === "all") return campaigns;
    return campaigns.filter((c) => c.id === selectedCampaignId);
  }, [campaigns, selectedCampaignId]);

  const scopedSubs = React.useMemo(() => {
    const ids = new Set(scopedCampaigns.map((c) => c.id));
    return submissions.filter((s) => ids.has(s.campaignId));
  }, [scopedCampaigns, submissions]);

  const totalViews = scopedSubs.reduce((a, s) => a + s.eligibleViews, 0);
  const approvedPosts = scopedSubs.filter((s) => s.status !== "rejected" && s.status !== "submitted").length;
  const activeCreators = new Set(scopedSubs.map((s) => s.creatorId)).size;
  const spentCents = scopedCampaigns.reduce(
    (a, c) => a + c.budget.reservedCents + c.budget.paidCents,
    0
  );
  const remainingCents = scopedCampaigns.reduce(
    (a, c) =>
      a +
      Math.max(
        0,
        c.budget.rewardPoolCents -
          (c.budget.reservedCents + c.budget.paidCents + c.budget.refundedCents)
      ),
    0
  );
  const cpmCents = totalViews > 0 ? Math.round((spentCents * 1000) / totalViews) : 0;
  const reviewedCount = scopedSubs.filter((s) => s.status !== "submitted").length;
  const approvalRate = reviewedCount > 0 ? Math.round((approvedPosts / reviewedCount) * 100) : 100;

  const ytViews = scopedSubs
    .filter((s) => s.platform === "youtube")
    .reduce((a, s) => a + s.eligibleViews, 0);
  const igViews = scopedSubs
    .filter((s) => s.platform === "instagram")
    .reduce((a, s) => a + s.eligibleViews, 0);

  const platformData = [
    { platform: "YouTube", views: ytViews },
    { platform: "Instagram", views: igViews },
  ];

  const topPosts = [...scopedSubs]
    .sort((a, b) => b.eligibleViews - a.eligibleViews)
    .slice(0, 6);

  const exportTargetId = selectedCampaignId === "all" ? campaigns[0]?.id : selectedCampaignId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          value={selectedCampaignId}
          onChange={(e) => setSelectedCampaignId(e.target.value)}
          className="w-72"
          aria-label="Filter analytics by campaign"
        >
          <option value="all">All Organization Campaigns</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>

        {exportTargetId && (
          <Button asChild size="sm" variant="outline">
            <a href={`/api/campaigns/${exportTargetId}/export`}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <Card className="p-3.5">
          <div className="text-[11px] text-[#6B7069]">Eligible Views</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums">
            {formatCompactNumber(totalViews)}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[#6B7069]">Approved Posts</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums">{approvedPosts}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[#6B7069]">Active Creators</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums">{activeCreators}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[#6B7069]">Campaign Spend</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums">
            {formatCents(spentCents)}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[#6B7069]">Remaining Pool</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-[#244D37]">
            {formatCents(remainingCents)}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[#6B7069]">Cost / 1K Views</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums">
            {formatCents(cpmCents)}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[#6B7069]">Approval Rate</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-[#20864D]">
            {approvalRate}%
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Views Over Time (Last 30 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartSeries.map((c) => ({ label: c.date.slice(5), views: c.views }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E5DF" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B7069" }} axisLine={false} tickLine={false} minTickGap={14} />
                  <YAxis tick={{ fontSize: 11, fill: "#6B7069" }} axisLine={false} tickLine={false} width={50} />
                  <Tooltip />
                  <Bar dataKey="views" fill="#244D37" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Platform Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={platformData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E5DF" vertical={false} />
                  <XAxis dataKey="platform" tick={{ fontSize: 11, fill: "#6B7069" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#6B7069" }} axisLine={false} tickLine={false} width={50} />
                  <Tooltip />
                  <Bar dataKey="views" fill="#C7F36B" stroke="#244D37" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Top-Performing Posts</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
              <tr>
                <th className="py-2 pr-4 font-medium">Creator</th>
                <th className="py-2 pr-4 font-medium">Post Title</th>
                <th className="py-2 pr-4 font-medium">Platform</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium text-right">Eligible Views</th>
                <th className="py-2 font-medium text-right">Reward</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E5DF]">
              {topPosts.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-4 font-medium">
                    {creatorsLookup[s.creatorId]?.displayName ?? s.creatorId}
                  </td>
                  <td className="py-2.5 pr-4">{s.videoTitle || s.platformVideoId}</td>
                  <td className="py-2.5 pr-4 capitalize">{s.platform}</td>
                  <td className="py-2.5 pr-4">
                    <SubmissionStatusBadge status={s.status} />
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                    {formatInteger(s.eligibleViews)}
                  </td>
                  <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-[#244D37]">
                    {formatCents(s.approvedRewardCents || s.estimatedRewardCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
