import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { payoutRequestSchema } from "@/lib/validation";
import { getRepository, RepositoryError } from "@/lib/data/repository";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = checkRateLimit(`payout:${user.id}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many withdrawal attempts." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const parsed = payoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payout request" },
      { status: 400 }
    );
  }

  try {
    const repo = getRepository();
    const payout = await repo.requestPayout({
      creatorId: user.id,
      ...parsed.data,
    });
    return NextResponse.json({ payout }, { status: 201 });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payout request rejected" },
      { status }
    );
  }
}
