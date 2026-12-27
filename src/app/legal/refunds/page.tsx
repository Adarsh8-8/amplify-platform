import { BRAND_CONFIG } from "@/config/brand";
import { getSessionUser } from "@/lib/auth/session";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";

export const dynamic = "force-dynamic";

export default async function RefundsPage() {
  const user = await getSessionUser();
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F6] text-[#141713]">
      <PublicHeader user={user} />
      <main className="flex-1 mx-auto max-w-3xl w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Refund Policy</h1>
        <p className="text-xs text-[#6B7069]">Effective Date: December 2026 · {BRAND_CONFIG.legalName}</p>
        <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-6 space-y-4 text-sm leading-relaxed text-[#494E48]">
          <h2 className="text-base font-semibold text-[#141713]">1. Unallocated Reward Pool Refunds</h2>
          <p>
            When a campaign reaches its deadline or is closed by an advertiser, any unreserved and unpaid funds remaining in the creator reward pool are eligible for a refund back to the funding organization upon reconciliation.
          </p>
          <h2 className="text-base font-semibold text-[#141713]">2. Platform Commission</h2>
          <p>
            Platform commission fees apply to campaign launch, moderation, and infrastructure provisioning. Rejected campaigns that never enter the active marketplace receive a full refund including platform fees.
          </p>
          <h2 className="text-base font-semibold text-[#141713]">3. Test &amp; Demonstration Mode</h2>
          <p>
            While running in demonstration or payment test mode, no real monetary charges are settled and no real refunds or withdrawals are processed.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
