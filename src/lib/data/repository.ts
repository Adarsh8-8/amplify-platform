import { isDemoModeAllowed, isSupabaseConfigured } from "@/lib/supabase/config";
import { assertRuntimeConfig } from "@/lib/startup/config-check";
import { DemoRepository } from "./demo-repository";
import { SupabaseRepository } from "./supabase-repository";
import {
  getRemainingPoolCents,
  RepositoryError,
  type MarketplaceRepository,
} from "./repository-interface";

const demoRepo = new DemoRepository();
const supabaseRepo = new SupabaseRepository();

/**
 * Returns the active data adapter:
 * - SupabaseRepository when Supabase PostgreSQL is configured (never silently falls back to Demo).
 * - DemoRepository only when Supabase is unconfigured AND Demo Mode is explicitly permitted.
 */
export function getRepository(): MarketplaceRepository {
  assertRuntimeConfig();

  if (isSupabaseConfigured()) {
    return supabaseRepo;
  }

  if (isDemoModeAllowed()) {
    return demoRepo;
  }

  throw new RepositoryError(
    "Database configuration missing and demonstration fallback is disabled.",
    503
  );
}

export { getRemainingPoolCents, RepositoryError };
export type {
  AdminDashboardData,
  AdvertiserDashboardData,
  CampaignListFilters,
  CreateCampaignInput,
  CreatorBalanceSummary,
  CreatorDashboardData,
  MarketplaceRepository,
} from "./repository-interface";
