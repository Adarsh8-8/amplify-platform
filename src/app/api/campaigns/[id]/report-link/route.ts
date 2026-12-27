import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository, RepositoryError } from "@/lib/data/repository";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  try {
    const repo = getRepository();
    const link = await repo.createReportLink(id, user);
    return NextResponse.json({ link });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create report link" },
      { status }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const linkId = searchParams.get("linkId");
  if (!linkId) return NextResponse.json({ error: "linkId is required" }, { status: 400 });

  try {
    const repo = getRepository();
    await repo.revokeReportLink(id, linkId, user);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to revoke report link" },
      { status }
    );
  }
}
