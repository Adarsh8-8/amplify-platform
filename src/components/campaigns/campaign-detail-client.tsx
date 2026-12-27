"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Send,
  ShieldAlert,
} from "lucide-react";
import type { CampaignWithDetails, SessionUser } from "@/types/domain";
import {
  calculateEligibleRewardCents,
  formatCents,
  formatDate,
  formatInteger,
} from "@/lib/format";
import { AudioPreviewPlayer } from "@/components/shared/audio-player";
import { Badge, CampaignStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";

export function CampaignDetailClient({
  campaign,
  user,
  alreadyJoined,
}: {
  campaign: CampaignWithDetails;
  user: SessionUser | null;
  alreadyJoined: boolean;
}) {
  const router = useRouter();
  const [joined, setJoined] = React.useState(alreadyJoined);
  const [joining, setJoining] = React.useState(false);
  const [joinMessage, setJoinMessage] = React.useState<string | null>(null);
  const [submitOpen, setSubmitOpen] = React.useState(false);
  const [videoUrl, setVideoUrl] = React.useState("");
  const [captionSnapshot, setCaptionSnapshot] = React.useState(
    campaign.requirements.requiredCaption || ""
  );
  const [disclosureConfirmed, setDisclosureConfirmed] = React.useState(false);
  const [originalityConfirmed, setOriginalityConfirmed] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = React.useState(false);

  // Earnings estimator state
  const [estimatorViews, setEstimatorViews] = React.useState(25000);

  const remainingPoolCents = Math.max(
    0,
    campaign.budget.rewardPoolCents -
      (campaign.budget.reservedCents +
        campaign.budget.paidCents +
        campaign.budget.refundedCents)
  );

  const estimate = calculateEligibleRewardCents({
    eligibleViews: estimatorViews,
    ratePer1kCents: campaign.rewardRatePer1kCents,
    minEligibleViews: campaign.minEligibleViews,
    maxRewardPerSubmissionCents: campaign.maxRewardPerSubmissionCents,
    remainingPoolCents,
  });

  const audioAssets = campaign.assets.filter(
    (a) => a.assetType === "audio_preview" || a.assetType === "audio_master"
  );
  const downloadableAssets = campaign.assets.filter((a) => a.isDownloadable);

  const handleJoin = async () => {
    if (!user) {
      router.push(`/auth/sign-in?next=${encodeURIComponent(`/campaigns/${campaign.id}`)}`);
      return;
    }
    setJoining(true);
    setJoinMessage(null);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/join`, { method: "POST" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setJoinMessage(data.error || "Unable to join campaign");
      } else {
        setJoined(true);
        setJoinMessage("Joined campaign. Authorized assets and submission access unlocked.");
        router.refresh();
      }
    } finally {
      setJoining(false);
    }
  };

  const handleOpenSubmit = () => {
    if (!user) {
      router.push(`/auth/sign-in?next=${encodeURIComponent(`/campaigns/${campaign.id}`)}`);
      return;
    }
    setSubmitError(null);
    setSubmitSuccess(null);
    setSubmitOpen(true);
  };

  const handleSubmitVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: campaign.id,
          videoUrl,
          captionSnapshot,
          disclosureConfirmed,
          originalityConfirmed,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setSubmitError(data.error || "Submission failed");
      } else {
        setJoined(true);
        setSubmitSuccess("Video submitted for moderation review.");
        setVideoUrl("");
        router.refresh();
      }
    } catch {
      setSubmitError("Network error while submitting video.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(campaign.requirements.requiredCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      {/* LEFT COLUMN — Artwork, Audio, Brief, Requirements, Assets */}
      <div className="lg:col-span-7 xl:col-span-8 min-w-0 space-y-6">
        <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row gap-5">
            <Image
              src={campaign.coverArtworkUrl}
              alt={`${campaign.songTitle || campaign.title} album artwork`}
              width={176}
              height={176}
              className="h-44 w-44 rounded-[10px] border border-[#E2E5DF] object-cover shrink-0"
            />
            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {campaign.isDemo && <Badge variant="demo">Demo Campaign</Badge>}
                <CampaignStatusBadge status={campaign.status} />
                <Badge variant="neutral">
                  {campaign.campaignType === "content_clipping"
                    ? "Content Clipping"
                    : "Music Promotion"}
                </Badge>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#244D37]">
                  {campaign.artistOrBrandName}
                  {campaign.organization ? ` · ${campaign.organization.name}` : ""}
                </div>
                <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#141713]">
                  {campaign.songTitle || campaign.title}
                </h1>
                {campaign.songTitle && (
                  <div className="text-xs text-[#6B7069] mt-0.5">{campaign.title}</div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {campaign.categories.map((cat) => (
                  <span
                    key={cat}
                    className="rounded-[5px] border border-[#E2E5DF] bg-[#F8F9F6] px-2 py-0.5 text-xs text-[#494E48]"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#494E48]">{campaign.description}</p>

          {audioAssets.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E2E5DF]">
              <div className="text-xs font-semibold text-[#141713]">Authorized Audio Preview</div>
              {audioAssets.map((asset) => (
                <AudioPreviewPlayer key={asset.id} src={asset.fileUrl} title={asset.title} />
              ))}
            </div>
          )}
        </div>

        {/* Creative Brief */}
        <Card>
          <CardHeader>
            <CardTitle>Creative Brief</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-[#494E48]">
            <p className="leading-relaxed">{campaign.creativeBrief}</p>

            {campaign.requirements.requiredCaption && (
              <div className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#141713]">
                    Required Caption &amp; Disclosure
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#244D37] hover:underline cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedCaption ? "Copied" : "Copy caption"}
                  </button>
                </div>
                <p className="font-mono text-xs text-[#141713]">
                  {campaign.requirements.requiredCaption}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {campaign.requirements.requiredHashtags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-[4px] bg-white border border-[#E2E5DF] px-1.5 py-0.5 font-mono text-[11px] text-[#494E48]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Requirements & Prohibited Content */}
        <div className="grid sm:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-[#20864D]" />
                Content Requirements
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-[#494E48]">
              <div>
                Minimum video length:{" "}
                <strong className="text-[#141713] font-mono">
                  {campaign.requirements.minVideoDurationSeconds}s
                </strong>
              </div>
              <div>
                Disclosure:{" "}
                <strong className="text-[#141713] font-mono">
                  {campaign.requirements.disclosureText}
                </strong>
              </div>
              <ul className="space-y-1.5 list-disc pl-4 pt-1">
                {campaign.requirements.contentGuidelines.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <ShieldAlert className="h-4 w-4 text-[#C43D3D]" />
                Prohibited Content
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1.5 list-disc pl-4 text-xs text-[#494E48]">
                {campaign.requirements.prohibitedContent.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Downloadable Authorized Assets */}
        <Card>
          <CardHeader>
            <CardTitle>Downloadable Authorized Assets</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {!joined && user?.activeRole === "creator" && (
              <div className="rounded-[6px] border border-[#ead4aa] bg-[#fcf6e8] px-3 py-2 text-xs text-[#7c5113] flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Join the campaign to confirm asset licensing terms before downloading stems.
              </div>
            )}
            {downloadableAssets.map((asset) => (
              <div
                key={asset.id}
                className="flex items-center justify-between gap-3 rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#141713] truncate">{asset.title}</div>
                  <div className="text-[11px] text-[#6B7069]">{asset.mimeType}</div>
                </div>
                {joined || user?.activeRole !== "creator" ? (
                  <Button asChild size="sm" variant="outline">
                    <a href={asset.fileUrl} download>
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={handleJoin} disabled={joining}>
                    Join to unlock
                  </Button>
                )}
              </div>
            ))}

            {campaign.requirements.exampleSubmissionUrls.length > 0 && (
              <div className="pt-3 border-t border-[#E2E5DF]">
                <div className="text-xs font-semibold text-[#141713] mb-1.5">
                  Example Reference Submissions
                </div>
                <div className="flex flex-wrap gap-2">
                  {campaign.requirements.exampleSubmissionUrls.map((url, idx) => (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-[5px] border border-[#E2E5DF] bg-white px-2.5 py-1 text-xs text-[#244D37] hover:underline"
                    >
                      Reference clip #{idx + 1}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* RIGHT COLUMN — Sticky Financial & Action Panel */}
      <div className="lg:col-span-5 xl:col-span-4 min-w-0 lg:sticky lg:top-20 space-y-4">
        <Card>
          <CardHeader className="border-b border-[#E2E5DF]">
            <div className="flex items-center justify-between">
              <CardTitle>Reward Terms</CardTitle>
              <span className="font-mono text-lg font-bold tabular-nums text-[#244D37]">
                {formatCents(campaign.rewardRatePer1kCents)} / 1K
              </span>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-2.5">
                <dt className="text-[#6B7069]">Total funding</dt>
                <dd className="mt-0.5 font-mono font-bold tabular-nums text-[#141713]">
                  {formatCents(campaign.budget.totalFundingCents)}
                </dd>
              </div>
              <div className="rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-2.5">
                <dt className="text-[#6B7069]">Remaining pool</dt>
                <dd className="mt-0.5 font-mono font-bold tabular-nums text-[#244D37]">
                  {formatCents(remainingPoolCents)}
                </dd>
              </div>
              <div className="rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-2.5">
                <dt className="text-[#6B7069]">Max / submission</dt>
                <dd className="mt-0.5 font-mono font-bold tabular-nums text-[#141713]">
                  {formatCents(campaign.maxRewardPerSubmissionCents)}
                </dd>
              </div>
              <div className="rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-2.5">
                <dt className="text-[#6B7069]">Min qualifying views</dt>
                <dd className="mt-0.5 font-mono font-bold tabular-nums text-[#141713]">
                  {formatInteger(campaign.minEligibleViews)}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5 text-xs pt-1 border-t border-[#E2E5DF]">
              <div className="flex justify-between">
                <span className="text-[#6B7069]">Campaign deadline</span>
                <span className="font-medium text-[#141713]">{formatDate(campaign.deadlineAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7069]">Supported platforms</span>
                <span className="font-medium capitalize text-[#141713]">
                  {campaign.supportedPlatforms.join(", ")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7069]">Active participants</span>
                <span className="font-mono tabular-nums text-[#141713]">
                  {campaign.participantCount}
                </span>
              </div>
            </div>

            {joinMessage && (
              <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs text-[#20864D]">
                {joinMessage}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {campaign.status === "active" ? (
                <>
                  {!joined ? (
                    <Button
                      onClick={handleJoin}
                      disabled={joining}
                      variant="primaryGreen"
                      className="w-full"
                    >
                      {joining ? "Joining..." : "Join campaign"}
                    </Button>
                  ) : (
                    <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs font-medium text-[#20864D] text-center">
                      Participating in this campaign
                    </div>
                  )}

                  <Button onClick={handleOpenSubmit} variant="accent" className="w-full">
                    <Send className="h-3.5 w-3.5" />
                    Submit video
                  </Button>
                </>
              ) : (
                <div className="rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] px-3 py-2 text-xs text-center text-[#6B7069]">
                  This campaign is currently {campaign.status.replace("_", " ")}.
                </div>
              )}

              {!user && (
                <p className="text-[11px] text-center text-[#6B7069]">
                  <Link href="/auth/sign-in" className="underline hover:text-[#141713]">
                    Sign in
                  </Link>{" "}
                  with a creator account (or Demo Creator) to join and submit URLs.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Earnings Estimator */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Eligible Views Reward Estimator</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="views-estimator" className="text-[#6B7069]">
                Hypothetical eligible views
              </label>
              <span className="font-mono font-bold tabular-nums text-[#141713]">
                {formatInteger(estimatorViews)}
              </span>
            </div>
            <input
              id="views-estimator"
              type="range"
              min={0}
              max={500000}
              step={1000}
              value={estimatorViews}
              onChange={(e) => setEstimatorViews(Number(e.target.value))}
              className="w-full accent-[#244D37] cursor-pointer"
            />
            <div className="rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-3 flex items-center justify-between">
              <span className="text-[#494E48]">Estimated capped reward</span>
              <span className="font-mono text-base font-bold tabular-nums text-[#244D37]">
                {formatCents(estimate.payableCents)}
              </span>
            </div>
            <p className="text-[11px] text-[#6B7069] leading-relaxed">
              Subject to {formatInteger(campaign.minEligibleViews)} minimum eligible views,{" "}
              {formatCents(campaign.maxRewardPerSubmissionCents)} per-video cap, remaining pool, and fraud verification. Not a guarantee of views or income.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Submit Video Dialog */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Promotional Video</DialogTitle>
            <DialogDescription>
              Submit an eligible YouTube Shorts or Instagram Reels URL for {campaign.title}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitVideo} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-video-url" className="text-xs font-medium text-[#141713]">
                Video URL (YouTube or Instagram)
              </label>
              <Input
                id="sub-video-url"
                type="url"
                required
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/shorts/..."
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-caption" className="text-xs font-medium text-[#141713]">
                Caption / Description Snapshot
              </label>
              <Textarea
                id="sub-caption"
                value={captionSnapshot}
                onChange={(e) => setCaptionSnapshot(e.target.value)}
                placeholder="Paste your caption including #ad disclosure..."
              />
            </div>

            <div className="space-y-2 rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-3 text-xs">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={disclosureConfirmed}
                  onChange={(e) => setDisclosureConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#244D37]"
                />
                <span>
                  I included clear advertising disclosure (<strong>{campaign.requirements.disclosureText}</strong>) as required by FTC and platform guidelines.
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={originalityConfirmed}
                  onChange={(e) => setOriginalityConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#244D37]"
                />
                <span>
                  I used only authorized campaign assets and have not artificially inflated views.
                </span>
              </label>
            </div>

            {submitError && (
              <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
                {submitError}
              </div>
            )}

            {submitSuccess && (
              <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs text-[#20864D]">
                {submitSuccess}{" "}
                <Link href="/creator/submissions" className="underline font-semibold">
                  View in Submissions →
                </Link>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSubmitOpen(false)}>
                Close
              </Button>
              <Button type="submit" variant="accent" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit for review"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
