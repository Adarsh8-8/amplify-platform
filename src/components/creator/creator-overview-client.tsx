"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Campaign, CampaignWithDetails, Submission } from "@/types/domain";
import { formatCents, formatCompactNumber, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge, SubmissionStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function CreatorOverviewClient({
  chartSeries,
  recommendedCampaigns,
  recentSubmissions,
  campaignsLookup,
}: {
  chartSeries: Array<{ date: string; earningsCents: number; views: number }>;
  recommendedCampaigns: CampaignWithDetails[];
  recentSubmissions: Submission[];
  campaignsLookup: Record<string, Campaign>;
}) {
  const [range, setRange] = React.useState<7 | 30 | 90>(30);

  const slicedData = React.useMemo(() => {
    return chartSeries.slice(-range).map((row) => ({
      ...row,
      label: row.date.slice(5),
      earningsUsd: Number((row.earningsCents / 100).toFixed(2)),
    }));
  }, [chartSeries, range]);

  return (
    <div className="space-y-6">
      {/* Earnings & Views Chart with 7d / 30d / 90d Filters */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>Earnings &amp; Eligible View Activity</CardTitle>
            <p className="text-xs text-[#6B7069] mt-0.5">
              Estimated and approved performance accrual over time (demo snapshot series)
            </p>
          </div>
          <div className="inline-flex rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-0.5 self-start">
            {([7, 30, 90] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRange(days)}
                className={cn(
                  "rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  range === days
                    ? "bg-[#141713] text-[#F8F9F6]"
                    : "text-[#6B7069] hover:text-[#141713]"
                )}
              >
                {days}d
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={slicedData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E5DF" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#6B7069" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#6B7069" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E2E5DF",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(value) => [`$${Number(value).toFixed(2)}`, "Accrued"]}
                />
                <Area
                  type="monotone"
                  dataKey="earningsUsd"
                  stroke="#244D37"
                  strokeWidth={2}
                  fill="#C7F36B"
                  fillOpacity={0.32}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Recent Submissions */}
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Submissions</CardTitle>
            <Button asChild size="sm" variant="outline">
              <Link href="/creator/submissions">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentSubmissions.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#6B7069]">
                No video submissions yet. Explore campaigns to get started.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E5DF]">
                {recentSubmissions.slice(0, 5).map((sub) => {
                  const camp = campaignsLookup[sub.campaignId];
                  return (
                    <div key={sub.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#141713] truncate">
                          {sub.videoTitle || sub.platformVideoId}
                        </div>
                        <div className="text-[11px] text-[#6B7069] truncate">
                          {camp?.title ?? sub.campaignId} · {formatDate(sub.submittedAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right font-mono text-xs tabular-nums">
                          <div className="font-semibold text-[#141713]">
                            {formatCompactNumber(sub.eligibleViews)} views
                          </div>
                          <div className="text-[11px] text-[#244D37]">
                            {formatCents(sub.approvedRewardCents || sub.estimatedRewardCents)}
                          </div>
                        </div>
                        <SubmissionStatusBadge status={sub.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recommended Campaigns */}
        <Card className="lg:col-span-5 min-w-0">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recommended Briefs</CardTitle>
            <Button asChild size="sm" variant="outline">
              <Link href="/creator/discover">Discover</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {recommendedCampaigns.map((camp) => (
              <Link
                key={camp.id}
                href={`/creator/campaigns/${camp.id}`}
                className="flex items-center gap-3 rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-2.5 hover:border-[#244D37] transition-colors"
              >
                <Image
                  src={camp.coverArtworkUrl}
                  alt={camp.title}
                  width={48}
                  height={48}
                  className="h-12 w-12 rounded-[6px] border border-[#E2E5DF] object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#141713] truncate">
                    {camp.songTitle || camp.title}
                  </div>
                  <div className="text-[11px] text-[#6B7069] truncate">
                    {camp.artistOrBrandName} · {camp.supportedPlatforms.join(", ")}
                  </div>
                </div>
                <Badge variant="accent">{formatCents(camp.rewardRatePer1kCents)}/1K</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
