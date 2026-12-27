import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clearDemoSessionCookie, getSessionUser } from "@/lib/auth/session";
import { getRepository, RepositoryError } from "@/lib/data/repository";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CONTENT_CATEGORIES } from "@/types/domain";

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(400).optional(),
  countryCode: z.string().trim().length(2).optional(),
  preferredCategories: z
    .array(z.enum(CONTENT_CATEGORIES as [string, ...string[]]))
    .optional(),
});

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile update" },
      { status: 400 }
    );
  }

  try {
    const repo = getRepository();
    const updated = await repo.updateProfile(user.id, parsed.data);
    return NextResponse.json({ profile: updated });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update profile" },
      { status }
    );
  }
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const repo = getRepository();
    await repo.deleteAccount(user);

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      await supabase?.auth.signOut();
    }
    await clearDemoSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete account" },
      { status }
    );
  }
}
