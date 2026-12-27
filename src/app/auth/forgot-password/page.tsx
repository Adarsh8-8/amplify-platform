"use client";

import * as React from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    setError(null);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setStatus(
        "Supabase Auth is not configured in local Demo Mode. Use the Demo role buttons on Sign In to access demo accounts."
      );
      setLoading(false);
      return;
    }

    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
    });

    if (resetErr) {
      setError(resetErr.message);
    } else {
      setStatus("If an account exists for that email, a password recovery link has been sent.");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8F9F6] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark href="/" />
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Reset password</CardTitle>
            <CardDescription>
              Enter your account email to receive password recovery instructions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="recover-email" className="text-xs font-medium text-[#141713]">
                  Email address
                </label>
                <Input
                  id="recover-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                />
              </div>
              {error && (
                <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
                  {error}
                </div>
              )}
              {status && (
                <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs text-[#20864D]">
                  {status}
                </div>
              )}
              <Button type="submit" variant="primaryGreen" className="w-full" disabled={loading}>
                {loading ? "Sending..." : "Send recovery email"}
              </Button>
            </form>
          </CardContent>
        </Card>
        <p className="text-center text-xs text-[#6B7069]">
          <Link href="/auth/sign-in" className="font-semibold text-[#244D37] hover:underline">
            Return to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
