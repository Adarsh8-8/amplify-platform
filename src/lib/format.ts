/**
 * Formatting and deterministic integer-cent financial helpers.
 * All monetary arithmetic uses integer minor currency units (USD cents).
 */

export function formatCents(cents: number, options?: { compact?: boolean }): string {
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  const dollars = safeCents / 100;

  if (options?.compact && Math.abs(dollars) >= 1000) {
    const abs = Math.abs(dollars);
    const sign = dollars < 0 ? "-" : "";
    if (abs >= 1_000_000) {
      const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, "");
      return `${sign}$${val}M`;
    }
    const val = (abs / 1000).toFixed(1).replace(/\.0$/, "");
    return `${sign}$${val}K`;
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs < 1000) return `${sign}${Math.round(abs)}`;
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  return `${sign}${(abs / 1000).toFixed(1).replace(/\.0$/, "")}K`;
}

export function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(value || 0));
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Deterministic reward formula in integer minor currency units:
 * eligibleReward = floor((eligibleViews * ratePer1kCents) / 1000),
 * bounded by minEligibleViews, maxRewardPerSubmissionCents, and remainingPoolCents.
 */
export function calculateEligibleRewardCents(params: {
  eligibleViews: number;
  ratePer1kCents: number;
  minEligibleViews: number;
  maxRewardPerSubmissionCents: number;
  remainingPoolCents: number;
}): {
  qualifies: boolean;
  grossCents: number;
  cappedCents: number;
  payableCents: number;
} {
  const views = Math.max(0, Math.floor(params.eligibleViews));
  if (views < params.minEligibleViews) {
    return { qualifies: false, grossCents: 0, cappedCents: 0, payableCents: 0 };
  }

  const grossCents = Math.floor((views * params.ratePer1kCents) / 1000);
  const cappedCents = Math.min(grossCents, Math.max(0, params.maxRewardPerSubmissionCents));
  const payableCents = Math.min(cappedCents, Math.max(0, params.remainingPoolCents));

  return {
    qualifies: true,
    grossCents,
    cappedCents,
    payableCents,
  };
}

/**
 * Budget split using integer basis points (e.g. 2000 bps = 20%).
 */
export function calculateCampaignBudgetSplit(totalFundingCents: number, platformFeeBps: number): {
  totalFundingCents: number;
  platformFeeCents: number;
  rewardPoolCents: number;
} {
  const safeFunding = Math.max(0, Math.round(totalFundingCents));
  const safeBps = Math.max(0, Math.min(5000, Math.round(platformFeeBps)));
  const platformFeeCents = Math.round((safeFunding * safeBps) / 10000);
  const rewardPoolCents = safeFunding - platformFeeCents;
  return { totalFundingCents: safeFunding, platformFeeCents, rewardPoolCents };
}
