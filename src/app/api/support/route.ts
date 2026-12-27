import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { supportTicketSchema } from "@/lib/validation";
import { getRepository, RepositoryError } from "@/lib/data/repository";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to submit a support ticket." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const parsed = supportTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid ticket input" },
      { status: 400 }
    );
  }

  try {
    const repo = getRepository();
    const ticket = await repo.createSupportTicket(user.id, parsed.data);
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit support ticket" },
      { status }
    );
  }
}
