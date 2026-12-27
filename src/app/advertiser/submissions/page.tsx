import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { AdvertiserSubmissionsClient } from "@/components/advertiser/advertiser-submissions-client";

export const dynamic = "force-dynamic";

export default async function AdvertiserSubmissionsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getAdvertiserDashboard(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">
          Submission Moderation
        </h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Approve creator videos, verify #ad disclosures, and lock performance rewards.
        </p>
      </div>
      <AdvertiserSubmissionsClient
        submissions={data.submissions}
        campaigns={data.campaigns}
        creatorsLookup={data.creatorsLookup}
      />
    </div>
  );
}
