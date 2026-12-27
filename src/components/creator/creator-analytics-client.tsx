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
import type { Submission } from "@/types/domain";
import { formatCents, formatInteger } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function CreatorAnalyticsClient({
  chartSeries,
  submissions,
}: {
  chartSeries: Array<{ date: string; earningsCents: number; views: number }>;
  submissions: Submission[];
}) {
  const recent30 = chartSeries.slice(-30).map((r) => ({
    label: r.date.slice(5),
    views: r.views,
  }));

  const ytSubs = submissions.filter((s) => s.platform === "youtube");
  const igSubs = submissions.filter((s) => s.platform === "instagram");
  const ytViews = ytSubs.reduce((a, s) => a + s.eligibleViews, 0);
  const igViews = igSubs.reduce((a, s) => a + s.eligibleViews, 0);

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">YouTube Shorts Eligible Views</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141713]">
            {formatInteger(ytViews)}
          </div>
          <div className="text-[11px] text-[#6B7069] mt-0.5">{ytSubs.length} submissions</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Instagram Reels Eligible Views</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141713]">
            {formatInteger(igViews)}
          </div>
          <div className="text-[11px] text-[#6B7069] mt-0.5">{igSubs.length} submissions</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Avg. Eligible Reward / Video</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#244D37]">
            {submissions.length > 0
              ? formatCents(
                  Math.round(
                    submissions.reduce(
                      (a, s) => a + (s.approvedRewardCents || s.estimatedRewardCents),
                      0
                    ) / submissions.length
                  )
                )
              : "$0.00"}
          </div>
          <div className="text-[11px] text-[#6B7069] mt-0.5">Across submitted posts</div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>30-Day Eligible View Snapshots</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recent30}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E5DF" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B7069" }} axisLine={false} tickLine={false} minTickGap={16} />
                <YAxis tick={{ fontSize: 11, fill: "#6B7069" }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E2E5DF",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="views" fill="#244D37" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
