import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { CampaignDetailClient } from "@/components/campaigns/campaign-detail-client";

export const dynamic = "force-dynamic";

export default async function CreatorCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const campaign = await repo.getCampaignById(id);

  if (!campaign) {
    notFound();
  }

  const alreadyJoined = await repo.isUserJoinedCampaign(campaign.id, user.id);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/creator/discover"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7069] hover:text-[#141713]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Discover Campaigns
        </Link>
      </div>

      <CampaignDetailClient
        campaign={campaign}
        user={user}
        alreadyJoined={alreadyJoined}
      />
    </div>
  );
}
