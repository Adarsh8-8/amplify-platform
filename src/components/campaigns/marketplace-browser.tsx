"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";
import {
  CONTENT_CATEGORIES,
  type CampaignWithDetails,
  type SocialPlatform,
} from "@/types/domain";
import { formatCents } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AudioPreviewPlayer } from "@/components/shared/audio-player";
import { Badge, CampaignStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

function remainingPool(c: CampaignWithDetails) {
  return Math.max(
    0,
    c.budget.rewardPoolCents - (c.budget.reservedCents + c.budget.paidCents + c.budget.refundedCents)
  );
}

export function MarketplaceBrowser({
  campaigns,
  basePath = "/campaigns",
  initialQuery = "",
}: {
  campaigns: CampaignWithDetails[];
  basePath?: "/campaigns" | "/creator/campaigns";
  initialQuery?: string;
}) {
  const [query, setQuery] = React.useState(initialQuery);
  const [category, setCategory] = React.useState<string>("all");
  const [platform, setPlatform] = React.useState<SocialPlatform | "all">("all");
  const [status, setStatus] = React.useState<string>("all");
  const [minRateCents, setMinRateCents] = React.useState<number>(0);
  const [campaignType, setCampaignType] = React.useState<string>("all");
  const [sortBy, setSortBy] = React.useState<"newest" | "highest_reward" | "available_budget">("newest");
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");

  const featured = React.useMemo(
    () => campaigns.filter((c) => c.isFeatured && c.status === "active").slice(0, 3),
    [campaigns]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = campaigns.filter((c) => {
      if (status !== "all" && c.status !== status) return false;
      if (campaignType !== "all" && c.campaignType !== campaignType) return false;
      if (category !== "all" && !c.categories.includes(category as never)) return false;
      if (platform !== "all" && !c.supportedPlatforms.includes(platform)) return false;
      if (minRateCents > 0 && c.rewardRatePer1kCents < minRateCents) return false;
      if (q) {
        const hay = `${c.title} ${c.artistOrBrandName} ${c.songTitle ?? ""} ${c.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "highest_reward") {
      sorted.sort((a, b) => b.rewardRatePer1kCents - a.rewardRatePer1kCents);
    } else if (sortBy === "available_budget") {
      sorted.sort((a, b) => remainingPool(b) - remainingPool(a));
    } else {
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return sorted;
  }, [campaigns, query, category, platform, status, minRateCents, campaignType, sortBy]);

  const resetFilters = () => {
    setQuery("");
    setCategory("all");
    setPlatform("all");
    setStatus("all");
    setMinRateCents(0);
    setCampaignType("all");
    setSortBy("newest");
  };

  return (
    <div className="space-y-8">
      {/* Featured Campaigns Strip */}
      {featured.length > 0 && !query && category === "all" && platform === "all" && status === "all" && (
        <section aria-label="Featured campaigns" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#141713]">Featured Campaigns</h2>
              <Badge variant="demo">Demo</Badge>
            </div>
            <span className="text-xs text-[#6B7069]">Prioritized music briefs</span>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {featured.map((c) => {
              const audio = c.assets.find((a) => a.assetType === "audio_preview");
              return (
                <div
                  key={c.id}
                  className="rounded-[10px] border border-[#244D37]/30 bg-white p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <Image
                      src={c.coverArtworkUrl}
                      alt={c.songTitle || c.title}
                      width={64}
                      height={64}
                      className="h-16 w-16 rounded-[8px] border border-[#E2E5DF] object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-[#244D37] truncate">
                          {c.artistOrBrandName}
                        </span>
                        <Badge variant="accent">{formatCents(c.rewardRatePer1kCents)}/1K</Badge>
                      </div>
                      <Link
                        href={`${basePath}/${c.id}`}
                        className="mt-0.5 block text-sm font-bold text-[#141713] hover:text-[#244D37] truncate"
                      >
                        {c.songTitle || c.title}
                      </Link>
                      <div className="mt-1 text-[11px] text-[#6B7069] font-mono tabular-nums">
                        Pool left: {formatCents(remainingPool(c))}
                      </div>
                    </div>
                  </div>
                  {audio && <AudioPreviewPlayer src={audio.fileUrl} compact />}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Filters Toolbar */}
      <section className="rounded-[10px] border border-[#E2E5DF] bg-white p-4 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#6B7069] absolute left-3 top-2.5 pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by song title, artist, or brief keywords..."
              className="pl-9"
              aria-label="Search campaigns"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={campaignType}
              onChange={(e) => setCampaignType(e.target.value)}
              className="w-40"
              aria-label="Filter by campaign type"
            >
              <option value="all">All types</option>
              <option value="music_promotion">Music promotion</option>
              <option value="content_clipping">Content clipping</option>
              <option value="logo_promotion">Logo promotion</option>
              <option value="ugc_campaign">UGC campaign</option>
            </Select>

            <Select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as SocialPlatform | "all")}
              className="w-36"
              aria-label="Filter by platform"
            >
              <option value="all">All platforms</option>
              <option value="youtube">YouTube</option>
              <option value="instagram">Instagram</option>
            </Select>

            <Select
              value={String(minRateCents)}
              onChange={(e) => setMinRateCents(Number(e.target.value))}
              className="w-40"
              aria-label="Filter by minimum reward rate"
            >
              <option value="0">Any reward rate</option>
              <option value="120">$1.20+ / 1K views</option>
              <option value="150">$1.50+ / 1K views</option>
              <option value="180">$1.80+ / 1K views</option>
            </Select>

            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-32"
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </Select>

            <Select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "newest" | "highest_reward" | "available_budget")
              }
              className="w-44"
              aria-label="Sort campaigns"
            >
              <option value="newest">Sort: Newest</option>
              <option value="highest_reward">Sort: Highest reward</option>
              <option value="available_budget">Sort: Available budget</option>
            </Select>

            <div className="inline-flex rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={cn(
                  "rounded-[4px] p-1.5 cursor-pointer",
                  viewMode === "grid" ? "bg-white text-[#141713] shadow-xs" : "text-[#6B7069]"
                )}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                className={cn(
                  "rounded-[4px] p-1.5 cursor-pointer",
                  viewMode === "list" ? "bg-white text-[#141713] shadow-xs" : "text-[#6B7069]"
                )}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B7069] mr-1 shrink-0">
            <SlidersHorizontal className="h-3 w-3" /> Categories:
          </span>
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={cn(
              "rounded-[5px] border px-2.5 py-1 text-xs font-medium shrink-0 transition-colors cursor-pointer",
              category === "all"
                ? "border-[#141713] bg-[#141713] text-[#F8F9F6]"
                : "border-[#E2E5DF] bg-[#F8F9F6] text-[#494E48] hover:bg-[#F1F3EE]"
            )}
          >
            All
          </button>
          {CONTENT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "rounded-[5px] border px-2.5 py-1 text-xs font-medium shrink-0 transition-colors cursor-pointer",
                category === cat
                  ? "border-[#244D37] bg-[#244D37] text-[#C7F36B]"
                  : "border-[#E2E5DF] bg-white text-[#494E48] hover:bg-[#F1F3EE]"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-[#6B7069]">
        <span>
          Showing <strong className="text-[#141713] font-mono tabular-nums">{filtered.length}</strong>{" "}
          {filtered.length === 1 ? "campaign" : "campaigns"}
        </span>
        {(query || category !== "all" || platform !== "all" || status !== "all" || minRateCents > 0 || campaignType !== "all") && (
          <button
            type="button"
            onClick={resetFilters}
            className="font-medium text-[#244D37] hover:underline cursor-pointer"
          >
            Clear all filters
          </button>
        )}
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-[#141713]">No campaigns match your filters</p>
          <p className="text-xs text-[#6B7069]">
            Try broadening your content category, reward threshold, or platform selection.
          </p>
          <Button variant="outline" size="sm" onClick={resetFilters}>
            Reset filters
          </Button>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((camp) => {
            const audio = camp.assets.find((a) => a.assetType === "audio_preview");
            const pool = remainingPool(camp);
            return (
              <div
                key={camp.id}
                className="rounded-[10px] border border-[#E2E5DF] bg-white overflow-hidden flex flex-col justify-between transition-colors hover:border-[#244D37]"
              >
                <div>
                  <Link href={`${basePath}/${camp.id}`} className="block relative aspect-[16/10] bg-[#141713] border-b border-[#E2E5DF]">
                    <Image
                      src={camp.coverArtworkUrl}
                      alt={`${camp.songTitle || camp.title} artwork`}
                      fill
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      {camp.isDemo && <Badge variant="demo">Demo</Badge>}
                      <Badge variant="neutral" className="bg-white/95">
                        {camp.campaignType === "content_clipping" ? "Clipping" : "Music"}
                      </Badge>
                    </div>
                    <div className="absolute top-2.5 right-2.5">
                      <CampaignStatusBadge status={camp.status} />
                    </div>
                  </Link>

                  <div className="p-4 space-y-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#244D37]">
                        {camp.artistOrBrandName}
                      </div>
                      <Link
                        href={`${basePath}/${camp.id}`}
                        className="mt-0.5 block text-sm font-bold text-[#141713] hover:text-[#244D37] truncate"
                      >
                        {camp.title}
                      </Link>
                    </div>

                    {audio && <AudioPreviewPlayer src={audio.fileUrl} compact />}

                    <div className="grid grid-cols-2 gap-2 rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-2.5 text-xs">
                      <div>
                        <div className="text-[10px] text-[#6B7069]">Rate / 1K views</div>
                        <div className="font-mono font-bold tabular-nums text-[#141713]">
                          {formatCents(camp.rewardRatePer1kCents)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#6B7069]">Pool remaining</div>
                        <div className="font-mono font-bold tabular-nums text-[#244D37]">
                          {formatCents(pool, { compact: true })}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {camp.categories.slice(0, 3).map((cat) => (
                        <span
                          key={cat}
                          className="rounded-[4px] border border-[#E2E5DF] bg-white px-1.5 py-0.5 text-[10px] text-[#494E48]"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-[#E2E5DF] bg-[#F8F9F6] flex items-center justify-between text-xs">
                  <span className="text-[#6B7069] capitalize">
                    {camp.supportedPlatforms.join(" · ")}
                  </span>
                  <Link
                    href={`${basePath}/${camp.id}`}
                    className="font-semibold text-[#141713] hover:text-[#244D37]"
                  >
                    View brief →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-[10px] border border-[#E2E5DF] bg-white divide-y divide-[#E2E5DF]">
          {filtered.map((camp) => {
            const audio = camp.assets.find((a) => a.assetType === "audio_preview");
            const pool = remainingPool(camp);
            return (
              <div
                key={camp.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F8F9F6]/60 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <Image
                    src={camp.coverArtworkUrl}
                    alt={camp.title}
                    width={64}
                    height={64}
                    className="h-16 w-16 rounded-[8px] border border-[#E2E5DF] object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#244D37]">
                        {camp.artistOrBrandName}
                      </span>
                      {camp.isDemo && <Badge variant="demo">Demo</Badge>}
                      <CampaignStatusBadge status={camp.status} />
                    </div>
                    <Link
                      href={`${basePath}/${camp.id}`}
                      className="block text-sm font-bold text-[#141713] hover:text-[#244D37] truncate"
                    >
                      {camp.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#6B7069]">
                      <span className="capitalize">{camp.supportedPlatforms.join(" · ")}</span>
                      <span>·</span>
                      <span>{camp.categories.slice(0, 3).join(", ")}</span>
                    </div>
                  </div>
                </div>

                {audio && (
                  <div className="w-full md:w-52 shrink-0">
                    <AudioPreviewPlayer src={audio.fileUrl} compact />
                  </div>
                )}

                <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold tabular-nums text-[#141713]">
                      {formatCents(camp.rewardRatePer1kCents)} / 1K
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-[#244D37]">
                      {formatCents(pool)} left
                    </div>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`${basePath}/${camp.id}`}>Inspect</Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
