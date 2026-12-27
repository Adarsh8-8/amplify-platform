import {
  isDemoModeAllowed,
  isLivePaymentsEnabled,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
  isYouTubeConfigured,
} from "@/lib/supabase/config";

export interface StartupDiagnostics {
  mode: "supabase" | "demo" | "misconfigured";
  supabaseConfigured: boolean;
  supabaseAdminConfigured: boolean;
  youtubeConfigured: boolean;
  demoModeAllowed: boolean;
  livePaymentsEnabled: boolean;
  errors: string[];
  warnings: string[];
}

const STATIC_DEV_SECRET = "dev-local-only-change-before-production-32bytes";

export function getStartupDiagnostics(): StartupDiagnostics {
  const supabaseConfigured = isSupabaseConfigured();
  const supabaseAdminConfigured = isSupabaseAdminConfigured();
  const youtubeConfigured = isYouTubeConfigured();
  const demoModeAllowed = isDemoModeAllowed();
  const livePaymentsEnabled = isLivePaymentsEnabled();
  const isProdDeploy =
    process.env.VERCEL_ENV === "production" || process.env.DISABLE_DEMO_MODE === "true";

  const errors: string[] = [];
  const warnings: string[] = [];

  if (isProdDeploy && !supabaseConfigured) {
    errors.push(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be configured in production."
    );
  }

  if (
    isProdDeploy &&
    (!process.env.AUTH_SESSION_SECRET ||
      process.env.AUTH_SESSION_SECRET === STATIC_DEV_SECRET ||
      process.env.AUTH_SESSION_SECRET.length < 32)
  ) {
    errors.push(
      "AUTH_SESSION_SECRET must be set to a unique >= 32-character secret in production."
    );
  }

  if (supabaseConfigured && !supabaseAdminConfigured) {
    warnings.push(
      "SUPABASE_SERVICE_ROLE_KEY is missing; server-side registration role assignment and cron YouTube sync require it."
    );
  }

  if (!youtubeConfigured) {
    warnings.push(
      "YOUTUBE_API_KEY is not configured; live YouTube Data API v3 view synchronization is disabled."
    );
  }

  if (!supabaseConfigured && !demoModeAllowed) {
    errors.push(
      "No database configured and Demo Mode is disabled. Configure Supabase environment variables."
    );
  }

  const mode =
    errors.length > 0 ? "misconfigured" : supabaseConfigured ? "supabase" : "demo";

  return {
    mode,
    supabaseConfigured,
    supabaseAdminConfigured,
    youtubeConfigured,
    demoModeAllowed,
    livePaymentsEnabled,
    errors,
    warnings,
  };
}

export function assertRuntimeConfig(): void {
  const diag = getStartupDiagnostics();
  if (diag.errors.length > 0) {
    throw new Error(`Configuration error: ${diag.errors.join(" ")}`);
  }
}
