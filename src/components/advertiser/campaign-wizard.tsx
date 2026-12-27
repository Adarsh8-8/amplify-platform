"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import {
  CONTENT_CATEGORIES,
  type CampaignType,
  type SocialPlatform,
} from "@/types/domain";
import { calculateCampaignBudgetSplit, formatCents } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

const STEPS = [
  "Type",
  "Details",
  "Brief & Rules",
  "Budget",
  "Review",
  "Payment",
  "Moderation",
];

const ARTWORK_PRESETS = [
  "/artwork/cover-01.svg",
  "/artwork/cover-02.svg",
  "/artwork/cover-03.svg",
  "/artwork/cover-07.svg",
  "/artwork/cover-11.svg",
  "/artwork/cover-13.svg",
];

const AUDIO_PRESETS = [
  { label: "Demo Synth Loop (12s WAV)", url: "/audio/track-01.wav" },
  { label: "Demo Indie Electronic Stem (12s WAV)", url: "/audio/track-02.wav" },
  { label: "Demo Darkwave Bassline (12s WAV)", url: "/audio/track-03.wav" },
  { label: "Demo Studio Clip Audio (12s WAV)", url: "/audio/track-13.wav" },
];

export function CampaignWizard({
  feeBps = 2000,
  storageUploadEnabled = false,
}: {
  feeBps?: number;
  storageUploadEnabled?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [uploadingField, setUploadingField] = React.useState<"artwork" | "asset" | null>(null);
  const [uploadNotice, setUploadNotice] = React.useState<string | null>(null);

  // Step 1
  const [campaignType, setCampaignType] = React.useState<CampaignType>("music_promotion");

  // Step 2
  const [title, setTitle] = React.useState("");
  const [artistOrBrandName, setArtistOrBrandName] = React.useState("");
  const [songTitle, setSongTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [creativeBrief, setCreativeBrief] = React.useState("");
  const [coverArtworkUrl, setCoverArtworkUrl] = React.useState(ARTWORK_PRESETS[0]);
  const [audioAssetUrl, setAudioAssetUrl] = React.useState(AUDIO_PRESETS[0].url);
  const [destinationUrl, setDestinationUrl] = React.useState("");

  // Step 3
  const [categories, setCategories] = React.useState<string[]>(["Music", "Lifestyle"]);
  const [platforms, setPlatforms] = React.useState<SocialPlatform[]>(["youtube", "instagram"]);
  const [requiredCaption, setRequiredCaption] = React.useState("");
  const [disclosureText, setDisclosureText] = React.useState("#ad #sponsored");
  const [restrictions, setRestrictions] = React.useState(
    "No bot traffic or engagement pods.\nNo hate speech or unlicensed third-party footage."
  );
  const [minVideoDurationSeconds, setMinVideoDurationSeconds] = React.useState(15);
  const [deadlineDays, setDeadlineDays] = React.useState(30);

  // Step 4
  const [fundingDollars, setFundingDollars] = React.useState(2000);
  const [rateDollars, setRateDollars] = React.useState(1.5);
  const [maxSubDollars, setMaxSubDollars] = React.useState(500);
  const [minEligibleViews, setMinEligibleViews] = React.useState(1000);

  // Step 6 & 7
  const [ipConfirmed, setIpConfirmed] = React.useState(false);
  const [testPaymentAuthorized, setTestPaymentAuthorized] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [createdCampaignId, setCreatedCampaignId] = React.useState<string | null>(null);

  const totalFundingCents = Math.round(fundingDollars * 100);
  const split = calculateCampaignBudgetSplit(totalFundingCents, feeBps);

  const toggleCategory = (cat: string) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const togglePlatform = (p: SocialPlatform) => {
    setPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const handleStorageUpload = async (file: File, kind: "artwork" | "asset") => {
    setUploadingField(kind);
    setUploadNotice(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      const res = await fetch("/api/storage/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { error?: string; url?: string };
      if (!res.ok || !data.url) {
        setError(data.error || "File upload failed.");
      } else {
        if (kind === "artwork") {
          setCoverArtworkUrl(data.url);
          setUploadNotice("Cover artwork uploaded to Supabase Storage.");
        } else {
          setAudioAssetUrl(data.url);
          setUploadNotice("Campaign asset uploaded to private Supabase Storage.");
        }
      }
    } catch {
      setError("Network error uploading file.");
    } finally {
      setUploadingField(null);
    }
  };

  const handleCreateCampaign = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignType,
          title,
          artistOrBrandName,
          songTitle: songTitle || undefined,
          description,
          creativeBrief,
          coverArtworkUrl,
          audioAssetUrl,
          audioAssetTitle: `${songTitle || title} — Authorized Audio`,
          destinationUrl,
          categories,
          supportedPlatforms: platforms,
          requiredCaption: requiredCaption || `${songTitle || title} by ${artistOrBrandName} #ad`,
          requiredHashtags: ["#ad", "#musicpromo"],
          disclosureText,
          contentGuidelines: [
            "Use authorized campaign audio/assets.",
            `Minimum duration ${minVideoDurationSeconds}s.`,
          ],
          prohibitedContent: restrictions
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          minVideoDurationSeconds,
          deadlineDays,
          totalFundingCents,
          rewardRatePer1kCents: Math.round(rateDollars * 100),
          maxRewardPerSubmissionCents: Math.round(maxSubDollars * 100),
          minEligibleViews,
          ipPermissionConfirmed: ipConfirmed,
          submitForModeration: true,
        }),
      });
      const data = (await res.json()) as { error?: string; campaign?: { id: string } };
      if (!res.ok || !data.campaign) {
        setError(data.error || "Could not submit campaign.");
      } else {
        setCreatedCampaignId(data.campaign.id);
        setStep(6);
        router.refresh();
      }
    } catch {
      setError("Network error launching campaign.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 7-step progress bar */}
      <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              disabled={idx === 6 && !createdCampaignId}
              onClick={() => idx < 6 && setStep(idx)}
              className={cn(
                "rounded-[6px] border px-2.5 py-2 text-left transition-colors cursor-pointer disabled:cursor-default",
                step === idx
                  ? "border-[#141713] bg-[#141713] text-[#F8F9F6]"
                  : idx < step
                    ? "border-[#b7dec7] bg-[#edf7f1] text-[#20864D]"
                    : "border-[#E2E5DF] bg-[#F8F9F6] text-[#494E48]"
              )}
            >
              <div
                className={cn(
                  "font-mono text-[10px] font-bold",
                  step === idx ? "text-[#C7F36B]" : ""
                )}
              >
                0{idx + 1}
              </div>
              <div className="text-[11px] font-medium leading-tight">{label}</div>
            </button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-[#E2E5DF]">
          <CardTitle>
            Step {step + 1} of 7 — {STEPS[step]}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5 space-y-5">
          {step === 0 && (
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                {
                  type: "music_promotion" as const,
                  title: "Music promotion",
                  desc: "Promote a single, EP, or catalog track using authorized audio previews across short-form edits.",
                },
                {
                  type: "content_clipping" as const,
                  title: "Content clipping",
                  desc: "Provide studio sessions, podcasts, or tour documentaries for editors to clip into vertical highlights.",
                },
                {
                  type: "logo_promotion" as const,
                  title: "Logo promotion",
                  desc: "Integrate label, festival, or brand overlays into creator videos.",
                },
                {
                  type: "ugc_campaign" as const,
                  title: "UGC campaign",
                  desc: "Commission original creator reactions, choreography, or lifestyle integrations.",
                },
              ].map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setCampaignType(opt.type)}
                  className={cn(
                    "rounded-[10px] border p-4 text-left transition-colors cursor-pointer",
                    campaignType === opt.type
                      ? "border-[#244D37] bg-[#F1F6EE]"
                      : "border-[#E2E5DF] bg-white hover:bg-[#F8F9F6]"
                  )}
                >
                  <div className="text-sm font-bold text-[#141713]">{opt.title}</div>
                  <p className="mt-1 text-xs text-[#6B7069] leading-relaxed">{opt.desc}</p>
                </button>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="wiz-title" className="text-xs font-medium">
                    Campaign Title
                  </label>
                  <Input
                    id="wiz-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Midnight Signal — Short-Form Launch"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="wiz-artist" className="text-xs font-medium">
                    Artist or Brand Name
                  </label>
                  <Input
                    id="wiz-artist"
                    value={artistOrBrandName}
                    onChange={(e) => setArtistOrBrandName(e.target.value)}
                    placeholder="e.g. Independent Artist or Label"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="wiz-song" className="text-xs font-medium">
                    Song Title (optional)
                  </label>
                  <Input
                    id="wiz-song"
                    value={songTitle}
                    onChange={(e) => setSongTitle(e.target.value)}
                    placeholder="Midnight Signal"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="wiz-dest" className="text-xs font-medium">
                    Official Destination Link (Spotify / Release page)
                  </label>
                  <Input
                    id="wiz-dest"
                    type="url"
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    placeholder="https://open.spotify.com/..."
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="wiz-desc" className="text-xs font-medium">
                  Campaign Description
                </label>
                <Textarea
                  id="wiz-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the release, sonic mood, and ideal creator niches (min. 20 chars)..."
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="wiz-brief" className="text-xs font-medium">
                  Creative Brief Instructions
                </label>
                <Textarea
                  id="wiz-brief"
                  value={creativeBrief}
                  onChange={(e) => setCreativeBrief(e.target.value)}
                  placeholder="Specify timestamps, visual pacing, and editing direction (min. 20 chars)..."
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-medium">Cover Artwork or Brand Logo</span>
                  <div className="flex flex-wrap gap-2">
                    {ARTWORK_PRESETS.map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setCoverArtworkUrl(src)}
                        className={cn(
                          "rounded-[6px] border-2 overflow-hidden cursor-pointer",
                          coverArtworkUrl === src ? "border-[#244D37]" : "border-transparent"
                        )}
                      >
                        <Image src={src} alt="Artwork preset" width={48} height={48} className="h-12 w-12 object-cover" />
                      </button>
                    ))}
                  </div>
                  <div className="pt-1">
                    <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#244D37] cursor-pointer">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="sr-only"
                        disabled={!storageUploadEnabled || uploadingField === "artwork"}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleStorageUpload(f, "artwork");
                        }}
                      />
                      <span className="rounded-[5px] border border-[#E2E5DF] bg-[#F8F9F6] px-2.5 py-1 hover:bg-[#F1F3EE]">
                        {uploadingField === "artwork"
                          ? "Uploading..."
                          : storageUploadEnabled
                            ? "Upload artwork (PNG/JPG/WebP, max 5MB)"
                            : "Presets active (Demo Mode)"}
                      </span>
                    </label>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="wiz-audio" className="text-xs font-medium">
                    Authorized Audio / Asset Kit
                  </label>
                  <Select
                    id="wiz-audio"
                    value={AUDIO_PRESETS.some((a) => a.url === audioAssetUrl) ? audioAssetUrl : "__custom__"}
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") setAudioAssetUrl(e.target.value);
                    }}
                  >
                    {AUDIO_PRESETS.map((a) => (
                      <option key={a.url} value={a.url}>
                        {a.label}
                      </option>
                    ))}
                    {!AUDIO_PRESETS.some((a) => a.url === audioAssetUrl) && (
                      <option value="__custom__">Uploaded Storage Asset</option>
                    )}
                  </Select>
                  <div className="pt-1">
                    <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#244D37] cursor-pointer">
                      <input
                        type="file"
                        accept="audio/*,video/mp4,video/quicktime,application/pdf"
                        className="sr-only"
                        disabled={!storageUploadEnabled || uploadingField === "asset"}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleStorageUpload(f, "asset");
                        }}
                      />
                      <span className="rounded-[5px] border border-[#E2E5DF] bg-[#F8F9F6] px-2.5 py-1 hover:bg-[#F1F3EE]">
                        {uploadingField === "asset"
                          ? "Uploading..."
                          : storageUploadEnabled
                            ? "Upload audio/video/PDF (max 50MB)"
                            : "Presets active (Demo Mode)"}
                      </span>
                    </label>
                  </div>
                </div>
              </div>
              {uploadNotice && (
                <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs text-[#20864D]">
                  {uploadNotice}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <span className="text-xs font-medium">Eligible Content Categories</span>
                <div className="flex flex-wrap gap-1.5">
                  {CONTENT_CATEGORIES.map((cat) => {
                    const active = categories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={cn(
                          "rounded-[5px] border px-2.5 py-1 text-xs font-medium cursor-pointer",
                          active
                            ? "border-[#244D37] bg-[#244D37] text-[#C7F36B]"
                            : "border-[#E2E5DF] bg-white text-[#494E48]"
                        )}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium">Supported Platforms</span>
                <div className="flex gap-2">
                  {(["youtube", "instagram"] as SocialPlatform[]).map((p) => {
                    const active = platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => togglePlatform(p)}
                        className={cn(
                          "rounded-[6px] border px-3 py-1.5 text-xs font-medium capitalize cursor-pointer",
                          active
                            ? "border-[#141713] bg-[#141713] text-[#F8F9F6]"
                            : "border-[#E2E5DF] bg-white text-[#494E48]"
                        )}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="wiz-cap" className="text-xs font-medium">
                    Required Caption
                  </label>
                  <Input
                    id="wiz-cap"
                    value={requiredCaption}
                    onChange={(e) => setRequiredCaption(e.target.value)}
                    placeholder="Track: Song Title by Artist #ad"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="wiz-disc" className="text-xs font-medium">
                    Disclosure Requirements
                  </label>
                  <Input
                    id="wiz-disc"
                    value={disclosureText}
                    onChange={(e) => setDisclosureText(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="wiz-dur" className="text-xs font-medium">
                    Minimum Video Duration (seconds)
                  </label>
                  <Input
                    id="wiz-dur"
                    type="number"
                    min={5}
                    max={180}
                    value={minVideoDurationSeconds}
                    onChange={(e) => setMinVideoDurationSeconds(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="wiz-days" className="text-xs font-medium">
                    Campaign Duration (days until deadline)
                  </label>
                  <Input
                    id="wiz-days"
                    type="number"
                    min={7}
                    max={180}
                    value={deadlineDays}
                    onChange={(e) => setDeadlineDays(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="wiz-rest" className="text-xs font-medium">
                  Content Restrictions (one per line)
                </label>
                <Textarea
                  id="wiz-rest"
                  value={restrictions}
                  onChange={(e) => setRestrictions(e.target.value)}
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="wiz-fund" className="text-xs font-medium">
                    Total Campaign Funding (USD)
                  </label>
                  <Input
                    id="wiz-fund"
                    type="number"
                    min={100}
                    step={50}
                    value={fundingDollars}
                    onChange={(e) => setFundingDollars(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="wiz-rate" className="text-xs font-medium">
                    Creator Reward Rate ($ per 1,000 eligible views)
                  </label>
                  <Input
                    id="wiz-rate"
                    type="number"
                    min={0.25}
                    step={0.05}
                    value={rateDollars}
                    onChange={(e) => setRateDollars(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="wiz-maxsub" className="text-xs font-medium">
                    Max Reward Per Submission (USD)
                  </label>
                  <Input
                    id="wiz-maxsub"
                    type="number"
                    min={5}
                    step={5}
                    value={maxSubDollars}
                    onChange={(e) => setMaxSubDollars(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="wiz-minviews" className="text-xs font-medium">
                    Minimum Qualifying Views
                  </label>
                  <Input
                    id="wiz-minviews"
                    type="number"
                    min={100}
                    step={100}
                    value={minEligibleViews}
                    onChange={(e) => setMinEligibleViews(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-4 grid sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-[#6B7069]">Total Funding</div>
                  <div className="font-mono text-base font-bold tabular-nums">
                    {formatCents(split.totalFundingCents)}
                  </div>
                </div>
                <div>
                  <div className="text-[#6B7069]">
                    Platform Fee ({(feeBps / 100).toFixed(0)}%)
                  </div>
                  <div className="font-mono text-base font-bold tabular-nums">
                    {formatCents(split.platformFeeCents)}
                  </div>
                </div>
                <div>
                  <div className="text-[#6B7069]">Estimated Creator Reward Pool</div>
                  <div className="font-mono text-base font-bold tabular-nums text-[#244D37]">
                    {formatCents(split.rewardPoolCents)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 text-xs">
              <div className="flex items-start gap-4 rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-4">
                <Image
                  src={coverArtworkUrl}
                  alt="Cover preview"
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-[6px] border border-[#E2E5DF] object-cover"
                />
                <div className="space-y-1">
                  <div className="font-semibold text-[#244D37]">{artistOrBrandName || "Artist"}</div>
                  <div className="text-sm font-bold text-[#141713]">{title || "Untitled Campaign"}</div>
                  <div className="text-[#6B7069]">
                    {platforms.join(", ")} · {categories.join(", ")} · {deadlineDays} days
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-[8px] border border-[#E2E5DF] p-4 space-y-1.5">
                  <div className="font-semibold text-[#141713]">Budget Breakdown</div>
                  <div className="flex justify-between">
                    <span className="text-[#6B7069]">Total Funding</span>
                    <span className="font-mono tabular-nums">{formatCents(split.totalFundingCents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B7069]">Platform Commission</span>
                    <span className="font-mono tabular-nums">{formatCents(split.platformFeeCents)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#244D37] pt-1 border-t border-[#E2E5DF]">
                    <span>Creator Reward Pool</span>
                    <span className="font-mono tabular-nums">{formatCents(split.rewardPoolCents)}</span>
                  </div>
                </div>

                <div className="rounded-[8px] border border-[#E2E5DF] p-4 space-y-1.5">
                  <div className="font-semibold text-[#141713]">Creator Rules</div>
                  <div>Rate: ${(rateDollars).toFixed(2)} / 1,000 eligible views</div>
                  <div>Cap: ${maxSubDollars.toFixed(2)} / submission</div>
                  <div>Min length: {minVideoDurationSeconds}s · Disclosure: {disclosureText}</div>
                </div>
              </div>

              <label className="flex items-start gap-2 rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ipConfirmed}
                  onChange={(e) => setIpConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#244D37]"
                />
                <span>
                  I confirm that our organization owns or holds valid promotional licensing rights for all uploaded music stems, artwork, and assets.
                </span>
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4 text-xs">
              <div className="rounded-[8px] border border-[#ead4aa] bg-[#fcf6e8] p-4 text-[#7c5113] space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  Provider Test-Mode Payment Authorization
                </div>
                <p>
                  Live card charges are disabled until merchant verification is completed. Authorizing below creates a simulated test-mode funding transaction for{" "}
                  <strong className="font-mono">{formatCents(split.totalFundingCents)}</strong> and routes your campaign to Moderation.
                </p>
              </div>

              <label className="flex items-start gap-2 rounded-[6px] border border-[#E2E5DF] bg-white p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={testPaymentAuthorized}
                  onChange={(e) => setTestPaymentAuthorized(e.target.checked)}
                  className="mt-0.5 accent-[#244D37]"
                />
                <span>
                  Authorize test-mode funding allocation ({formatCents(split.totalFundingCents)}) and submit campaign for administrative moderation review.
                </span>
              </label>
            </div>
          )}

          {step === 6 && (
            <div className="py-6 text-center space-y-3">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#edf7f1] text-[#20864D]">
                <Check className="h-5 w-5" />
              </div>
              <Badge variant="warning">Pending Moderation Review</Badge>
              <h2 className="text-lg font-bold text-[#141713]">
                Campaign submitted to moderation queue
              </h2>
              <p className="text-xs text-[#6B7069] max-w-md mx-auto">
                Campaign <span className="font-mono">{createdCampaignId}</span> has been funded in test mode and queued for Trust &amp; Safety approval before becoming publicly visible to creators.
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <Button variant="outline" size="sm" onClick={() => router.push("/advertiser/campaigns")}>
                  View My Campaigns
                </Button>
                <Button variant="primaryGreen" size="sm" onClick={() => router.push("/advertiser")}>
                  Return to Overview
                </Button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
              {error}
            </div>
          )}

          {step < 6 && (
            <div className="flex items-center justify-between pt-4 border-t border-[#E2E5DF]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </Button>

              {step < 5 ? (
                <Button
                  type="button"
                  variant="primaryGreen"
                  size="sm"
                  onClick={() => setStep((s) => Math.min(5, s + 1))}
                >
                  Continue
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  disabled={submitting || !ipConfirmed || !testPaymentAuthorized}
                  onClick={handleCreateCampaign}
                >
                  {submitting ? "Submitting..." : "Submit campaign for moderation"}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
