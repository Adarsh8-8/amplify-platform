import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { isSupabaseConfigured, isYouTubeConfigured } from "@/lib/supabase/config";
import { DemoEnvironmentBanner } from "@/components/shared/demo-banner";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";
import { MarketplaceBrowser } from "@/components/campaigns/marketplace-browser";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function PublicCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await getSessionUser();
  const { q } = await searchParams;
  const repo = getRepository();
  const campaigns = await repo.listCampaigns({ includeNonPublic: false });

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F6] text-[#141713]">
      <DemoEnvironmentBanner
        supabaseConfigured={isSupabaseConfigured()}
        youtubeConfigured={isYouTubeConfigured()}
      />
      <PublicHeader user={user} />

      <main className="flex-1 mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E5DF] pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#244D37]">
                Campaign Discovery
              </span>
              {repo.kind === "demo" && <Badge variant="demo">Demo Catalog</Badge>}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141713]">
              Music &amp; Clipping Campaigns
            </h1>
            <p className="text-sm text-[#6B7069] mt-1">
              Preview authorized stems, inspect payout rates, and review content requirements before participating.
            </p>
          </div>
        </div>

        <MarketplaceBrowser campaigns={campaigns} basePath="/campaigns" initialQuery={q ?? ""} />
      </main>

      <PublicFooter />
    </div>
  );
}
