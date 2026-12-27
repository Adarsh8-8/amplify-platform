"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BRAND_CONFIG } from "@/config/brand";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { AppRole } from "@/types/domain";

export function SignInForm({
  googleEnabled,
  demoMode,
  nextUrl,
}: {
  googleEnabled: boolean;
  demoMode: boolean;
  nextUrl?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const routeByRole = (role: AppRole) => {
    if (nextUrl && nextUrl.startsWith("/")) {
      router.push(nextUrl);
      router.refresh();
      return;
    }
    const target = role === "admin" ? "/admin" : role === "advertiser" ? "/advertiser" : "/creator";
    router.push(target);
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: { activeRole: AppRole };
      };
      if (!res.ok || !data.user) {
        setError(data.error || "Sign in failed");
      } else {
        routeByRole(data.user.activeRole);
      }
    } catch {
      setError("Network error during sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoPreset = async (role: AppRole) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoPreset: role }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: { activeRole: AppRole };
      };
      if (!res.ok || !data.user) {
        setError(data.error || "Could not start demo session");
      } else {
        routeByRole(data.user.activeRole);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="signin-email" className="text-xs font-medium text-[#141713]">
            Email address
          </label>
          <Input
            id="signin-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@label.com"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="signin-password" className="text-xs font-medium text-[#141713]">
              Password
            </label>
            <Link
              href="/auth/forgot-password"
              className="text-[11px] font-medium text-[#244D37] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="signin-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>

        {error && (
          <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
            {error}
          </div>
        )}

        <Button type="submit" variant="primaryGreen" className="w-full" disabled={loading}>
          {loading ? "Signing in..." : `Sign in to ${BRAND_CONFIG.name}`}
        </Button>
      </form>

      {googleEnabled && (
        <Button type="button" variant="outline" className="w-full" onClick={handleGoogleSignIn}>
          Continue with Google
        </Button>
      )}

      {demoMode && (
        <div className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#141713]">Demo Environment Access</span>
            <Badge variant="demo">Local Demo</Badge>
          </div>
          <p className="text-[11px] text-[#6B7069] leading-relaxed">
            Supabase credentials are not configured. Enter directly into a pre-seeded demonstration workspace:
          </p>
          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => handleDemoPreset("creator")}
            >
              Creator
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => handleDemoPreset("advertiser")}
            >
              Advertiser
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => handleDemoPreset("admin")}
            >
              Admin
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
