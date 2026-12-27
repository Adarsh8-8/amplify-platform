import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { ConnectedAccountsClient } from "@/components/creator/connected-accounts-client";

export const dynamic = "force-dynamic";

export default async function CreatorAccountsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getCreatorDashboard(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Connected Accounts</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Link and verify YouTube or Instagram channels used for campaign submissions.
        </p>
      </div>

      <ConnectedAccountsClient accounts={data.socialAccounts} />
    </div>
  );
}
