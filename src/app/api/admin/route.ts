import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository, RepositoryError } from "@/lib/data/repository";

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("moderate_campaign"),
    campaignId: z.string(),
    decision: z.enum(["active", "rejected", "paused"]),
    notes: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal("verify_organization"),
    organizationId: z.string(),
    status: z.enum(["verified", "rejected", "pending"]),
    notes: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal("toggle_user_suspension"),
    userId: z.string(),
    suspended: z.boolean(),
  }),
  z.object({
    action: z.literal("update_commission"),
    platformFeeBps: z.number().int().min(0).max(5000),
    minPayoutCents: z.number().int().min(500).max(100000),
  }),
  z.object({
    action: z.literal("resolve_ticket"),
    ticketId: z.string(),
    status: z.enum(["in_progress", "resolved", "closed"]),
    resolutionNote: z.string().max(500).optional(),
  }),
  z.object({
    action: z.literal("process_payout"),
    payoutId: z.string(),
    decision: z.enum(["approved", "paid", "rejected"]),
    reason: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal("issue_refund"),
    campaignId: z.string(),
    amountCents: z.number().int().min(100),
    reason: z.string().min(4).max(400),
  }),
]);

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user.roles.includes("admin")) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = adminActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid admin action payload" },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  try {
    const repo = getRepository();

    if (payload.action === "moderate_campaign") {
      const camp = await repo.moderateCampaign({
        campaignId: payload.campaignId,
        admin: user,
        decision: payload.decision,
        notes: payload.notes,
      });
      return NextResponse.json({ campaign: camp });
    }

    if (payload.action === "verify_organization") {
      const result = await repo.verifyOrganization({
        organizationId: payload.organizationId,
        admin: user,
        status: payload.status,
        notes: payload.notes,
      });
      return NextResponse.json({ result });
    }

    if (payload.action === "toggle_user_suspension") {
      const result = await repo.toggleUserSuspension({
        userId: payload.userId,
        admin: user,
        suspended: payload.suspended,
      });
      return NextResponse.json({ result });
    }

    if (payload.action === "update_commission") {
      const result = await repo.updatePlatformSettings({
        admin: user,
        platformFeeBps: payload.platformFeeBps,
        minPayoutCents: payload.minPayoutCents,
      });
      return NextResponse.json({ result });
    }

    if (payload.action === "resolve_ticket") {
      const result = await repo.resolveSupportTicket({
        ticketId: payload.ticketId,
        admin: user,
        status: payload.status,
        resolutionNote: payload.resolutionNote,
      });
      return NextResponse.json({ result });
    }

    if (payload.action === "process_payout") {
      const result = await repo.processPayout({
        payoutId: payload.payoutId,
        admin: user,
        decision: payload.decision,
        reason: payload.reason,
      });
      return NextResponse.json({ result });
    }

    const result = await repo.issueRefund({
      campaignId: payload.campaignId,
      admin: user,
      amountCents: payload.amountCents,
      reason: payload.reason,
    });
    return NextResponse.json({ result });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed" },
      { status }
    );
  }
}
