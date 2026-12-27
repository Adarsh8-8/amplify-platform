"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AdvertiserOverviewChart({
  data,
}: {
  data: Array<{ date: string; views: number; spentCents: number }>;
}) {
  const formatted = data.map((d) => ({
    label: d.date.slice(5),
    views: d.views,
    spentUsd: Number((d.spentCents / 100).toFixed(2)),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>30-Day Campaign Views &amp; Spend Trend</CardTitle>
        <p className="text-xs text-[#6B7069]">
          Daily eligible views recorded across your organization&apos;s approved creator posts
        </p>
      </CardHeader>
      <CardContent>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={formatted} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E5DF" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#6B7069" }}
                axisLine={false}
                tickLine={false}
                minTickGap={14}
              />
              <YAxis tick={{ fontSize: 11, fill: "#6B7069" }} axisLine={false} tickLine={false} width={52} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E2E5DF",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="views"
                stroke="#244D37"
                strokeWidth={2}
                fill="#C7F36B"
                fillOpacity={0.35}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
