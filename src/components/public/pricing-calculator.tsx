"use client";

import * as React from "react";
import { calculateCampaignBudgetSplit, formatCents } from "@/lib/format";

export function PricingCalculator({ feeBps = 2000 }: { feeBps?: number }) {
  const [fundingDollars, setFundingDollars] = React.useState(2500);
  const split = calculateCampaignBudgetSplit(fundingDollars * 100, feeBps);
  const feePct = (feeBps / 100).toFixed(0);
  const poolPct = (100 - feeBps / 100).toFixed(0);

  return (
    <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-6">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-base font-semibold text-[#141713]">
            Illustrative Campaign Budget Allocation
          </h3>
          <p className="text-xs text-[#6B7069]">
            Adjust total campaign funding to see the exact fee and creator pool split.
          </p>
        </div>
        <span className="rounded-[5px] border border-[#E2E5DF] bg-[#F8F9F6] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#141713]">
          {feePct}% Platform Fee
        </span>
      </div>

      <div className="mb-5">
        <div className="flex items-center justify-between text-xs mb-2">
          <label htmlFor="pricing-funding-range" className="font-medium text-[#494E48]">
            Total Campaign Funding
          </label>
          <span className="font-mono text-sm font-semibold tabular-nums text-[#141713]">
            {formatCents(split.totalFundingCents)}
          </span>
        </div>
        <input
          id="pricing-funding-range"
          type="range"
          min={250}
          max={25000}
          step={250}
          value={fundingDollars}
          onChange={(e) => setFundingDollars(Number(e.target.value))}
          className="w-full accent-[#244D37] cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-[#6B7069] mt-1 font-mono tabular-nums">
          <span>$250</span>
          <span>$10,000</span>
          <span>$25,000</span>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 mb-4">
        <div className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-4">
          <div className="text-xs text-[#6B7069]">Creator Reward Pool ({poolPct}%)</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#244D37]">
            {formatCents(split.rewardPoolCents)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7069]">
            Reserved solely for approved eligible creator views
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-4">
          <div className="text-xs text-[#6B7069]">Platform Commission ({feePct}%)</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#141713]">
            {formatCents(split.platformFeeCents)}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7069]">
            Covers moderation, tracking infrastructure, and payout operations
          </div>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-[#6B7069]">
        Note: Any unallocated creator reward pool remaining after the campaign closes is eligible for refund under our{" "}
        <a href="/legal/refunds" className="underline hover:text-[#141713]">
          Refund Policy
        </a>
        . Illustrative figures do not guarantee view volume or campaign outcomes.
      </p>
    </div>
  );
}
