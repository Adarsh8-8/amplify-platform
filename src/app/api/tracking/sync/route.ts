import { NextRequest, NextResponse } from "next/server";
import { isYouTubeConfigured } from "@/lib/supabase/config";
import { getRepository, RepositoryError } from "@/lib/data/repository";

function isAuthorizedCron(req: NextRequest): boolean {
  const cronSecret = process.env.TRACKING_CRON_SECRET;
  if (!cronSecret || cronSecret.trim().length < 8) {
    return false;
  }
  const cronHeader = req.headers.get("x-tracking-secret");
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  return cronHeader === cronSecret || bearerToken === cronSecret;
}

async function handleCronSync(req: NextRequest) {
  if (!process.env.TRACKING_CRON_SECRET) {
    return NextResponse.json(
      { error: "Cron tracking secret is not configured on the server." },
      { status: 503 }
    );
  }

  if (!isAuthorizedCron(req)) {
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
    const res = await repo.syncYouTubeTracking({ useAdminClient: true });
    return NextResponse.json({ ...res, configured: true });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "YouTube tracking sync failed" },
      { status }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleCronSync(req);
}

export async function GET(req: NextRequest) {
  return handleCronSync(req);
}
