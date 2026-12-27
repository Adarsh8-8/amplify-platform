"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/types/domain";

export function PublicHeader({ user }: { user: SessionUser | null }) {
  const [open, setOpen] = React.useState(false);

  const dashboardHref = user
    ? user.activeRole === "admin"
      ? "/admin"
      : user.activeRole === "advertiser"
        ? "/advertiser"
        : "/creator"
    : null;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E5DF] bg-[#F8F9F6]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <BrandMark href="/" />
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-[#494E48]">
            <Link href="/#for-creators" className="hover:text-[#141713] transition-colors">
              For Creators
            </Link>
            <Link href="/#for-artists" className="hover:text-[#141713] transition-colors">
              For Artists &amp; Labels
            </Link>
            <Link href="/campaigns" className="hover:text-[#141713] transition-colors">
              Campaigns
            </Link>
            <Link href="/#how-it-works" className="hover:text-[#141713] transition-colors">
              How It Works
            </Link>
            <Link href="/#pricing" className="hover:text-[#141713] transition-colors">
              Pricing
            </Link>
          </nav>
        </div>

        <div className="hidden lg:flex items-center gap-3">
          {user && dashboardHref ? (
            <Button asChild variant="primaryGreen" size="sm">
              <Link href={dashboardHref}>Open {user.activeRole} dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/auth/sign-in">Sign In</Link>
              </Button>
              <Button asChild variant="accent" size="sm">
                <Link href="/auth/sign-up">Get Started</Link>
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-[#E2E5DF] bg-white text-[#141713]"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden border-t border-[#E2E5DF] bg-white px-4 py-4 space-y-3">
          <nav className="flex flex-col gap-2 text-sm font-medium text-[#141713]">
            <Link href="/#for-creators" onClick={() => setOpen(false)} className="py-1.5">
              For Creators
            </Link>
            <Link href="/#for-artists" onClick={() => setOpen(false)} className="py-1.5">
              For Artists &amp; Labels
            </Link>
            <Link href="/campaigns" onClick={() => setOpen(false)} className="py-1.5">
              Campaigns
            </Link>
            <Link href="/#how-it-works" onClick={() => setOpen(false)} className="py-1.5">
              How It Works
            </Link>
            <Link href="/#pricing" onClick={() => setOpen(false)} className="py-1.5">
              Pricing
            </Link>
          </nav>
          <div className="pt-2 border-t border-[#E2E5DF] flex flex-col gap-2">
            {user && dashboardHref ? (
              <Button asChild variant="primaryGreen">
                <Link href={dashboardHref} onClick={() => setOpen(false)}>
                  Open Dashboard
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline">
                  <Link href="/auth/sign-in" onClick={() => setOpen(false)}>
                    Sign In
                  </Link>
                </Button>
                <Button asChild variant="accent">
                  <Link href="/auth/sign-up" onClick={() => setOpen(false)}>
                    Get Started
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
