import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { advertiserOnboardingSchema, creatorOnboardingSchema } from "@/lib/validation";
import { getRepository, RepositoryError } from "@/lib/data/repository";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  try {
    const repo = getRepository();

    if (user.activeRole === "advertiser") {
      const parsed = advertiserOnboardingSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid onboarding fields" },
          { status: 400 }
        );
      }
      const res = await repo.completeOnboarding(user, {
        role: "advertiser",
        ...parsed.data,
      });
      return NextResponse.json({ ok: true, ...res });
    }

    const parsed = creatorOnboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid creator onboarding details" },
        { status: 400 }
      );
    }
    const res = await repo.completeOnboarding(user, {
      role: "creator",
      ...parsed.data,
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to complete onboarding" },
      { status }
    );
  }
}
