import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { isSupabaseConfigured, isYouTubeConfigured } from "@/lib/supabase/config";
import { DemoEnvironmentBanner } from "@/components/shared/demo-banner";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";
import { CampaignDetailClient } from "@/components/campaigns/campaign-detail-client";

export const dynamic = "force-dynamic";

export default async function PublicCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  const repo = getRepository();
  const campaign = await repo.getCampaignById(id);

  if (!campaign) {
    notFound();
  }

  const alreadyJoined = user ? await repo.isUserJoinedCampaign(campaign.id, user.id) : false;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F6] text-[#141713] overflow-x-hidden">
      <DemoEnvironmentBanner
        supabaseConfigured={isSupabaseConfigured()}
        youtubeConfigured={isYouTubeConfigured()}
      />
      <PublicHeader user={user} />

      <main className="flex-1 mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7069] hover:text-[#141713]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to campaigns
          </Link>
        </div>

        <CampaignDetailClient
          campaign={campaign}
          user={user}
          alreadyJoined={alreadyJoined}
        />
      </main>

      <PublicFooter />
    </div>
  );
}
