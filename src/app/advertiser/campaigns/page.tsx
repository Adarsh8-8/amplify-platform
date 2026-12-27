import Link from "next/link";
import Image from "next/image";
import { Download, PlusSquare } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRemainingPoolCents, getRepository } from "@/lib/data/repository";
import { formatCents, formatDate, formatInteger } from "@/lib/format";
import { Badge, CampaignStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdvertiserCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = (await getSessionUser())!;
  const { q } = await searchParams;
  const repo = getRepository();
  const data = await repo.getAdvertiserDashboard(user.id);
  const query = (q ?? "").trim().toLowerCase();
  const campaigns = query
    ? data.campaigns.filter(
        (c) =>
          c.title.toLowerCase().includes(query) ||
          c.artistOrBrandName.toLowerCase().includes(query)
      )
    : data.campaigns;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141713]">My Campaigns</h1>
          <p className="text-xs text-[#6B7069] mt-0.5">
            Manage funded music and clipping campaigns, monitor remaining budgets, and export data.
          </p>
        </div>
        <Button asChild size="sm" variant="accent">
          <Link href="/advertiser/campaigns/new">
            <PlusSquare className="h-3.5 w-3.5" />
            Create campaign
          </Link>
        </Button>
      </div>

      {campaigns.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <p className="text-sm font-semibold">No campaigns found</p>
          <Button asChild size="sm" variant="primaryGreen">
            <Link href="/advertiser/campaigns/new">Create your first campaign</Link>
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4">
          {campaigns.map((camp) => (
            <Card key={camp.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0">
                <Image
                  src={camp.coverArtworkUrl}
                  alt={camp.title}
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-[8px] border border-[#E2E5DF] object-cover shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CampaignStatusBadge status={camp.status} />
                    <Badge variant="neutral">
                      {camp.campaignType.replace("_", " ")}
                    </Badge>
                    {camp.isDemo && <Badge variant="demo">Demo</Badge>}
                  </div>
                  <Link
                    href={`/campaigns/${camp.id}`}
                    className="block text-sm font-bold text-[#141713] hover:text-[#244D37] truncate"
                  >
                    {camp.title}
                  </Link>
                  <div className="text-xs text-[#6B7069]">
                    {camp.artistOrBrandName} · {camp.submissionCount} submissions ·{" "}
                    {formatInteger(camp.totalEligibleViews)} eligible views · Deadline{" "}
                    {formatDate(camp.deadlineAt)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 shrink-0">
                <div className="text-right">
                  <div className="text-[11px] text-[#6B7069]">Rate / 1K</div>
                  <div className="font-mono text-xs font-bold tabular-nums">
                    {formatCents(camp.rewardRatePer1kCents)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#6B7069]">Pool Left</div>
                  <div className="font-mono text-xs font-bold tabular-nums text-[#244D37]">
                    {formatCents(getRemainingPoolCents(camp.budget))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button asChild size="sm" variant="outline">
                    <a href={`/api/campaigns/${camp.id}/export`}>
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="primaryGreen">
                    <Link href="/advertiser/analytics">Analytics</Link>
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
