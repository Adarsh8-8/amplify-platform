"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function SignUpForm({
  defaultRole = "creator",
  googleEnabled,
}: {
  defaultRole?: "creator" | "advertiser";
  googleEnabled: boolean;
}) {
  const router = useRouter();
  const [role, setRole] = React.useState<"creator" | "advertiser">(defaultRole);
  const [displayName, setDisplayName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [birthYear, setBirthYear] = React.useState("1999");
  const [guardianConsentConfirmed, setGuardianConsentConfirmed] = React.useState(false);
  const [acceptTerms, setAcceptTerms] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [verifyMessage, setVerifyMessage] = React.useState<string | null>(null);

  const parsedYear = Number(birthYear);
  const age = Number.isFinite(parsedYear) ? new Date().getFullYear() - parsedYear : 25;
  const needsGuardianConsent = age >= 13 && age < 18;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setVerifyMessage(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          email,
          password,
          role,
          birthYear: Number.isFinite(parsedYear) ? parsedYear : undefined,
          guardianConsentConfirmed: needsGuardianConsent ? guardianConsentConfirmed : undefined,
          acceptTerms,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        requiresEmailVerification?: boolean;
      };

      if (!res.ok) {
        setError(data.error || "Registration failed");
      } else if (data.requiresEmailVerification) {
        setVerifyMessage(
          "Verification email sent. Confirm your email address, then sign in to complete onboarding."
        );
      } else {
        router.push("/onboarding");
        router.refresh();
      }
    } catch {
      setError("Network error during registration.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-[#141713]">Account type</span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setRole("creator")}
            className={cn(
              "rounded-[8px] border p-3 text-left transition-colors cursor-pointer",
              role === "creator"
                ? "border-[#244D37] bg-[#F1F6EE]"
                : "border-[#E2E5DF] bg-white hover:bg-[#F8F9F6]"
            )}
          >
            <div className="text-xs font-semibold text-[#141713]">Creator</div>
            <div className="text-[11px] text-[#6B7069] mt-0.5">
              Publish edits &amp; earn rewards
            </div>
          </button>
          <button
            type="button"
            onClick={() => setRole("advertiser")}
            className={cn(
              "rounded-[8px] border p-3 text-left transition-colors cursor-pointer",
              role === "advertiser"
                ? "border-[#244D37] bg-[#F1F6EE]"
                : "border-[#E2E5DF] bg-white hover:bg-[#F8F9F6]"
            )}
          >
            <div className="text-xs font-semibold text-[#141713]">Artist or Advertiser</div>
            <div className="text-[11px] text-[#6B7069] mt-0.5">
              Fund &amp; manage campaigns
            </div>
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="signup-name" className="text-xs font-medium text-[#141713]">
          {role === "advertiser" ? "Your full name" : "Display name"}
        </label>
        <Input
          id="signup-name"
          required
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder={role === "advertiser" ? "Claire Sutton" : "Devon Mercer"}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="signup-email" className="text-xs font-medium text-[#141713]">
          Email address
        </label>
        <Input
          id="signup-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@domain.com"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="signup-password" className="text-xs font-medium text-[#141713]">
            Password
          </label>
          <Input
            id="signup-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 characters"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="signup-birthyear" className="text-xs font-medium text-[#141713]">
            Birth year
          </label>
          <Input
            id="signup-birthyear"
            type="number"
            min={1920}
            max={2020}
            required
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
          />
        </div>
      </div>

      {needsGuardianConsent && (
        <div className="rounded-[6px] border border-[#ead4aa] bg-[#fcf6e8] p-3 text-xs text-[#7c5113]">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={guardianConsentConfirmed}
              onChange={(e) => setGuardianConsentConfirmed(e.target.checked)}
              className="mt-0.5 accent-[#244D37]"
            />
            <span>
              I confirm that a parent or legal guardian has reviewed the Terms of Service and consents to my participation (required for ages 13–17).
            </span>
          </label>
        </div>
      )}

      <label className="flex items-start gap-2 text-xs text-[#494E48] cursor-pointer">
        <input
          type="checkbox"
          checked={acceptTerms}
          onChange={(e) => setAcceptTerms(e.target.checked)}
          className="mt-0.5 accent-[#244D37]"
        />
        <span>
          I accept the{" "}
          <Link href="/legal/terms" className="underline text-[#141713]">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" className="underline text-[#141713]">
            Privacy Policy
          </Link>
          .
        </span>
      </label>

      {error && (
        <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
          {error}
        </div>
      )}

      {verifyMessage && (
        <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs text-[#20864D]">
          {verifyMessage}
        </div>
      )}

      <Button type="submit" variant="accent" className="w-full" disabled={loading}>
        {loading ? "Creating account..." : "Create account"}
      </Button>

      {googleEnabled && (
        <Button type="button" variant="outline" className="w-full" onClick={handleGoogleSignUp}>
          Continue with Google
        </Button>
      )}
    </form>
  );
}
