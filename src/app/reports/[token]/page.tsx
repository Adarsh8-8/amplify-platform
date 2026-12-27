import Link from "next/link";
import Image from "next/image";
import { getRepository, getRemainingPoolCents } from "@/lib/data/repository";
import { formatCents, formatDate, formatInteger } from "@/lib/format";
import { BrandMark } from "@/components/shared/brand-mark";
import { Badge, CampaignStatusBadge, SubmissionStatusBadge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ShareableCampaignReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const repo = getRepository();
  const report = await repo.getShareableReport(token);

  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9F6] p-6">
        <Card className="max-w-md w-full p-6 text-center space-y-3">
          <BrandMark href="/" />
          <h1 className="text-lg font-bold text-[#141713]">Report Link Unavailable</h1>
          <p className="text-xs text-[#6B7069]">
            This shareable campaign report link has been revoked, expired, or does not exist.
          </p>
          <Link href="/" className="inline-block text-xs font-medium text-[#244D37] underline">
            Return to home
          </Link>
        </Card>
      </div>
    );
  }

  const { link, campaign, submissions } = report;
  const remaining = getRemainingPoolCents(campaign.budget);

  return (
    <div className="min-h-screen bg-[#F8F9F6] text-[#141713]">
      <header className="border-b border-[#E2E5DF] bg-white px-6 py-4">
        <div className="mx-auto max-w-5xl flex items-center justify-between">
          <BrandMark href="/" />
          <div className="flex items-center gap-2">
            {campaign.isDemo && <Badge variant="demo">Demo Data</Badge>}
            <Badge variant="neutral">Read-only Stakeholder Report</Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Image
              src={campaign.coverArtworkUrl}
              alt={campaign.title}
              width={64}
              height={64}
              className="h-16 w-16 rounded-[8px] border border-[#E2E5DF] object-cover"
            />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#244D37]">
                {campaign.artistOrBrandName}
              </div>
              <h1 className="text-2xl font-bold">{campaign.title}</h1>
              <div className="text-xs text-[#6B7069]">
                Deadline {formatDate(campaign.deadlineAt)} · Link created {formatDate(link.createdAt)}
              </div>
            </div>
          </div>
          <CampaignStatusBadge status={campaign.status} />
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="text-xs text-[#6B7069]">Reward Pool</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">
              {formatCents(campaign.budget.rewardPoolCents)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-[#6B7069]">Remaining Pool</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#244D37]">
              {formatCents(remaining)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-[#6B7069]">Verified Eligible Views</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">
              {formatInteger(campaign.totalEligibleViews)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-[#6B7069]">Submissions</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">{submissions.length}</div>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Submission Performance Summary</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Platform</th>
                  <th className="py-2 pr-4 font-medium">Video Title</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium text-right">Eligible Views</th>
                  <th className="py-2 font-medium text-right">Approved Reward</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DF]">
                {submissions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 capitalize">{s.platform}</td>
                    <td className="py-2.5 pr-4 font-medium">{s.videoTitle || s.platformVideoId}</td>
                    <td className="py-2.5 pr-4"><SubmissionStatusBadge status={s.status} /></td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {formatInteger(s.eligibleViews)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {formatCents(s.approvedRewardCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
