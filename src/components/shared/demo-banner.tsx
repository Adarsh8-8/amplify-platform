import Link from "next/link";
import { Info } from "lucide-react";

export function DemoEnvironmentBanner({
  supabaseConfigured,
  youtubeConfigured,
}: {
  supabaseConfigured: boolean;
  youtubeConfigured: boolean;
}) {
  if (supabaseConfigured && youtubeConfigured) {
    return null;
  }

  return (
    <div className="border-b border-[#E2E5DF] bg-[#F1F3EE] px-4 py-1.5 text-[11px] text-[#494E48]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Info className="h-3.5 w-3.5 text-[#244D37] shrink-0" />
          <span>
            <strong>Demo &amp; Test Mode:</strong>{" "}
            {!supabaseConfigured
              ? "Running with local persistent demo store & demo accounts (Supabase credentials not configured)."
              : "Connected to Supabase."}
            {!youtubeConfigured ? " YouTube Data API key not set (live view polling paused)." : ""}
            {" "}Payments and payouts are simulated; demonstration balances are non-withdrawable.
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
