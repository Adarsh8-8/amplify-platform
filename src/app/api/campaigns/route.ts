import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository, RepositoryError } from "@/lib/data/repository";
import { createCampaignSchema } from "@/lib/validation";
import type { CampaignStatus, CampaignType, SocialPlatform } from "@/types/domain";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q") ?? undefined;
  const category = searchParams.get("category") ?? "all";
  const platform = (searchParams.get("platform") as SocialPlatform | "all") ?? "all";
  const campaignType = (searchParams.get("type") as CampaignType | "all") ?? "all";
  const status = (searchParams.get("status") as CampaignStatus | "all") ?? "all";
  const minRateCents = Number(searchParams.get("minRateCents") ?? "0") || 0;
  const sort =
    (searchParams.get("sort") as "newest" | "highest_reward" | "available_budget") ?? "newest";

  try {
    const repo = getRepository();
    const campaigns = await repo.listCampaigns({
      query,
      category,
      platform,
      campaignType,
      status,
      minRateCents,
      sort,
      includeNonPublic: false,
    });
    return NextResponse.json({ campaigns });
  } catch (err) {
    const code = err instanceof RepositoryError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list campaigns" },
      { status: code }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!user.roles.includes("advertiser") && !user.roles.includes("admin")) {
    return NextResponse.json(
      { error: "Only advertiser accounts can create campaigns." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const parsed = createCampaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid campaign data" },
      { status: 400 }
    );
  }

  try {
    const repo = getRepository();
    const campaign = await repo.createCampaign({
      user,
      input: parsed.data,
    });
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create campaign" },
      { status }
    );
  }
}
