import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository, RepositoryError } from "@/lib/data/repository";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in as a creator to join campaigns." }, { status: 401 });
  }
  if (!user.roles.includes("creator") && !user.roles.includes("admin")) {
    return NextResponse.json({ error: "Creator account required to join campaigns." }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const repo = getRepository();
    const participant = await repo.joinCampaign(id, user.id);
    return NextResponse.json({ participant });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not join campaign" },
      { status }
    );
  }
}
