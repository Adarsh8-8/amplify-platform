import { getRepository } from "@/lib/data/repository";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { CampaignWizard } from "@/components/advertiser/campaign-wizard";

export const dynamic = "force-dynamic";

export default async function NewCampaignPage() {
  const repo = getRepository();
  const settings = await repo.getPlatformSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Create Campaign</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Configure campaign type, creative brief, budget allocation, and moderation submission.
        </p>
      </div>
      <CampaignWizard
        feeBps={settings.platformFeeBps}
        storageUploadEnabled={isSupabaseConfigured()}
      />
    </div>
  );
}
