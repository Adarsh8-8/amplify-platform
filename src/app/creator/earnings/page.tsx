import Link from "next/link";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { formatCents, formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CreatorEarningsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getCreatorDashboard(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Earnings</h1>
          <p className="text-xs text-[#6B7069] mt-0.5">
            Immutable creator reward ledger. Demonstration balances are separated from live withdrawable rewards.
          </p>
        </div>
        <Button asChild size="sm" variant="primaryGreen">
          <Link href="/creator/withdrawals">Manage withdrawals</Link>
        </Button>
      </div>

      <div className="grid sm:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Available (Live Withdrawable)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#20864D]">
            {formatCents(data.balance.availableLiveCents)}
          </div>
          <div className="text-[11px] text-[#6B7069] mt-0.5">Verified live earnings</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Demo Balance (Non-Withdrawable)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#494E48]">
            {formatCents(data.balance.availableDemoCents)}
          </div>
          <div className="text-[11px] text-[#6B7069] mt-0.5">Demonstration credits only</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Pending Rewards</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#B7791F]">
            {formatCents(data.balance.pendingCents)}
          </div>
          <div className="text-[11px] text-[#6B7069] mt-0.5">Awaiting final view lock</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#6B7069]">Lifetime Approved</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141713]">
            {formatCents(data.balance.lifetimeApprovedCents)}
          </div>
          <div className="text-[11px] text-[#6B7069] mt-0.5">All-time reward accruals</div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction &amp; Ledger History</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {data.ledger.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#6B7069]">No ledger entries recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Date</th>
                  <th className="py-2 pr-4 font-medium">Description</th>
                  <th className="py-2 pr-4 font-medium">Type</th>
                  <th className="py-2 pr-4 font-medium">Scope</th>
                  <th className="py-2 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DF]">
                {data.ledger.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-[#6B7069]">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-[#141713]">{entry.description}</td>
                    <td className="py-2.5 pr-4 capitalize">{entry.entryType.replace(/_/g, " ")}</td>
                    <td className="py-2.5 pr-4">
                      {entry.isDemo ? <Badge variant="demo">Demo</Badge> : <Badge variant="success">Live</Badge>}
                    </td>
                    <td
                      className={`py-2.5 text-right font-mono font-semibold tabular-nums ${
                        entry.amountCents >= 0 ? "text-[#20864D]" : "text-[#141713]"
                      }`}
                    >
                      {entry.amountCents >= 0 ? "+" : ""}
                      {formatCents(entry.amountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
