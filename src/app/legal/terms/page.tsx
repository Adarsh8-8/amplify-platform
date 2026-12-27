import { BRAND_CONFIG } from "@/config/brand";
import { getSessionUser } from "@/lib/auth/session";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const user = await getSessionUser();
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F6] text-[#141713]">
      <PublicHeader user={user} />
      <main className="flex-1 mx-auto max-w-3xl w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="text-xs text-[#6B7069]">Effective Date: December 2026 · {BRAND_CONFIG.legalName}</p>
        <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-6 space-y-4 text-sm leading-relaxed text-[#494E48]">
          <h2 className="text-base font-semibold text-[#141713]">1. Eligibility &amp; Guardian Consent</h2>
          <p>
            Users must be at least 18 years old, or between 13 and 17 with documented parent or legal guardian consent, to participate in campaigns.
          </p>
          <h2 className="text-base font-semibold text-[#141713]">2. Intellectual Property &amp; Authorized Assets</h2>
          <p>
            Advertisers warrant that they own or hold valid synchronization and promotional rights to all audio masters, previews, artwork, and video kits uploaded to {BRAND_CONFIG.name}. Creators receive a limited, revocable license to use campaign assets solely for eligible submissions during the active campaign period.
          </p>
          <h2 className="text-base font-semibold text-[#141713]">3. Advertising Disclosure &amp; Traffic Integrity</h2>
          <p>
            All creator submissions must comply with applicable advertising disclosure laws (e.g., #ad or #sponsored) and platform terms. Artificial view inflation, bots, or duplicate submissions result in immediate reward forfeiture.
          </p>
          <h2 className="text-base font-semibold text-[#141713]">4. No Guaranteed Outcomes</h2>
          <p>
            {BRAND_CONFIG.name} does not guarantee minimum view counts for advertisers or guaranteed earnings for creators.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
