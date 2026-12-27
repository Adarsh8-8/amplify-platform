export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http")
  );
}

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Demo Mode is strictly disabled whenever Supabase is configured,
 * DISABLE_DEMO_MODE=true, or running in Vercel Production without explicit ALLOW_DEMO_MODE=true.
 */
export function isDemoModeAllowed(): boolean {
  if (isSupabaseConfigured()) return false;
  if (process.env.DISABLE_DEMO_MODE === "true") return false;
  if (process.env.VERCEL_ENV === "production" && process.env.ALLOW_DEMO_MODE !== "true") {
    return false;
  }
  return true;
}

export function isYouTubeConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY && process.env.YOUTUBE_API_KEY.trim().length > 5);
}

export function isGoogleAuthConfigured(): boolean {
  return isSupabaseConfigured() && process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH === "true";
}

/**
 * Live payments remain strictly disabled unless explicit compliance & webhook keys are enabled.
 */
export function isLivePaymentsEnabled(): boolean {
  return (
    process.env.PAYMENTS_MODE === "live" &&
    process.env.LIVE_PAYMENTS_COMPLIANCE_APPROVED === "true" &&
    Boolean(process.env.STRIPE_SECRET_KEY) &&
    Boolean(process.env.STRIPE_WEBHOOK_SECRET)
  );
}
