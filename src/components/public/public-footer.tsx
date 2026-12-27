import Link from "next/link";
import { BRAND_CONFIG } from "@/config/brand";
import { BrandMark } from "@/components/shared/brand-mark";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#222921] bg-[#101410] text-[#D7DBD4]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-8 pb-10 border-b border-[#222921]">
          <div className="col-span-2 space-y-3">
            <BrandMark href="/" dark />
            <p className="text-xs leading-relaxed text-[#9DA39A] max-w-xs">
              {BRAND_CONFIG.tagline} Built for rights-cleared music promotion, transparent campaign budgets, and verified creator attribution.
            </p>
            <p className="text-[11px] text-[#7A8177]">
              {BRAND_CONFIG.legalName}
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-[#F8F9F6]">Product</div>
            <ul className="space-y-2 text-[#9DA39A]">
              <li><Link href="/campaigns" className="hover:text-[#C7F36B]">Campaign Marketplace</Link></li>
              <li><Link href="/#how-it-works" className="hover:text-[#C7F36B]">How It Works</Link></li>
              <li><Link href="/#pricing" className="hover:text-[#C7F36B]">Pricing &amp; Commission</Link></li>
              <li><Link href="/help" className="hover:text-[#C7F36B]">Help Center</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-[#F8F9F6]">Creators</div>
            <ul className="space-y-2 text-[#9DA39A]">
              <li><Link href="/#for-creators" className="hover:text-[#C7F36B]">Creator Overview</Link></li>
              <li><Link href="/auth/sign-up?role=creator" className="hover:text-[#C7F36B]">Join as Creator</Link></li>
              <li><Link href="/creator/discover" className="hover:text-[#C7F36B]">Discover Campaigns</Link></li>
              <li><Link href="/creator/earnings" className="hover:text-[#C7F36B]">Earnings &amp; Payouts</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-[#F8F9F6]">Advertisers</div>
            <ul className="space-y-2 text-[#9DA39A]">
              <li><Link href="/#for-artists" className="hover:text-[#C7F36B]">For Artists &amp; Labels</Link></li>
              <li><Link href="/auth/sign-up?role=advertiser" className="hover:text-[#C7F36B]">Launch a Campaign</Link></li>
              <li><Link href="/advertiser" className="hover:text-[#C7F36B]">Advertiser Console</Link></li>
              <li><Link href="/contact" className="hover:text-[#C7F36B]">Label Inquiries</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-semibold text-[#F8F9F6]">Company &amp; Legal</div>
            <ul className="space-y-2 text-[#9DA39A]">
              <li><Link href="/contact" className="hover:text-[#C7F36B]">Contact</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[#C7F36B]">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="hover:text-[#C7F36B]">Terms of Service</Link></li>
              <li><Link href="/legal/refunds" className="hover:text-[#C7F36B]">Refund Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[11px] text-[#7A8177]">
          <p>
            © {new Date().getFullYear()} {BRAND_CONFIG.legalName}. Demonstration campaigns shown on this site use fictional artists and illustrative budgets.
          </p>
          <div className="flex items-center gap-4">
            <a href={BRAND_CONFIG.socialLinks.youtube} target="_blank" rel="noreferrer" className="hover:text-[#F8F9F6]">
              YouTube
            </a>
            <a href={BRAND_CONFIG.socialLinks.instagram} target="_blank" rel="noreferrer" className="hover:text-[#F8F9F6]">
              Instagram
            </a>
            <a href={BRAND_CONFIG.socialLinks.x} target="_blank" rel="noreferrer" className="hover:text-[#F8F9F6]">
              X
            </a>
            <a href={BRAND_CONFIG.socialLinks.linkedin} target="_blank" rel="noreferrer" className="hover:text-[#F8F9F6]">
              LinkedIn
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
