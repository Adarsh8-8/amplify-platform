import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { reviewSubmissionSchema } from "@/lib/validation";
import { getRepository, RepositoryError } from "@/lib/data/repository";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user.roles.includes("advertiser") && !user.roles.includes("admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const parsed = reviewSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid review fields" },
      { status: 400 }
    );
  }

  try {
    const repo = getRepository();
    const updated = await repo.reviewSubmission({
      submissionId: id,
      reviewer: user,
      ...parsed.data,
    });
    return NextResponse.json({ submission: updated });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to review submission" },
      { status }
    );
  }
}
