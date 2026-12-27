"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import type { CampaignWithDetails, Profile, Submission, SubmissionStatus } from "@/types/domain";
import { formatCents, formatDate, formatInteger } from "@/lib/format";
import { Badge, SubmissionStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";

export function AdvertiserSubmissionsClient({
  submissions,
  campaigns,
  creatorsLookup,
}: {
  submissions: Submission[];
  campaigns: CampaignWithDetails[];
  creatorsLookup: Record<string, Profile>;
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [activeSub, setActiveSub] = React.useState<Submission | null>(null);
  const [nextStatus, setNextStatus] = React.useState<SubmissionStatus>("approved");
  const [feedback, setFeedback] = React.useState("");
  const [rejectionReason, setRejectionReason] = React.useState("");
  const [viewsOverride, setViewsOverride] = React.useState("");
  const [flagSuspicious, setFlagSuspicious] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const campMap = Object.fromEntries(campaigns.map((c) => [c.id, c]));

  const filtered = React.useMemo(() => {
    if (statusFilter === "all") return submissions;
    return submissions.filter((s) => s.status === statusFilter);
  }, [submissions, statusFilter]);

  const openReview = (sub: Submission) => {
    setActiveSub(sub);
    setNextStatus(sub.status === "submitted" ? "approved" : sub.status);
    setFeedback(sub.moderatorFeedback ?? "");
    setRejectionReason(sub.rejectionReason ?? "");
    setViewsOverride(String(sub.eligibleViews));
    setFlagSuspicious(sub.suspiciousFlag);
    setError(null);
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSub) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/submissions/${activeSub.id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          feedback: feedback || undefined,
          rejectionReason: nextStatus === "rejected" ? rejectionReason : undefined,
          flagSuspicious,
          eligibleViewsOverride: viewsOverride ? Number(viewsOverride) : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save review");
      } else {
        setActiveSub(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[#6B7069]">
          Showing <strong className="font-mono text-[#141713]">{filtered.length}</strong> submissions
        </span>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-48"
        >
          <option value="all">All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="tracking_performance">Tracking Performance</option>
          <option value="reward_pending">Reward Pending</option>
          <option value="reward_approved">Reward Approved</option>
          <option value="paid">Paid</option>
          <option value="rejected">Rejected</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center text-xs text-[#6B7069]">
          No creator submissions match this filter.
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E5DF] bg-[#F8F9F6] text-[#6B7069]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Creator / Video</th>
                <th className="py-2.5 px-4 font-medium">Campaign</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Eligible Views</th>
                <th className="py-2.5 px-4 font-medium text-right">Reward</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E5DF]">
              {filtered.map((sub) => {
                const creator = creatorsLookup[sub.creatorId];
                const camp = campMap[sub.campaignId];
                return (
                  <tr key={sub.id} className="hover:bg-[#F8F9F6]/60">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#141713]">
                        {creator?.displayName ?? sub.creatorId}
                      </div>
                      <a
                        href={sub.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#244D37] hover:underline"
                      >
                        {sub.videoTitle || sub.platformVideoId}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <div className="text-[10px] text-[#6B7069] mt-0.5">
                        {sub.platform} · {formatDate(sub.submittedAt)}
                        {sub.disclosureVerified ? " · #ad verified" : ""}
                      </div>
                    </td>
                    <td className="py-3 px-4">{camp?.title ?? sub.campaignId}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1">
                        <SubmissionStatusBadge status={sub.status} />
                        {sub.suspiciousFlag && <Badge variant="error">Flagged</Badge>}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatInteger(sub.eligibleViews)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#244D37]">
                      {formatCents(sub.approvedRewardCents || sub.estimatedRewardCents)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button size="sm" variant="outline" onClick={() => openReview(sub)}>
                        Review
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Dialog open={Boolean(activeSub)} onOpenChange={(o) => !o && setActiveSub(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Moderate Creator Submission</DialogTitle>
            <DialogDescription>
              Verify content guidelines, eligible views, and reward status.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveReview} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="adv-rev-status" className="text-xs font-medium">
                Submission Status
              </label>
              <Select
                id="adv-rev-status"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as SubmissionStatus)}
              >
                <option value="under_review">Under Review</option>
                <option value="approved">Approved</option>
                <option value="tracking_performance">Tracking Performance</option>
                <option value="reward_pending">Reward Pending</option>
                <option value="reward_approved">Reward Approved (Lock &amp; Accrue)</option>
                <option value="rejected">Rejected</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adv-rev-views" className="text-xs font-medium">
                Verified Eligible Views
              </label>
              <Input
                id="adv-rev-views"
                type="number"
                min={0}
                value={viewsOverride}
                onChange={(e) => setViewsOverride(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adv-rev-fb" className="text-xs font-medium">
                Moderator Feedback
              </label>
              <Textarea
                id="adv-rev-fb"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Notes visible to the creator..."
              />
            </div>

            {nextStatus === "rejected" && (
              <div className="space-y-1.5">
                <label htmlFor="adv-rev-rej" className="text-xs font-medium">
                  Rejection Reason
                </label>
                <Input
                  id="adv-rev-rej"
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Missing #ad disclosure or wrong audio stem"
                />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={flagSuspicious}
                onChange={(e) => setFlagSuspicious(e.target.checked)}
                className="accent-[#C43D3D]"
              />
              <span>Flag suspicious view velocity for admin review</span>
            </label>

            {error && (
              <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActiveSub(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primaryGreen" disabled={saving}>
                {saving ? "Saving..." : "Save review"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
