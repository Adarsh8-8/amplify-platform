import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { isDemoModeAllowed, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoDb } from "@/lib/data/demo-store";
import { setDemoSessionCookie } from "@/lib/auth/session";
import type { AppRole } from "@/types/domain";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many login attempts. Please wait a minute." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const maybeDemo = body as { demoPreset?: string };
  if (maybeDemo?.demoPreset !== undefined) {
    if (!isDemoModeAllowed()) {
      return NextResponse.json(
        { error: "Demonstration login presets are disabled in live production mode." },
        { status: 403 }
      );
    }

    const presetEmailMap: Record<AppRole, string> = {
      creator: "creator@amplify.demo",
      advertiser: "advertiser@amplify.demo",
      admin: "admin@amplify.demo",
    };

    if (!Object.hasOwn(presetEmailMap, maybeDemo.demoPreset)) {
      return NextResponse.json({ error: "Invalid demo role preset" }, { status: 400 });
    }

    const requestedRole = maybeDemo.demoPreset as AppRole;
    const targetEmail = presetEmailMap[requestedRole];
    const db = getDemoDb();
    const profile = db.profiles.find((p) => p.email === targetEmail);
    if (!profile) {
      return NextResponse.json({ error: "Demo account not found" }, { status: 404 });
    }
    const roles = db.userRoles.filter((r) => r.userId === profile.id).map((r) => r.role);
    const activeRole = roles.includes(requestedRole) ? requestedRole : roles[0] ?? "creator";
    await setDemoSessionCookie(profile.id, activeRole);
    return NextResponse.json({
      user: { id: profile.id, email: profile.email, displayName: profile.displayName, activeRole },
      mode: "demo",
    });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 }
    );
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase client unavailable" }, { status: 500 });
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    if (error || !data.user) {
      return NextResponse.json({ error: error?.message ?? "Invalid credentials" }, { status: 401 });
    }
    const [{ data: profileRow }, { data: roleRows }] = await Promise.all([
      supabase
        .from("profiles")
        .select("is_suspended")
        .eq("id", data.user.id)
        .maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", data.user.id),
    ]);

    if (profileRow?.is_suspended) {
      await supabase.auth.signOut();
      return NextResponse.json({ error: "This account has been suspended." }, { status: 403 });
    }

    const roles = (roleRows ?? []).map((r) => r.role as AppRole);
    const activeRole: AppRole = roles.includes("admin")
      ? "admin"
      : roles.includes("advertiser")
        ? "advertiser"
        : roles[0] ?? "creator";

    return NextResponse.json({
      user: {
        id: data.user.id,
        email: data.user.email,
        activeRole,
      },
      mode: "supabase",
    });
  }

  if (!isDemoModeAllowed()) {
    return NextResponse.json(
      { error: "Authentication service is not configured for production." },
      { status: 503 }
    );
  }

  const db = getDemoDb();
  const normalizedEmail = parsed.data.email.toLowerCase();
  const expectedPassword = db.demoCredentials[normalizedEmail];
  const profile = db.profiles.find((p) => p.email.toLowerCase() === normalizedEmail);

  if (!profile || !expectedPassword || expectedPassword !== parsed.data.password) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }
  if (profile.isSuspended) {
    return NextResponse.json({ error: "This account has been suspended." }, { status: 403 });
  }

  const roles = db.userRoles.filter((r) => r.userId === profile.id).map((r) => r.role);
  const activeRole: AppRole = roles[0] ?? "creator";
  await setDemoSessionCookie(profile.id, activeRole);

  return NextResponse.json({
    user: { id: profile.id, email: profile.email, displayName: profile.displayName, activeRole },
    mode: "demo",
  });
}
