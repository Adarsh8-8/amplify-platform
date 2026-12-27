import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Check, Play, ShieldCheck, SlidersHorizontal, Sparkles } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import { getSessionUser } from "@/lib/auth/session";
import { getRemainingPoolCents, getRepository } from "@/lib/data/repository";
import { formatCents, formatCompactNumber } from "@/lib/format";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";
import { PricingCalculator } from "@/components/public/pricing-calculator";
import { AudioPreviewPlayer } from "@/components/shared/audio-player";
import { Badge, CampaignStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  const repo = getRepository();
  const [settings, activeMusic] = await Promise.all([
    repo.getPlatformSettings(),
    repo.listCampaigns({
      campaignType: "music_promotion",
      status: "active",
      sort: "highest_reward",
    }),
  ]);
  const showcaseCampaigns = activeMusic.slice(0, 6);

  const heroCampaign = showcaseCampaigns[0];
  const heroAudio = heroCampaign?.assets.find((a) => a.assetType === "audio_preview");

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F6] text-[#141713] overflow-x-hidden">
      <PublicHeader user={user} />

      <main className="flex-1">
        {/* HERO — Editorial Split Layout */}
        <section className="border-b border-[#E2E5DF] bg-[#F8F9F6]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 min-w-0 space-y-6">
                <div className="inline-flex flex-wrap max-w-full items-center gap-2 rounded-[5px] border border-[#E2E5DF] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#244D37]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#20864D]" />
                  {BRAND_CONFIG.name} Marketplace · Rights-Cleared Distribution
                </div>

                <h1 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-[#141713]">
                  Great music deserves to be discovered.
                </h1>

                <p className="text-base sm:text-[17px] leading-relaxed text-[#494E48] max-w-xl">
                  Connect your music with a network of creative editors. Launch performance-driven campaigns and reach new audiences through short-form content.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button asChild variant="accent" size="lg">
                    <Link href={user?.activeRole === "advertiser" ? "/advertiser/campaigns/new" : "/auth/sign-up?role=advertiser"}>
                      Launch a campaign
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link href="/campaigns">Explore campaigns</Link>
                  </Button>
                </div>

                <div className="pt-4 border-t border-[#E2E5DF] grid grid-cols-3 gap-4 max-w-lg text-xs">
                  <div>
                    <div className="font-semibold text-[#141713]">Performance-only</div>
                    <div className="text-[#6B7069] mt-0.5">Rewards follow verified views</div>
                  </div>
                  <div>
                    <div className="font-semibold text-[#141713]">Capped budgets</div>
                    <div className="text-[#6B7069] mt-0.5">Hard per-video &amp; pool limits</div>
                  </div>
                  <div>
                    <div className="font-semibold text-[#141713]">Authorized stems</div>
                    <div className="text-[#6B7069] mt-0.5">Explicit IP &amp; #ad rules</div>
                  </div>
                </div>
              </div>

              {/* Right Column — Realistic Product Preview */}
              <div className="lg:col-span-6 min-w-0">
                <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-5 shadow-[0_2px_8px_rgba(20,23,19,0.04)] space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E5DF]">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#6B7069]">
                        Campaign Console Preview
                      </span>
                    </div>
                    <Badge variant={repo.kind === "demo" ? "demo" : "neutral"}>
                      {repo.kind === "demo" ? "Demo Campaign Data" : "Test Mode"}
                    </Badge>
                  </div>

                  {heroCampaign ? (
                    <>
                      <div className="flex items-start gap-4">
                        <Image
                          src={heroCampaign.coverArtworkUrl || "/artwork/cover-01.svg"}
                          alt={`${heroCampaign.songTitle || heroCampaign.title} cover artwork`}
                          width={80}
                          height={80}
                          className="h-20 w-20 rounded-[8px] border border-[#E2E5DF] object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wider text-[#244D37]">
                              {heroCampaign.artistOrBrandName}
                            </span>
                            <span className="rounded-[4px] bg-[#eef9d4] border border-[#b6df5c] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#1f3b26]">
                              {formatCents(heroCampaign.rewardRatePer1kCents)} / 1K views
                            </span>
                          </div>
                          <h2 className="mt-1 text-lg font-bold text-[#141713] truncate">
                            {heroCampaign.songTitle || heroCampaign.title}
                          </h2>
                          <p className="text-xs text-[#6B7069] mt-0.5">
                            {heroCampaign.supportedPlatforms.join(" · ")} · Max{" "}
                            {formatCents(heroCampaign.maxRewardPerSubmissionCents)} / submission
                          </p>
                        </div>
                      </div>

                      {heroAudio && (
                        <AudioPreviewPlayer src={heroAudio.fileUrl} title={heroAudio.title} />
                      )}

                      <div className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#494E48]">Campaign metrics</span>
                          <span className="font-mono font-semibold tabular-nums text-[#244D37]">
                            {formatCompactNumber(heroCampaign.totalEligibleViews)} eligible views
                          </span>
                        </div>
                        <div className="pt-2 border-t border-[#E2E5DF] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B7069] font-mono tabular-nums">
                          <span>
                            Pool left: {formatCents(getRemainingPoolCents(heroCampaign.budget))}
                          </span>
                          <span>Submissions: {heroCampaign.submissionCount}</span>
                          <span>Fee: {(settings.platformFeeBps / 100).toFixed(0)}%</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="rounded-[8px] border border-dashed border-[#E2E5DF] bg-[#F8F9F6] p-6 text-center space-y-3">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#E2E5DF]">
                        <Play className="h-4 w-4 text-[#244D37]" />
                      </div>
                      <div className="space-y-1">
                        <h2 className="text-sm font-semibold text-[#141713]">
                          No active campaigns published yet
                        </h2>
                        <p className="text-xs text-[#6B7069] max-w-sm mx-auto">
                          Create a test campaign as an advertiser and approve it as an admin to see live campaign cards, audio assets, and submission tracking here.
                        </p>
                      </div>
                      <div className="pt-1 flex flex-wrap justify-center gap-2">
                        <Button asChild size="sm" variant="primaryGreen">
                          <Link href="/auth/sign-up?role=advertiser">Create test campaign</Link>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <Link href="/campaigns">View marketplace</Link>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* AUDIENCE SECTIONS — Distinct Layouts */}
        <section id="for-artists" className="border-b border-[#E2E5DF] bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5 min-w-0 space-y-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#244D37]">
                  For Artists &amp; Labels
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141713]">
                  Controlled campaign budgets with creator-level accountability.
                </h2>
                <p className="text-sm leading-relaxed text-[#494E48]">
                  Fund a release campaign once, define clear creative and disclosure guidelines, and approve creator submissions before performance payouts accrue. Every dollar in your reward pool is tracked down to minor currency units.
                </p>
                <div className="pt-2">
                  <Button asChild variant="primaryGreen">
                    <Link href="/auth/sign-up?role=advertiser">Create an advertiser account</Link>
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-7 min-w-0 grid sm:grid-cols-2 gap-4">
                {[
                  {
                    title: "Structured Campaign Creation",
                    body: "Upload authorized stems, cover art, required captions, and prohibited-content guardrails in a guided 7-step setup.",
                  },
                  {
                    title: "Pre-Funded Budget Isolation",
                    body: "Set exact reward rates per 1,000 eligible views and per-submission caps so spending never exceeds your approved pool.",
                  },
                  {
                    title: "Creator Moderation Queue",
                    body: "Inspect creator channels, verify #ad disclosures, and approve or request revisions before a post enters reward tracking.",
                  },
                  {
                    title: "Shareable Campaign Reporting",
                    body: "Export authorized CSV performance tables or generate revocable read-only report links for label teams and managers.",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-[10px] border border-[#E2E5DF] bg-[#F8F9F6] p-5"
                  >
                    <h3 className="text-sm font-semibold text-[#141713]">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#6B7069]">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="for-creators" className="border-b border-[#E2E5DF] bg-[#101410] text-[#F8F9F6] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 min-w-0 order-2 lg:order-1">
                <div className="rounded-[10px] border border-[#242C23] bg-[#161B15] divide-y divide-[#242C23]">
                  {[
                    {
                      step: "Discovery",
                      detail: "Filter active music & clipping briefs by category, supported platform, reward rate, and remaining pool.",
                    },
                    {
                      step: "Authorized Assets",
                      detail: "Preview stems in-browser and download rights-cleared audio and video kits directly from the campaign brief.",
                    },
                    {
                      step: "Submission Timeline",
                      detail: "Track every video from Submitted and Under Review through Tracking Performance and Reward Approved.",
                    },
                    {
                      step: "Transparent Ledger",
                      detail: "Inspect exact view snapshots, per-submission caps, and itemized payout history in integer-precision USD.",
                    },
                  ].map((row) => (
                    <div key={row.step} className="p-4 flex items-start gap-4">
                      <span className="mt-0.5 rounded-[4px] bg-[#244D37] px-2 py-0.5 text-[11px] font-semibold text-[#C7F36B] shrink-0">
                        {row.step}
                      </span>
                      <p className="text-xs leading-relaxed text-[#C9CEC5]">{row.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0 order-1 lg:order-2 space-y-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#C7F36B]">
                  For Creators &amp; Editors
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8F9F6]">
                  Turn original short-form editing into transparent, trackable rewards.
                </h2>
                <p className="text-sm leading-relaxed text-[#A8AEA4]">
                  Browse verified briefs across Anime, Gaming, Cars, Sports, Movies, Fitness, and Music. Publish eligible YouTube Shorts or Instagram Reels using cleared audio, and track verified views without guesswork.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <Button asChild variant="accent">
                    <Link href="/auth/sign-up?role=creator">Join as a creator</Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="border-[#2E382D] bg-transparent text-[#F8F9F6] hover:bg-[#1B221A]"
                  >
                    <Link href="/campaigns">Browse open briefs</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CAMPAIGN SHOWCASE — Horizontal Row */}
        <section className="border-b border-[#E2E5DF] bg-[#F8F9F6] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#244D37]">
                    Campaign Showcase
                  </span>
                  {repo.kind === "demo" && <Badge variant="demo">Demo Campaigns</Badge>}
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141713]">
                  Explore active campaign briefs
                </h2>
                <p className="text-sm text-[#6B7069] mt-1">
                  {repo.kind === "demo"
                    ? `Sample briefs showing how campaigns appear in ${BRAND_CONFIG.name}.`
                    : `Browse active campaign briefs currently open inside ${BRAND_CONFIG.name}.`}
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/campaigns">
                  Explore all campaigns
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>

            {showcaseCampaigns.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-[#E2E5DF] bg-white p-8 text-center space-y-3">
                <h3 className="text-sm font-semibold text-[#141713]">
                  No active campaigns published yet
                </h3>
                <p className="text-xs text-[#6B7069] max-w-md mx-auto">
                  When an advertiser creates a campaign and an admin approves it, it appears here automatically.
                </p>
                <div className="pt-1">
                  <Button asChild variant="primaryGreen" size="sm">
                    <Link href="/campaigns">Open campaign marketplace</Link>
                  </Button>
                </div>
              </div>
            ) : (
            <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory">
              {showcaseCampaigns.map((camp) => {
                const remaining = getRemainingPoolCents(camp.budget);
                return (
                  <Link
                    key={camp.id}
                    href={`/campaigns/${camp.id}`}
                    className="group w-[300px] sm:w-[320px] shrink-0 snap-start rounded-[10px] border border-[#E2E5DF] bg-white overflow-hidden transition-colors hover:border-[#244D37]"
                  >
                    <div className="relative aspect-[16/10] bg-[#141713] overflow-hidden border-b border-[#E2E5DF]">
                      <Image
                        src={camp.coverArtworkUrl}
                        alt={`${camp.songTitle || camp.title} cover artwork`}
                        fill
                        className="h-full w-full object-cover"
                      />
                      {camp.isDemo && (
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <Badge variant="demo">Demo Campaign</Badge>
                        </div>
                      )}
                      <div className="absolute top-2.5 right-2.5">
                        <CampaignStatusBadge status={camp.status} />
                      </div>
                    </div>

                    <div className="p-4 space-y-3">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#244D37]">
                          {camp.artistOrBrandName}
                        </div>
                        <h3 className="text-sm font-bold text-[#141713] truncate group-hover:text-[#244D37]">
                          {camp.songTitle || camp.title}
                        </h3>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-2.5 text-xs">
                        <div>
                          <div className="text-[10px] text-[#6B7069]">Reward / 1K views</div>
                          <div className="font-mono font-bold tabular-nums text-[#141713]">
                            {formatCents(camp.rewardRatePer1kCents)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7069]">Available pool</div>
                          <div className="font-mono font-bold tabular-nums text-[#244D37]">
                            {formatCents(remaining, { compact: true })}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {camp.categories.slice(0, 3).map((cat) => (
                          <span
                            key={cat}
                            className="rounded-[4px] border border-[#E2E5DF] bg-[#F8F9F6] px-1.5 py-0.5 text-[10px] text-[#494E48]"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-[#E2E5DF] flex items-center justify-between text-[11px] text-[#6B7069]">
                        <span className="capitalize">{camp.supportedPlatforms.join(" · ")}</span>
                        <span className="font-medium text-[#141713] group-hover:underline">
                          Inspect brief →
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
            )}
          </div>
        </section>

        {/* HOW IT WORKS — 4 Numbered Steps */}
        <section id="how-it-works" className="border-b border-[#E2E5DF] bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#244D37] mb-2">
                How It Works
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141713]">
                Four structured steps from brief to verified payout
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  num: "01",
                  title: "Advertisers create campaigns.",
                  body: "Artists, labels, or agencies configure creative rules, upload authorized audio or clip kits, and fund a capped reward pool.",
                },
                {
                  num: "02",
                  title: "Creators discover and join campaigns.",
                  body: "Verified editors browse briefs by niche, listen to audio previews, inspect reward caps, and accept campaign terms.",
                },
                {
                  num: "03",
                  title: "Creators publish eligible promotional content.",
                  body: "Creators publish compliant short-form videos with required disclosures and submit URLs for moderation.",
                },
                {
                  num: "04",
                  title: "Approved performance determines rewards.",
                  body: "Eligible views tracked within the campaign window determine rewards up to per-submission and pool limits.",
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="rounded-[10px] border border-[#E2E5DF] bg-[#F8F9F6] p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="font-mono text-xs font-bold text-[#244D37] mb-3">{step.num}</div>
                    <h3 className="text-sm font-bold text-[#141713] leading-snug">{step.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#6B7069]">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ADVERTISER BENEFITS */}
        <section className="border-b border-[#E2E5DF] bg-[#F8F9F6] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4 space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#244D37]">
                  Built For Music Teams
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-[#141713]">
                  Operational rigor across every release cycle.
                </h2>
                <p className="text-sm text-[#6B7069]">
                  Designed around financial safety, content governance, and clean data exports.
                </p>
              </div>

              <div className="lg:col-span-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  {
                    icon: ShieldCheck,
                    title: "Transparent campaign budgets",
                    desc: "View funded totals, platform fee deductions, reserved pools, and settled payouts in real time.",
                  },
                  {
                    icon: Sparkles,
                    title: "Performance-based creator rewards",
                    desc: "Pay only for approved submissions achieving verified eligible views within your campaign dates.",
                  },
                  {
                    icon: SlidersHorizontal,
                    title: "Flexible campaign requirements",
                    desc: "Specify platforms, minimum duration, required captions, disclosures, and prohibited themes.",
                  },
                  {
                    icon: Check,
                    title: "Content moderation",
                    desc: "Every campaign and creator submission passes structured review with audit-logged decisions.",
                  },
                  {
                    icon: Check,
                    title: "Measurable results",
                    desc: "Historical view snapshots track velocity and flag sudden anomalies before rewards are finalized.",
                  },
                  {
                    icon: Check,
                    title: "Detailed reporting",
                    desc: "Download CSV performance exports or share revocable campaign report links with stakeholders.",
                  },
                ].map((b) => (
                  <div
                    key={b.title}
                    className="rounded-[10px] border border-[#E2E5DF] bg-white p-4 space-y-2"
                  >
                    <h3 className="text-[13px] font-semibold text-[#141713]">{b.title}</h3>
                    <p className="text-xs leading-relaxed text-[#6B7069]">{b.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* PRICING */}
        <section id="pricing" className="bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#244D37]">
                  Transparent Pricing
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141713]">
                  Simple percentage commission. No hidden retainers.
                </h2>
                <p className="text-sm leading-relaxed text-[#494E48]">
                  Advertisers fund their campaign budget upfront. An illustrative {(settings.platformFeeBps / 100).toFixed(0)}% platform commission covers moderation, tracking operations, and infrastructure, while {(100 - settings.platformFeeBps / 100).toFixed(0)}% goes directly into the creator reward pool.
                </p>
                <ul className="space-y-2 text-xs text-[#494E48]">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[#20864D]" />
                    Free for creators to join and browse open briefs
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[#20864D]" />
                    No guaranteed view volume or earnings projections
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[#20864D]" />
                    Unused reward pool balances are governed by our Refund Policy
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-7">
                <PricingCalculator feeBps={settings.platformFeeBps} />
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
