import { BRAND_CONFIG } from "@/config/brand";
import { getSessionUser } from "@/lib/auth/session";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";
import { SupportTicketForm } from "@/components/public/support-form";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F6] text-[#141713]">
      <PublicHeader user={user} />

      <main className="flex-1 mx-auto max-w-5xl w-full px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#244D37]">
              Contact
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Get in touch with {BRAND_CONFIG.name}</h1>
            <p className="text-sm text-[#6B7069] leading-relaxed">
              For label partnerships, organization verification, rights inquiries, or creator payout support, reach our operations desk directly.
            </p>
            <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-4 space-y-2 text-xs">
              <div>
                <div className="text-[#6B7069]">Support &amp; Disputes</div>
                <div className="font-mono font-medium text-[#141713]">{BRAND_CONFIG.supportEmail}</div>
              </div>
              <div>
                <div className="text-[#6B7069]">Press &amp; Label Partnerships</div>
                <div className="font-mono font-medium text-[#141713]">{BRAND_CONFIG.pressEmail}</div>
              </div>
              <div>
                <div className="text-[#6B7069]">Corporate Entity</div>
                <div className="font-medium text-[#141713]">{BRAND_CONFIG.legalName}</div>
              </div>
            </div>
          </div>

          <div className="md:col-span-7">
            <SupportTicketForm isAuthenticated={Boolean(user)} />
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
