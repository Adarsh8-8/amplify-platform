"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import type { PayoutRequest } from "@/types/domain";
import { formatCents, formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

export function WithdrawalsClient({
  availableLiveCents,
  availableDemoCents,
  minPayoutCents,
  livePaymentsEnabled,
  payouts,
}: {
  availableLiveCents: number;
  availableDemoCents: number;
  minPayoutCents: number;
  livePaymentsEnabled: boolean;
  payouts: PayoutRequest[];
}) {
  const router = useRouter();
  const [amountDollars, setAmountDollars] = React.useState(
    (Math.max(minPayoutCents, availableLiveCents) / 100).toFixed(2)
  );
  const [method, setMethod] = React.useState<"test_bank_transfer" | "test_paypal">(
    "test_bank_transfer"
  );
  const [destination, setDestination] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const canWithdraw = availableLiveCents >= minPayoutCents && livePaymentsEnabled;

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    const amountCents = Math.round(Number(amountDollars) * 100);
    try {
      const res = await fetch("/api/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents,
          payoutMethod: method,
          destinationSummary: destination,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Withdrawal request blocked");
      } else {
        setSuccess("Payout request recorded in test-mode queue.");
        router.refresh();
      }
    } catch {
      setError("Network error submitting payout request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Explicit Safeguard Notice */}
      <div className="rounded-[10px] border border-[#ead4aa] bg-[#fcf6e8] p-4 flex items-start gap-3 text-xs text-[#7c5113]">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-semibold">Payout Safeguards &amp; Demo Isolation Active</div>
          <p className="leading-relaxed">
            Demonstration reward balances ({formatCents(availableDemoCents)}) cannot be withdrawn. Live payouts remain disabled until payment provider onboarding, merchant verification, and tax/KYC safeguards are completed.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Request Withdrawal</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRequest} className="space-y-4">
              <div className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#6B7069]">Withdrawable Live Balance</span>
                  <span className="font-mono font-bold tabular-nums text-[#20864D]">
                    {formatCents(availableLiveCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7069]">Minimum Threshold</span>
                  <span className="font-mono tabular-nums">{formatCents(minPayoutCents)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7069]">Payments Mode</span>
                  <span className="font-medium">
                    {livePaymentsEnabled ? "Live Enabled" : "Test Mode Only"}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-amount" className="text-xs font-medium">
                  Amount (USD)
                </label>
                <Input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  min={(minPayoutCents / 100).toFixed(2)}
                  value={amountDollars}
                  onChange={(e) => setAmountDollars(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-method" className="text-xs font-medium">
                  Payout Method
                </label>
                <Select
                  id="pay-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as typeof method)}
                >
                  <option value="test_bank_transfer">Bank Transfer (Test Mode)</option>
                  <option value="test_paypal">PayPal Payout (Test Mode)</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-dest" className="text-xs font-medium">
                  Destination Account Label
                </label>
                <Input
                  id="pay-dest"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Checking ending in 4821"
                />
              </div>

              {error && (
                <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
                  {error}
                </div>
              )}
              {success && (
                <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs text-[#20864D]">
                  {success}
                </div>
              )}

              <Button
                type="submit"
                variant="primaryGreen"
                className="w-full"
                disabled={loading || !canWithdraw}
              >
                {canWithdraw
                  ? loading
                    ? "Submitting..."
                    : "Submit payout request"
                  : "Withdrawal ineligible (Live balance required)"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Withdrawal History</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {payouts.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#6B7069]">No withdrawal requests yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Destination</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Scope</th>
                    <th className="py-2 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E5DF]">
                  {payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 text-[#6B7069]">{formatDateTime(p.createdAt)}</td>
                      <td className="py-2.5 pr-4 font-medium">{p.destinationSummary}</td>
                      <td className="py-2.5 pr-4 capitalize">
                        <Badge variant={p.status === "paid" ? "success" : p.status === "rejected" ? "error" : "warning"}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4">
                        {p.isDemo ? <Badge variant="demo">Demo</Badge> : <Badge variant="neutral">Test</Badge>}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatCents(p.amountCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
