"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, RotateCcw } from "lucide-react";
import type { Campaign, Submission, SubmissionStatus } from "@/types/domain";
import { formatCents, formatDate, formatInteger } from "@/lib/format";
import { cn } from "@/lib/utils";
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

const TIMELINE_STEPS: Array<{ key: SubmissionStatus; label: string }> = [
  { key: "submitted", label: "Submitted" },
  { key: "under_review", label: "Under Review" },
  { key: "approved", label: "Approved" },
  { key: "tracking_performance", label: "Tracking" },
  { key: "reward_pending", label: "Reward Pending" },
  { key: "reward_approved", label: "Reward Approved" },
  { key: "paid", label: "Paid" },
];

export function CreatorSubmissionsClient({
  submissions,
  campaignsLookup,
}: {
  submissions: Submission[];
  campaignsLookup: Record<string, Campaign>;
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [resubmitTarget, setResubmitTarget] = React.useState<Submission | null>(null);
  const [videoUrl, setVideoUrl] = React.useState("");
  const [captionSnapshot, setCaptionSnapshot] = React.useState("");
  const [disclosureConfirmed, setDisclosureConfirmed] = React.useState(false);
  const [originalityConfirmed, setOriginalityConfirmed] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    if (statusFilter === "all") return submissions;
    return submissions.filter((s) => s.status === statusFilter);
  }, [submissions, statusFilter]);

  const openResubmit = (sub: Submission) => {
    setResubmitTarget(sub);
    setVideoUrl(sub.videoUrl);
    setCaptionSnapshot(sub.captionSnapshot || "#ad");
    setDisclosureConfirmed(false);
    setOriginalityConfirmed(false);
    setError(null);
  };

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resubmitTarget) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: resubmitTarget.campaignId,
          videoUrl,
          captionSnapshot,
          disclosureConfirmed,
          originalityConfirmed,
          resubmissionOf: resubmitTarget.id,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Resubmission failed");
      } else {
        setResubmitTarget(null);
        router.refresh();
      }
    } catch {
      setError("Network error submitting revision.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#6B7069]">
          Showing <strong className="text-[#141713] font-mono">{filtered.length}</strong> of{" "}
          <span className="font-mono">{submissions.length}</span> submissions
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-52"
          aria-label="Filter submissions by status"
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
        <Card className="p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-[#141713]">No submissions found</p>
          <p className="text-xs text-[#6B7069]">
            Join an open campaign and submit a YouTube Shorts or Instagram Reels URL.
          </p>
          <Button asChild size="sm" variant="primaryGreen">
            <Link href="/creator/discover">Browse campaigns</Link>
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => {
            const camp = campaignsLookup[sub.campaignId];
            const activeStepIdx = TIMELINE_STEPS.findIndex((t) => t.key === sub.status);
            return (
              <Card key={sub.id} className="p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubmissionStatusBadge status={sub.status} />
                      <Badge variant="neutral" className="capitalize">
                        {sub.platform}
                      </Badge>
                      {sub.isDemo && <Badge variant="demo">Demo</Badge>}
                      {sub.suspiciousFlag && <Badge variant="error">Traffic Check</Badge>}
                    </div>
                    <h2 className="text-sm font-bold text-[#141713]">
                      {sub.videoTitle || sub.platformVideoId}
                    </h2>
                    <div className="text-xs text-[#6B7069] flex flex-wrap items-center gap-2">
                      <Link
                        href={`/creator/campaigns/${sub.campaignId}`}
                        className="font-medium text-[#244D37] hover:underline"
                      >
                        {camp?.title || sub.campaignId}
                      </Link>
                      <span>·</span>
                      <span>Submitted {formatDate(sub.submittedAt)}</span>
                      <span>·</span>
                      <a
                        href={sub.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[#141713]"
                      >
                        Video URL <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right">
                      <div className="text-[11px] text-[#6B7069]">Eligible Views</div>
                      <div className="font-mono text-sm font-bold tabular-nums text-[#141713]">
                        {formatInteger(sub.eligibleViews)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-[#6B7069]">
                        {sub.approvedRewardCents > 0 ? "Approved Reward" : "Est. Reward"}
                      </div>
                      <div className="font-mono text-sm font-bold tabular-nums text-[#244D37]">
                        {formatCents(sub.approvedRewardCents || sub.estimatedRewardCents)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Status Timeline */}
                {sub.status !== "rejected" ? (
                  <div className="grid grid-cols-7 gap-1.5 pt-2 border-t border-[#E2E5DF]">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const reached = activeStepIdx >= idx;
                      return (
                        <div key={step.key} className="space-y-1">
                          <div
                            className={cn(
                              "h-1.5 rounded-full",
                              reached ? "bg-[#244D37]" : "bg-[#E2E5DF]"
                            )}
                          />
                          <div
                            className={cn(
                              "text-[10px] truncate",
                              reached ? "font-semibold text-[#141713]" : "text-[#8E938B]"
                            )}
                          >
                            {step.label}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-[8px] border border-[#efc2c2] bg-[#fdf0f0] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-[#912828] space-y-0.5">
                      <div className="font-semibold">
                        Rejected: {sub.rejectionReason || "Guidelines not met"}
                      </div>
                      {sub.moderatorFeedback && <div>{sub.moderatorFeedback}</div>}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => openResubmit(sub)}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Resubmit video
                    </Button>
                  </div>
                )}

                {sub.status !== "rejected" && sub.moderatorFeedback && (
                  <div className="rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] px-3 py-2 text-xs text-[#494E48]">
                    <strong className="text-[#141713]">Moderator note:</strong> {sub.moderatorFeedback}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={Boolean(resubmitTarget)} onOpenChange={(o) => !o && setResubmitTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resubmit Corrected Video</DialogTitle>
            <DialogDescription>
              Update your video URL or caption disclosures and submit again for moderation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="resub-url" className="text-xs font-medium">
                Video URL
              </label>
              <Input
                id="resub-url"
                type="url"
                required
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="resub-cap" className="text-xs font-medium">
                Updated Caption / Disclosure
              </label>
              <Textarea
                id="resub-cap"
                value={captionSnapshot}
                onChange={(e) => setCaptionSnapshot(e.target.value)}
              />
            </div>
            <div className="space-y-2 text-xs">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={disclosureConfirmed}
                  onChange={(e) => setDisclosureConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#244D37]"
                />
                <span>I confirm #ad or #sponsored disclosure is clearly visible.</span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={originalityConfirmed}
                  onChange={(e) => setOriginalityConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#244D37]"
                />
                <span>I confirm authorized campaign assets and organic view rules are followed.</span>
              </label>
            </div>
            {error && (
              <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
                {error}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResubmitTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit revision"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
