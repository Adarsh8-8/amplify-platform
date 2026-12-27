import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { formatCents, formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdvertiserBillingPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getAdvertiserDashboard(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Billing &amp; Ledger</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Test-mode campaign funding transactions, platform fee deductions, and refund credits.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Total Funded (Test/Demo)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">
            {formatCents(data.metrics.totalFundedCents)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Allocated to Creator Rewards</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#244D37]">
            {formatCents(data.metrics.totalSpentCents)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Unallocated Pool Remaining</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#20864D]">
            {formatCents(data.metrics.remainingBudgetCents)}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Funding Transactions</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
              <tr>
                <th className="py-2 pr-4 font-medium">Date</th>
                <th className="py-2 pr-4 font-medium">Reference</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium text-right">Platform Fee</th>
                <th className="py-2 font-medium text-right">Total Funded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E5DF]">
              {data.paymentTransactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2.5 pr-4 text-[#6B7069]">{formatDateTime(tx.createdAt)}</td>
                  <td className="py-2.5 pr-4 font-mono">{tx.providerReference || tx.id}</td>
                  <td className="py-2.5 pr-4">
                    <Badge variant="demo">{tx.status.replace("_", " ")}</Badge>
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[#6B7069]">
                    {formatCents(tx.platformFeeCents)}
                  </td>
                  <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                    {formatCents(tx.amountCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
