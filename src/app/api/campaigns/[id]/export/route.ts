import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository, RepositoryError } from "@/lib/data/repository";

function csvEscape(val: unknown): string {
  const str = String(val ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  try {
    const repo = getRepository();
    const { slug, submissions } = await repo.getCampaignExportRows(id, user);

    const header = [
      "submission_id",
      "platform",
      "video_url",
      "status",
      "eligible_views",
      "estimated_reward_usd",
      "approved_reward_usd",
      "disclosure_verified",
      "ownership_verified",
      "submitted_at",
    ].join(",");

    const rows = submissions.map((s) =>
      [
        s.id,
        s.platform,
        s.videoUrl,
        s.status,
        s.eligibleViews,
        (s.estimatedRewardCents / 100).toFixed(2),
        (s.approvedRewardCents / 100).toFixed(2),
        s.disclosureVerified,
        s.ownershipVerified,
        s.submittedAt,
      ]
        .map(csvEscape)
        .join(",")
    );

    const csv = [header, ...rows].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-analytics.csv"`,
      },
    });
  } catch (err) {
    const status = err instanceof RepositoryError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status }
    );
  }
}
