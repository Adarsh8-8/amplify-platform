import { getRepository } from "@/lib/data/repository";
import { MarketplaceBrowser } from "@/components/campaigns/marketplace-browser";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function CreatorDiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const repo = getRepository();
  const campaigns = await repo.listCampaigns({ includeNonPublic: false });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#141713]">
              Discover Campaigns
            </h1>
            {repo.kind === "demo" && <Badge variant="demo">Demo Catalog</Badge>}
          </div>
          <p className="text-xs text-[#6B7069] mt-0.5">
            Preview authorized music stems, check reward caps, and join eligible briefs.
          </p>
        </div>
      </div>

      <MarketplaceBrowser
        campaigns={campaigns}
        basePath="/creator/campaigns"
        initialQuery={q ?? ""}
      />
    </div>
  );
}
