import { getSessionUser } from "@/lib/auth/session";
import {
  isGoogleAuthConfigured,
  isLivePaymentsEnabled,
  isSupabaseConfigured,
  isYouTubeConfigured,
} from "@/lib/supabase/config";
import { BRAND_CONFIG } from "@/config/brand";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";
import { SupportTicketForm } from "@/components/public/support-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function HelpCenterPage() {
  const user = await getSessionUser();

  const integrations = [
    {
      name: "Supabase PostgreSQL & Auth",
      ready: isSupabaseConfigured(),
      envVars: "NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY",
      note: "When unset, the app runs in local Demo Mode using persistent storage in .demo-data/db.json.",
    },
    {
      name: "YouTube Data API v3",
      ready: isYouTubeConfigured(),
      envVars: "YOUTUBE_API_KEY",
      note: "Used for read-only public video view counts and channel verification. Never fabricates live API stats when missing.",
    },
    {
      name: "Google OAuth Sign-In",
      ready: isGoogleAuthConfigured(),
      envVars: "NEXT_PUBLIC_ENABLE_GOOGLE_AUTH=true",
      note: "Requires Google OAuth configured inside your Supabase Authentication Providers dashboard.",
    },
    {
      name: "Payment Provider (Live Payouts)",
      ready: isLivePaymentsEnabled(),
      envVars: "PAYMENTS_MODE=live, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET",
      note: "Test-mode only until merchant verification, KYC, and legal approvals are completed.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F6] text-[#141713]">
      <PublicHeader user={user} />

      <main className="flex-1 mx-auto max-w-5xl w-full px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#244D37]">
            Help Center
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {BRAND_CONFIG.name} Documentation &amp; Integration Status
          </h1>
          <p className="mt-2 text-sm text-[#6B7069]">
            Guides for creators, artists, labels, and local environment setup.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Live Environment &amp; API Configuration</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E5DF]">
            {integrations.map((item) => (
              <div key={item.name} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#141713]">{item.name}</div>
                  <div className="text-xs text-[#6B7069] mt-0.5">{item.note}</div>
                  <div className="mt-1 font-mono text-[11px] text-[#494E48]">Required: {item.envVars}</div>
                </div>
                <Badge variant={item.ready ? "success" : "warning"}>
                  {item.ready ? "Configured" : "Demo / Test Mode"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Frequently Asked Questions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs text-[#494E48]">
              <div>
                <h3 className="font-semibold text-[#141713]">How are eligible views calculated?</h3>
                <p className="mt-1 leading-relaxed">
                  Only views recorded after submission approval within the active campaign window—and passing engagement-velocity anomaly checks—count toward rewards.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#141713]">Can demonstration balances be withdrawn?</h3>
                <p className="mt-1 leading-relaxed">
                  No. Demonstration rewards and test-mode ledger entries are strictly isolated and blocked from real withdrawals.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#141713]">Why must creators include #ad or #sponsored?</h3>
                <p className="mt-1 leading-relaxed">
                  Paid music promotion requires clear material-connection disclosure under FTC and international advertising standards.
                </p>
              </div>
            </CardContent>
          </Card>

          <SupportTicketForm isAuthenticated={Boolean(user)} />
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
