import Link from "next/link";
import { Info } from "lucide-react";

export function DemoEnvironmentBanner({
  supabaseConfigured,
  youtubeConfigured,
  livePaymentsEnabled = false,
}: {
  supabaseConfigured: boolean;
  youtubeConfigured: boolean;
  livePaymentsEnabled?: boolean;
}) {
  if (livePaymentsEnabled && supabaseConfigured && youtubeConfigured) {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Test preview notice"
      className="border-b border-[#E2E5DF] bg-[#F1F3EE] px-4 py-2 text-[11px] text-[#141713]"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Info className="h-3.5 w-3.5 text-[#244D37] shrink-0" />
          <span>
            <strong className="font-semibold text-[#244D37]">
              Test preview: no real payments or campaigns.
            </strong>{" "}
            {!supabaseConfigured
              ? "Local demo storage active (Supabase not connected)."
              : "Connected to staging database with test-mode balances only."}
            {!youtubeConfigured ? " YouTube Data API key not configured." : ""}
          </span>
        </div>
        <Link
          href="/help"
          className="font-medium text-[#244D37] underline underline-offset-2 hover:text-[#141713] shrink-0"
        >
          Integration status
        </Link>
      </div>
    </div>
  );
}
