import { BRAND_CONFIG } from "@/config/brand";
import { getSessionUser } from "@/lib/auth/session";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const user = await getSessionUser();
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F6] text-[#141713]">
      <PublicHeader user={user} />
      <main className="flex-1 mx-auto max-w-3xl w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="text-xs text-[#6B7069]">Effective Date: December 2026 · {BRAND_CONFIG.legalName}</p>
        <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-6 space-y-4 text-sm leading-relaxed text-[#494E48]">
          <p>
            {BRAND_CONFIG.name} collects only the account, organization, connected social handle, and submission metadata necessary to verify campaign eligibility, calculate performance rewards, and maintain financial auditability.
          </p>
          <h2 className="text-base font-semibold text-[#141713]">1. Data Isolation &amp; Access Control</h2>
          <p>
            Creator earnings, ledger entries, and withdrawal details are strictly scoped to the owning creator account and authorized financial compliance administrators via database Row Level Security.
          </p>
          <h2 className="text-base font-semibold text-[#141713]">2. Third-Party Platform APIs</h2>
          <p>
            Public video metrics retrieved through authorized platform integrations (such as YouTube Data API v3) are used solely for campaign performance snapshots and fraud detection.
          </p>
          <h2 className="text-base font-semibold text-[#141713]">3. Account Deletion &amp; Data Rights</h2>
          <p>
            Users may permanently deactivate and redact personal profile information from Settings at any time, subject to statutory financial ledger retention obligations.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
