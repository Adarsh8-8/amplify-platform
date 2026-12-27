import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { CreatorSubmissionsClient } from "@/components/creator/submissions-client";

export const dynamic = "force-dynamic";

export default async function CreatorSubmissionsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getCreatorDashboard(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Submissions</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Monitor moderation status, eligible views, moderator feedback, and resubmissions.
        </p>
      </div>

      <CreatorSubmissionsClient
        submissions={data.submissions}
        campaignsLookup={data.campaignsLookup}
      />
    </div>
  );
}
