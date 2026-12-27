import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function sanitizeRedirectPath(rawNext: string | null): string | null {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return null;
  }
  return rawNext;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type") as EmailOtpType | null;
  const requestedNext = sanitizeRedirectPath(searchParams.get("next"));

  const supabase = await createSupabaseServerClient();
  let authSucceeded = false;

  if (supabase) {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      authSucceeded = !error;
    } else if (tokenHash && otpType) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: otpType,
      });
      authSucceeded = !error;
    }

    if (authSucceeded && !requestedNext) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const [{ data: profile }, { data: roles }] = await Promise.all([
          supabase
            .from("profiles")
            .select("onboarding_completed")
            .eq("id", user.id)
            .maybeSingle(),
          supabase.from("user_roles").select("role").eq("user_id", user.id),
        ]);

        if (profile?.onboarding_completed) {
          const roleList = (roles ?? []).map((r) => r.role as string);
          const target = roleList.includes("admin")
            ? "/admin"
            : roleList.includes("advertiser")
              ? "/advertiser"
              : "/creator";
          return NextResponse.redirect(`${origin}${target}`);
        }
      }
    }
  }

  if ((code || tokenHash) && supabase && !authSucceeded) {
    return NextResponse.redirect(`${origin}/auth/sign-in?error=verification_failed`);
  }

  return NextResponse.redirect(`${origin}${requestedNext ?? "/onboarding"}`);
}
