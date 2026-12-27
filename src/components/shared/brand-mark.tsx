import Link from "next/link";
import { BRAND_CONFIG } from "@/config/brand";
import { cn } from "@/lib/utils";

export function BrandMark({
  href = "/",
  dark = false,
  compact = false,
  className,
}: {
  href?: string;
  dark?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 font-semibold tracking-tight select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244D37] rounded-[6px]",
        dark ? "text-[#F8F9F6]" : "text-[#141713]",
        className
      )}
    >
      <span
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-[6px] border",
          dark
            ? "border-[#2a3329] bg-[#1b221b] text-[#C7F36B]"
            : "border-[#141713] bg-[#141713] text-[#C7F36B]"
        )}
        aria-hidden="true"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <rect x="2" y="7" width="2.2" height="7" rx="0.8" fill="currentColor" />
          <rect x="6.9" y="2" width="2.2" height="12" rx="0.8" fill="currentColor" />
          <rect x="11.8" y="4.5" width="2.2" height="9.5" rx="0.8" fill="currentColor" opacity="0.8" />
        </svg>
      </span>
      {!compact && (
        <span className="font-[family-name:var(--font-manrope)] text-[15px] font-bold tracking-[0.04em]">
          {BRAND_CONFIG.name}
        </span>
      )}
    </Link>
  );
}
