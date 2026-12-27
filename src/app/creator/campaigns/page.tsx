import Link from "next/link";
import Image from "next/image";
import { getSessionUser } from "@/lib/auth/session";
import { getRemainingPoolCents, getRepository } from "@/lib/data/repository";
import { formatCents, formatDate } from "@/lib/format";
import { Badge, CampaignStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CreatorMyCampaignsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getCreatorDashboard(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141713]">My Campaigns</h1>
          <p className="text-xs text-[#6B7069] mt-0.5">
            Campaigns you have joined and unlocked authorized assets for.
          </p>
        </div>
        <Button asChild size="sm" variant="accent">
          <Link href="/creator/discover">Browse more briefs</Link>
        </Button>
      </div>

      {data.myCampaigns.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-[#141713]">No joined campaigns yet</p>
          <p className="text-xs text-[#6B7069]">
            Explore active music and clipping campaigns to join your first brief.
          </p>
          <Button asChild size="sm" variant="primaryGreen">
            <Link href="/creator/discover">Discover campaigns</Link>
          </Button>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.myCampaigns.map((camp) => {
            const subCount = data.submissions.filter((s) => s.campaignId === camp.id).length;
            return (
              <Card key={camp.id} className="overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="relative aspect-[16/9] bg-[#141713] border-b border-[#E2E5DF]">
                    <Image
                      src={camp.coverArtworkUrl}
                      alt={camp.title}
                      fill
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute top-2.5 right-2.5">
                      <CampaignStatusBadge status={camp.status} />
                    </div>
                  </div>
                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#244D37]">
                        {camp.artistOrBrandName}
                      </span>
                      {camp.isDemo && <Badge variant="demo">Demo</Badge>}
                    </div>
                    <h2 className="text-sm font-bold text-[#141713] truncate">{camp.title}</h2>
                    <div className="grid grid-cols-2 gap-2 text-xs rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-2.5">
                      <div>
                        <div className="text-[10px] text-[#6B7069]">Rate / 1K</div>
                        <div className="font-mono font-bold tabular-nums">
                          {formatCents(camp.rewardRatePer1kCents)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#6B7069]">Pool left</div>
                        <div className="font-mono font-bold tabular-nums text-[#244D37]">
                          {formatCents(getRemainingPoolCents(camp.budget))}
                        </div>
                      </div>
                    </div>
                    <div className="text-[11px] text-[#6B7069]">
                      Deadline {formatDate(camp.deadlineAt)} · {subCount} submission(s)
                    </div>
                  </div>
                </div>
                <div className="px-4 py-3 border-t border-[#E2E5DF] bg-[#F8F9F6] flex items-center justify-between">
                  <Link
                    href={`/creator/campaigns/${camp.id}`}
                    className="text-xs font-semibold text-[#141713] hover:text-[#244D37]"
                  >
                    Open brief &amp; submit →
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
