import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { AppRole, SessionUser } from "@/types/domain";
import { isDemoModeAllowed, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoDb } from "@/lib/data/demo-store";

export const DEMO_SESSION_COOKIE = "amplify_demo_session";

interface DemoTokenPayload {
  userId: string;
  activeRole: AppRole;
  exp: number;
}

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString("hex");

function getSecret(): string {
  if (process.env.AUTH_SESSION_SECRET && process.env.AUTH_SESSION_SECRET.length >= 16) {
    return process.env.AUTH_SESSION_SECRET;
  }
  if (!isDemoModeAllowed()) {
    return EPHEMERAL_FALLBACK_SECRET;
  }
  return "dev-local-only-change-before-production-32bytes";
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payloadB64).digest("base64url");
}

export function encodeDemoSession(payload: DemoTokenPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(b64);
  return `${b64}.${sig}`;
}

export function decodeDemoSession(token: string): DemoTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expected = signPayload(b64);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as DemoTokenPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setDemoSessionCookie(userId: string, activeRole: AppRole): Promise<void> {
  if (!isDemoModeAllowed()) {
    throw new Error("Demo sessions are disabled in live production mode.");
  }
  const cookieStore = await cookies();
  const token = encodeDemoSession({
    userId,
    activeRole,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
  cookieStore.set(DEMO_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearDemoSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_SESSION_COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // SECURITY: When Supabase is configured, NEVER fall back to demo session cookies.
    if (!user) return null;

    const [{ data: profile }, { data: rolesRows }, { data: membership }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
      supabase
        .from("organization_memberships")
        .select("organization_id")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle(),
    ]);

    if (profile?.is_suspended) return null;

    const roles = (rolesRows ?? []).map((r) => r.role as AppRole);
    const safeRoles: AppRole[] = roles.length > 0 ? roles : ["creator"];

    return {
      id: user.id,
      email: user.email ?? profile?.email ?? "",
      displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "User",
      roles: safeRoles,
      activeRole: safeRoles[0],
      organizationId: membership?.organization_id ?? null,
      isDemo: Boolean(profile?.is_demo),
      onboardingCompleted: Boolean(profile?.onboarding_completed),
      mode: "supabase",
    };
  }

  if (!isDemoModeAllowed()) {
    return null;
  }

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  if (!rawToken) return null;

  const decoded = decodeDemoSession(rawToken);
  if (!decoded) return null;

  const db = getDemoDb();
  const profile = db.profiles.find((p) => p.id === decoded.userId);
  if (!profile || profile.isSuspended) return null;

  const roles = db.userRoles.filter((r) => r.userId === profile.id).map((r) => r.role);
  const safeRoles: AppRole[] = roles.length > 0 ? roles : ["creator"];
  const activeRole = safeRoles.includes(decoded.activeRole) ? decoded.activeRole : safeRoles[0];
  const membership = db.organizationMemberships.find((m) => m.userId === profile.id);

  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.displayName,
    roles: safeRoles,
    activeRole,
    organizationId: membership?.organizationId ?? null,
    isDemo: profile.isDemo,
    onboardingCompleted: profile.onboardingCompleted,
    mode: "demo",
  };
}

export async function requireSessionUser(allowedRoles?: AppRole[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  if (allowedRoles && !allowedRoles.some((r) => user.roles.includes(r))) {
    throw new Error("FORBIDDEN");
  }
  return user;
}
