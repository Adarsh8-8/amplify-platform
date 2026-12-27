import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { isDemoModeAllowed, isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDemoDb, mutateDemoDb } from "@/lib/data/demo-store";
import { setDemoSessionCookie } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many registration attempts." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid registration input" },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const normalizedEmail = parsed.data.email.toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();
    if (!supabase) {
      return NextResponse.json({ error: "Auth service unavailable" }, { status: 500 });
    }

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${req.nextUrl.origin}/auth/callback`,
        data: {
          display_name: parsed.data.displayName,
        },
      },
    });

    if (error || !data.user) {
      return NextResponse.json({ error: error?.message ?? "Registration failed" }, { status: 400 });
    }

    if (isSupabaseAdminConfigured() && admin) {
      await admin.from("profiles").upsert({
        id: data.user.id,
        email: normalizedEmail,
        display_name: parsed.data.displayName,
        birth_year: parsed.data.birthYear ?? null,
        guardian_consent_at: parsed.data.guardianConsentConfirmed ? now : null,
        terms_accepted_at: now,
        onboarding_completed: false,
        is_demo: false,
      });

      // Server-side role assignment (strictly limited to creator or advertiser)
      await admin.from("user_roles").upsert(
        {
          user_id: data.user.id,
          role: parsed.data.role,
        },
        { onConflict: "user_id,role" }
      );
    }

    return NextResponse.json({
      user: { id: data.user.id, email: normalizedEmail, activeRole: parsed.data.role },
      requiresEmailVerification: !data.session,
      mode: "supabase",
    });
  }

  if (!isDemoModeAllowed()) {
    return NextResponse.json(
      { error: "Registration requires configured Supabase authentication in production." },
      { status: 503 }
    );
  }

  // Demo mode registration (persisted locally)
  const existing = getDemoDb().profiles.find((p) => p.email.toLowerCase() === normalizedEmail);
  if (existing) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
  mutateDemoDb((db) => {
    db.profiles.push({
      id: userId,
      email: normalizedEmail,
      displayName: parsed.data.displayName,
      avatarUrl: null,
      bio: null,
      countryCode: "US",
      birthYear: parsed.data.birthYear ?? null,
      guardianConsentAt: parsed.data.guardianConsentConfirmed ? now : null,
      termsAcceptedAt: now,
      onboardingCompleted: false,
      preferredCategories: [],
      isSuspended: false,
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    });

    db.userRoles.push({
      id: `role-${userId}`,
      userId,
      role: parsed.data.role,
      grantedBy: null,
      createdAt: now,
    });

    db.demoCredentials[normalizedEmail] = parsed.data.password;
  });

  await setDemoSessionCookie(userId, parsed.data.role);

  return NextResponse.json({
    user: { id: userId, email: normalizedEmail, activeRole: parsed.data.role },
    requiresEmailVerification: false,
    mode: "demo",
  });
}
