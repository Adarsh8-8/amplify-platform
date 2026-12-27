import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { WithdrawalsClient } from "@/components/creator/withdrawals-client";

export const dynamic = "force-dynamic";

export default async function CreatorWithdrawalsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getCreatorDashboard(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Withdrawals</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Check withdrawal eligibility, minimum payout thresholds, and payout history.
        </p>
      </div>

      <WithdrawalsClient
        availableLiveCents={data.balance.availableLiveCents}
        availableDemoCents={data.balance.availableDemoCents}
        minPayoutCents={data.balance.minPayoutCents}
        livePaymentsEnabled={data.balance.livePaymentsEnabled}
        payouts={data.payouts}
      />
    </div>
  );
}
