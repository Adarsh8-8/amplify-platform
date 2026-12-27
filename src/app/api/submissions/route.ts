import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { submitVideoSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getRepository, RepositoryError } from "@/lib/data/repository";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!user.roles.includes("creator") && !user.roles.includes("admin")) {
    return NextResponse.json(
      { error: "Only creator accounts can submit promotional videos." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(`submit:${user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Submission rate limit exceeded. Wait a moment." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const parsed = submitVideoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid submission input" },
      { status: 400 }
    );
  }

  try {
    const repo = getRepository();
    const submission = await repo.submitVideo({
      campaignId: parsed.data.campaignId,
      creatorId: user.id,
      videoUrl: parsed.data.videoUrl,
      captionSnapshot: parsed.data.captionSnapshot,
      resubmissionOf: parsed.data.resubmissionOf,
      isDemoUser: user.isDemo,
    });
    return NextResponse.json({ submission }, { status: 201 });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Submission failed" },
      { status }
    );
  }
}
