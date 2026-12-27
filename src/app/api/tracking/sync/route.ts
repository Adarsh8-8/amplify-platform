import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { isYouTubeConfigured } from "@/lib/supabase/config";
import { getRepository, RepositoryError } from "@/lib/data/repository";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  const cronHeader = req.headers.get("x-tracking-secret");
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const cronSecret = process.env.TRACKING_CRON_SECRET;
  const authorizedCron =
    Boolean(cronSecret) && (cronHeader === cronSecret || bearerToken === cronSecret);

  if (
    !authorizedCron &&
    (!user || (!user.roles.includes("admin") && !user.roles.includes("advertiser")))
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isYouTubeConfigured()) {
    return NextResponse.json(
      {
        synced: 0,
        unavailableMarked: 0,
        quotaExhausted: false,
        configured: false,
        message:
          "YOUTUBE_API_KEY is missing in environment variables. Live YouTube Data API v3 polling is disabled until configured.",
      },
      { status: 200 }
    );
  }

  try {
    const repo = getRepository();
    const res = await repo.syncYouTubeTracking({ useAdminClient: authorizedCron });
    return NextResponse.json({ ...res, configured: true });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "YouTube tracking sync failed" },
      { status }
    );
  }
}
