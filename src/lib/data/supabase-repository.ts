import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Campaign,
  CampaignBudget,
  CampaignWithDetails,
  PayoutRequest,
  PlatformSettings,
  SessionUser,
  SocialPlatform,
  Submission,
  SubmissionStatus,
} from "@/types/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isLivePaymentsEnabled, isYouTubeConfigured } from "@/lib/supabase/config";
import { calculateEligibleRewardCents } from "@/lib/format";
import { fetchYouTubeVideosBatch, parseSocialVideoUrl } from "@/lib/platforms";
import {
  getRemainingPoolCents,
  RepositoryError,
  type AdminDashboardData,
  type AdvertiserDashboardData,
  type CampaignListFilters,
  type CreateCampaignInput,
  type CreatorBalanceSummary,
  type CreatorDashboardData,
  type MarketplaceRepository,
} from "./repository-interface";
import {
  mapAuditLog,
  mapCampaign,
  mapCampaignAsset,
  mapCampaignBudget,
  mapCampaignParticipant,
  mapCampaignRequirements,
  mapLedgerEntry,
  mapNotification,
  mapOrganization,
  mapPaymentTransaction,
  mapPayoutRequest,
  mapPerformanceSnapshot,
  mapPlatformSettings,
  mapProfile,
  mapRefund,
  mapReportLink,
  mapSocialAccount,
  mapSubmission,
  mapSupportTicket,
  mapUserRole,
  type DbRow,
} from "./supabase-mappers";

function assertSbError(error: { message: string; code?: string } | null, fallback = "Database error"): void {
  if (!error) return;
  if (error.code === "23505") {
    throw new RepositoryError("Duplicate record violates uniqueness constraint.", 409);
  }
  if (error.message.includes("FORBIDDEN")) {
    throw new RepositoryError("Forbidden", 403);
  }
  if (error.code === "42501") {
    throw new RepositoryError("Permission denied by database security policy.", 403);
  }
  if (error.code === "PGRST116") {
    throw new RepositoryError("Record not found.", 404);
  }
  throw new RepositoryError(error.message || fallback, 500);
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class SupabaseRepository implements MarketplaceRepository {
  readonly kind = "supabase" as const;

  private async getClient(): Promise<SupabaseClient> {
    const client = await createSupabaseServerClient();
    if (!client) {
      throw new RepositoryError("Supabase server client is not configured.", 503);
    }
    return client;
  }

  private async hydrateCampaigns(
    supabase: SupabaseClient,
    rows: DbRow[]
  ): Promise<CampaignWithDetails[]> {
    if (rows.length === 0) return [];
    const campaigns = rows.map(mapCampaign);
    const ids = campaigns.map((c) => c.id);
    const orgIds = Array.from(new Set(campaigns.map((c) => c.organizationId)));

    const [
      { data: orgRows, error: orgErr },
      { data: budgetRows, error: budErr },
      { data: reqRows, error: reqErr },
      { data: assetRows, error: assetErr },
      { data: statsRows },
    ] = await Promise.all([
      supabase.from("organizations").select("*").in("id", orgIds),
      supabase.from("campaign_budgets").select("*").in("campaign_id", ids),
      supabase.from("campaign_requirements").select("*").in("campaign_id", ids),
      supabase.from("campaign_assets").select("*").in("campaign_id", ids),
      supabase.rpc("get_public_campaign_stats", { p_campaign_ids: ids }),
    ]);

    assertSbError(orgErr, "Failed to load organizations");
    assertSbError(budErr, "Failed to load campaign budgets");
    assertSbError(reqErr, "Failed to load campaign requirements");
    assertSbError(assetErr, "Failed to load campaign assets");

    const orgMap = new Map((orgRows ?? []).map((r) => [String(r.id), mapOrganization(r)]));
    const budgetMap = new Map(
      (budgetRows ?? []).map((r) => [String(r.campaign_id), mapCampaignBudget(r)])
    );
    const reqMap = new Map(
      (reqRows ?? []).map((r) => [String(r.campaign_id), mapCampaignRequirements(r)])
    );
    const assetsByCamp = new Map<string, ReturnType<typeof mapCampaignAsset>[]>();
    for (const r of assetRows ?? []) {
      const mapped = mapCampaignAsset(r);
      const storagePath = r.storage_path as string | null;
      if (storagePath && mapped.assetType !== "cover_art" && mapped.assetType !== "brand_logo") {
        const { data: signed } = await supabase.storage
          .from("campaign-assets")
          .createSignedUrl(storagePath, 3600);
        if (signed?.signedUrl) {
          mapped.fileUrl = signed.signedUrl;
        }
      }
      const arr = assetsByCamp.get(mapped.campaignId) ?? [];
      arr.push(mapped);
      assetsByCamp.set(mapped.campaignId, arr);
    }

    const statsMap = new Map<
      string,
      { participantCount: number; submissionCount: number; totalEligibleViews: number }
    >();
    for (const st of (statsRows as DbRow[]) ?? []) {
      statsMap.set(String(st.campaign_id), {
        participantCount: Number(st.participant_count ?? 0),
        submissionCount: Number(st.submission_count ?? 0),
        totalEligibleViews: Number(st.total_eligible_views ?? 0),
      });
    }

    return campaigns.map((c) => {
      const budget: CampaignBudget = budgetMap.get(c.id) ?? {
        id: `missing-budget-${c.id}`,
        campaignId: c.id,
        totalFundingCents: 0,
        platformFeeBps: 2000,
        platformFeeCents: 0,
        rewardPoolCents: 0,
        reservedCents: 0,
        paidCents: 0,
        refundedCents: 0,
        currency: "USD",
        updatedAt: c.updatedAt,
      };
      const stats = statsMap.get(c.id) ?? {
        participantCount: 0,
        submissionCount: 0,
        totalEligibleViews: 0,
      };
      return {
        ...c,
        organization: orgMap.get(c.organizationId) ?? null,
        budget,
        requirements: reqMap.get(c.id) ?? {
          id: `missing-req-${c.id}`,
          campaignId: c.id,
          requiredCaption: "",
          requiredHashtags: [],
          disclosureText: "#ad #sponsored",
          minVideoDurationSeconds: 15,
          contentGuidelines: [],
          prohibitedContent: [],
          exampleSubmissionUrls: [],
          ipPermissionConfirmed: true,
        },
        assets: assetsByCamp.get(c.id) ?? [],
        participantCount: stats.participantCount,
        submissionCount: stats.submissionCount,
        totalEligibleViews: stats.totalEligibleViews,
      };
    });
  }

  async getPlatformSettings(): Promise<PlatformSettings> {
    const supabase = await this.getClient();
    const { data, error } = await supabase.from("platform_settings").select("*").eq("id", 1).single();
    assertSbError(error, "Failed to load platform settings");
    return mapPlatformSettings(data as DbRow);
  }

  async listCampaigns(filters?: CampaignListFilters): Promise<CampaignWithDetails[]> {
    const supabase = await this.getClient();
    let query = supabase.from("campaigns").select("*");

    if (!filters?.includeNonPublic) {
      query = query.in("status", ["active", "completed"]);
    }
    if (filters?.status && filters.status !== "all") {
      query = query.eq("status", filters.status);
    }
    if (filters?.campaignType && filters.campaignType !== "all") {
      query = query.eq("campaign_type", filters.campaignType);
    }
    if (filters?.category && filters.category !== "all") {
      query = query.contains("categories", [filters.category]);
    }
    if (filters?.platform && filters.platform !== "all") {
      query = query.contains("supported_platforms", [filters.platform]);
    }
    if (filters?.minRateCents && filters.minRateCents > 0) {
      query = query.gte("reward_rate_per_1k_cents", filters.minRateCents);
    }
    if (process.env.DISABLE_DEMO_MODE === "true") {
      query = query.eq("is_demo", false);
    }

    const { data, error } = await query.order("created_at", { ascending: false });
    assertSbError(error, "Failed to list campaigns");

    let hydrated = await this.hydrateCampaigns(supabase, (data as DbRow[]) ?? []);

    if (filters?.query && filters.query.trim().length > 0) {
      const q = filters.query.trim().toLowerCase();
      hydrated = hydrated.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.artistOrBrandName.toLowerCase().includes(q) ||
          (c.songTitle ?? "").toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      );
    }

    const sort = filters?.sort ?? "newest";
    if (sort === "highest_reward") {
      hydrated.sort((a, b) => b.rewardRatePer1kCents - a.rewardRatePer1kCents);
    } else if (sort === "available_budget") {
      hydrated.sort((a, b) => getRemainingPoolCents(b.budget) - getRemainingPoolCents(a.budget));
    }

    return hydrated;
  }

  async getCampaignById(idOrSlug: string): Promise<CampaignWithDetails | null> {
    const supabase = await this.getClient();
    const col = UUID_REGEX.test(idOrSlug) ? "id" : "slug";
    const { data, error } = await supabase.from("campaigns").select("*").eq(col, idOrSlug).maybeSingle();
    assertSbError(error, "Failed to fetch campaign");
    if (!data) return null;
    const hydrated = await this.hydrateCampaigns(supabase, [data as DbRow]);
    return hydrated[0] ?? null;
  }

  async isUserJoinedCampaign(campaignId: string, creatorId: string): Promise<boolean> {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("campaign_participants")
      .select("id")
      .eq("campaign_id", campaignId)
      .eq("creator_id", creatorId)
      .eq("status", "active")
      .maybeSingle();
    assertSbError(error, "Failed checking campaign participation");
    return Boolean(data);
  }

  async joinCampaign(campaignId: string, creatorId: string) {
    const supabase = await this.getClient();
    const { data: camp, error: campErr } = await supabase
      .from("campaigns")
      .select("id, status")
      .eq("id", campaignId)
      .maybeSingle();
    assertSbError(campErr, "Failed to verify campaign");
    if (!camp) throw new RepositoryError("Campaign not found", 404);
    if (camp.status !== "active") {
      throw new RepositoryError("Campaign is not currently accepting participants", 400);
    }

    const { data: existing, error: existingErr } = await supabase
      .from("campaign_participants")
      .select("*")
      .eq("campaign_id", campaignId)
      .eq("creator_id", creatorId)
      .maybeSingle();
    assertSbError(existingErr, "Failed checking campaign participation");

    if (existing) {
      if (existing.status !== "active") {
        throw new RepositoryError("Your participation in this campaign is restricted.", 403);
      }
      return mapCampaignParticipant(existing as DbRow);
    }

    const { data, error } = await supabase
      .from("campaign_participants")
      .insert({
        campaign_id: campaignId,
        creator_id: creatorId,
        status: "active",
        accepted_terms_at: new Date().toISOString(),
      })
      .select("*")
      .single();
    assertSbError(error, "Failed to join campaign");
    return mapCampaignParticipant(data as DbRow);
  }

  async createCampaign(params: { user: SessionUser; input: CreateCampaignInput }) {
    const supabase = await this.getClient();
    const { data: mem, error: memErr } = await supabase
      .from("organization_memberships")
      .select("organization_id")
      .eq("user_id", params.user.id)
      .limit(1)
      .maybeSingle();
    assertSbError(memErr, "Failed checking organization membership");
    if (!mem?.organization_id) {
      throw new RepositoryError(
        "Complete advertiser organization onboarding before launching a campaign.",
        400
      );
    }

    const { data: campaignId, error } = await supabase.rpc("create_campaign_atomic", {
      p_actor_id: params.user.id,
      p_org_id: mem.organization_id,
      p_campaign_type: params.input.campaignType,
      p_title: params.input.title,
      p_artist_or_brand: params.input.artistOrBrandName,
      p_song_title: params.input.songTitle ?? "",
      p_description: params.input.description,
      p_creative_brief: params.input.creativeBrief,
      p_cover_artwork_url: params.input.coverArtworkUrl,
      p_audio_asset_url: params.input.audioAssetUrl ?? "",
      p_audio_asset_title: params.input.audioAssetTitle ?? "",
      p_destination_url: params.input.destinationUrl ?? "",
      p_categories: params.input.categories,
      p_platforms: params.input.supportedPlatforms,
      p_required_caption: params.input.requiredCaption,
      p_required_hashtags: params.input.requiredHashtags,
      p_disclosure_text: params.input.disclosureText,
      p_content_guidelines: params.input.contentGuidelines,
      p_prohibited_content: params.input.prohibitedContent,
      p_min_duration: params.input.minVideoDurationSeconds,
      p_deadline_days: params.input.deadlineDays,
      p_total_funding_cents: params.input.totalFundingCents,
      p_rate_per_1k_cents: params.input.rewardRatePer1kCents,
      p_max_reward_per_sub_cents: params.input.maxRewardPerSubmissionCents,
      p_min_eligible_views: params.input.minEligibleViews,
      p_submit_for_moderation: params.input.submitForModeration,
    });
    assertSbError(error, "Failed to create campaign");

    const created = await this.getCampaignById(String(campaignId));
    if (!created) throw new RepositoryError("Created campaign could not be loaded", 500);
    return created;
  }

  async submitVideo(params: {
    campaignId: string;
    creatorId: string;
    videoUrl: string;
    captionSnapshot?: string;
    resubmissionOf?: string;
    isDemoUser: boolean;
  }): Promise<Submission> {
    const parsed = parseSocialVideoUrl(params.videoUrl);
    if (!parsed) {
      throw new RepositoryError(
        "Enter a valid YouTube (watch/shorts/youtu.be) or Instagram (reel/p) video URL",
        400
      );
    }

    const supabase = await this.getClient();
    const { data: camp, error: campErr } = await supabase
      .from("campaigns")
      .select("id, title, song_title, status, supported_platforms, created_by, is_demo")
      .eq("id", params.campaignId)
      .maybeSingle();
    assertSbError(campErr, "Failed to fetch campaign");
    if (!camp) throw new RepositoryError("Campaign not found", 404);
    if (camp.status !== "active") {
      throw new RepositoryError("Campaign is not accepting new submissions", 400);
    }
    const platforms = (camp.supported_platforms as string[]) ?? [];
    if (!platforms.includes(parsed.platform)) {
      throw new RepositoryError(`This campaign accepts ${platforms.join(", ")} submissions only.`, 400);
    }

    // Ensure creator joined campaign
    await this.joinCampaign(params.campaignId, params.creatorId);

    // Check connected account ownership
    const { data: social } = await supabase
      .from("social_accounts")
      .select("id, is_verified, channel_id")
      .eq("user_id", params.creatorId)
      .eq("platform", parsed.platform)
      .limit(1)
      .maybeSingle();

    let videoTitle = `${(camp.song_title as string) || (camp.title as string)} — Creator Submission`;
    let baselineViews = 0;
    let videoAvailable = true;
    let ownershipVerified = Boolean(social?.is_verified);

    if (parsed.platform === "youtube" && isYouTubeConfigured()) {
      const ytMap = await fetchYouTubeVideosBatch([parsed.videoId]);
      const yt = ytMap.get(parsed.videoId);
      if (yt && yt.source === "youtube_data_api_v3") {
        if (!yt.available) {
          throw new RepositoryError(
            yt.message || "Submitted YouTube video is unavailable, private, or deleted.",
            400
          );
        }
        videoTitle = yt.title || videoTitle;
        baselineViews = yt.viewCount;
        videoAvailable = yt.available;
        if (social?.channel_id && yt.channelId && social.channel_id === yt.channelId) {
          ownershipVerified = true;
        }
      }
    }

    const disclosureVerified = Boolean(
      params.captionSnapshot?.toLowerCase().includes("#ad") ||
        params.captionSnapshot?.toLowerCase().includes("#sponsored")
    );

    const { data: inserted, error: insErr } = await supabase
      .from("submissions")
      .insert({
        campaign_id: params.campaignId,
        creator_id: params.creatorId,
        social_account_id: social?.id ?? null,
        platform: parsed.platform,
        video_url: parsed.normalizedUrl,
        platform_video_id: parsed.videoId,
        video_title: videoTitle,
        caption_snapshot: params.captionSnapshot ?? null,
        disclosure_verified: disclosureVerified,
        ownership_verified: ownershipVerified,
        status: "submitted",
        baseline_views: baselineViews,
        latest_views: baselineViews,
        eligible_views: 0,
        estimated_reward_cents: 0,
        approved_reward_cents: 0,
        resubmission_of: params.resubmissionOf ?? null,
        is_demo: Boolean(camp.is_demo) || params.isDemoUser,
        video_available: videoAvailable,
      })
      .select("*")
      .single();

    if (insErr?.code === "23505") {
      throw new RepositoryError("This video URL has already been submitted to this campaign.", 409);
    }
    assertSbError(insErr, "Failed to submit video");

    return mapSubmission(inserted as DbRow);
  }

  async reviewSubmission(params: {
    submissionId: string;
    reviewer: SessionUser;
    status: SubmissionStatus;
    feedback?: string;
    rejectionReason?: string;
    flagSuspicious?: boolean;
    suspiciousReason?: string;
    eligibleViewsOverride?: number;
  }): Promise<Submission> {
    const supabase = await this.getClient();
    const { data, error } = await supabase.rpc("moderate_submission_atomic", {
      p_submission_id: params.submissionId,
      p_reviewer_id: params.reviewer.id,
      p_new_status: params.status,
      p_feedback: params.feedback ?? null,
      p_rejection_reason: params.rejectionReason ?? null,
      p_flag_suspicious: params.flagSuspicious ?? null,
      p_suspicious_reason: params.suspiciousReason ?? null,
      p_eligible_views_override: params.eligibleViewsOverride ?? null,
    });
    assertSbError(error, "Failed to moderate submission");
    return mapSubmission(data as DbRow);
  }

  async getCreatorBalance(creatorId: string): Promise<CreatorBalanceSummary> {
    const supabase = await this.getClient();
    const [{ data: ledgerRows, error: ledErr }, { data: subRows, error: subErr }, settings] =
      await Promise.all([
        supabase.from("ledger_entries").select("*").eq("user_id", creatorId),
        supabase.from("submissions").select("*").eq("creator_id", creatorId),
        this.getPlatformSettings(),
      ]);

    assertSbError(ledErr, "Failed to read creator ledger");
    assertSbError(subErr, "Failed to read creator submissions");

    const ledger = (ledgerRows ?? []).map(mapLedgerEntry);
    const subs = (subRows ?? []).map(mapSubmission);

    const lifetimeApprovedCents = ledger
      .filter((l) => l.entryType === "reward_accrual")
      .reduce((acc, l) => acc + l.amountCents, 0);

    const liveApprovedCents = ledger
      .filter((l) => l.entryType === "reward_accrual" && !l.isDemo)
      .reduce((acc, l) => acc + l.amountCents, 0);

    const liveDebitsCents = ledger
      .filter((l) => (l.entryType === "payout_debit" || l.entryType === "reward_reversal") && !l.isDemo)
      .reduce((acc, l) => acc + Math.abs(l.amountCents), 0);

    const demoDebitsCents = ledger
      .filter((l) => (l.entryType === "payout_debit" || l.entryType === "reward_reversal") && l.isDemo)
      .reduce((acc, l) => acc + Math.abs(l.amountCents), 0);

    const availableLiveCents = Math.max(0, liveApprovedCents - liveDebitsCents);
    const availableDemoCents = Math.max(0, lifetimeApprovedCents - liveApprovedCents - demoDebitsCents);

    const pendingCents = subs
      .filter((s) => ["approved", "tracking_performance", "reward_pending"].includes(s.status))
      .reduce((acc, s) => acc + s.estimatedRewardCents, 0);

    return {
      lifetimeApprovedCents,
      availableLiveCents,
      availableDemoCents,
      pendingCents,
      minPayoutCents: settings.minPayoutCents,
      livePaymentsEnabled: isLivePaymentsEnabled() && settings.livePaymentsEnabled,
    };
  }

  async requestPayout(params: {
    creatorId: string;
    amountCents: number;
    payoutMethod: "test_bank_transfer" | "test_paypal";
    destinationSummary: string;
  }): Promise<PayoutRequest> {
    const balance = await this.getCreatorBalance(params.creatorId);
    if (balance.availableLiveCents <= 0) {
      throw new RepositoryError(
        "Demonstration balances cannot be withdrawn. Only verified non-demo rewards qualify for payouts once live payment onboarding is completed.",
        400
      );
    }
    if (!isLivePaymentsEnabled() || !balance.livePaymentsEnabled) {
      throw new RepositoryError(
        "Live payouts are disabled until merchant verification, KYC, and payment provider compliance checks are completed.",
        400
      );
    }
    if (params.amountCents < balance.minPayoutCents) {
      throw new RepositoryError(
        `Minimum withdrawal amount is $${(balance.minPayoutCents / 100).toFixed(2)}.`,
        400
      );
    }
    if (params.amountCents > balance.availableLiveCents) {
      throw new RepositoryError("Requested amount exceeds available withdrawable balance.", 400);
    }

    const supabase = await this.getClient();
    const idemKey = `payout-${params.creatorId}-${Date.now()}`;
    const { data, error } = await supabase
      .from("payout_requests")
      .insert({
        creator_id: params.creatorId,
        amount_cents: params.amountCents,
        payout_method: params.payoutMethod,
        destination_summary: params.destinationSummary,
        status: "requested",
        idempotency_key: idemKey,
        is_demo: false,
      })
      .select("*")
      .single();
    assertSbError(error, "Failed to create payout request");
    return mapPayoutRequest(data as DbRow);
  }

  async getCreatorDashboard(creatorId: string): Promise<CreatorDashboardData> {
    const supabase = await this.getClient();
    const [
      balance,
      allCampaigns,
      { data: subRows, error: subErr },
      { data: partRows, error: partErr },
      { data: ledgerRows, error: ledErr },
      { data: payoutRows, error: payErr },
      { data: socRows, error: socErr },
      { data: notifRows, error: notifErr },
    ] = await Promise.all([
      this.getCreatorBalance(creatorId),
      this.listCampaigns({ includeNonPublic: false }),
      supabase.from("submissions").select("*").eq("creator_id", creatorId).order("submitted_at", { ascending: false }),
      supabase.from("campaign_participants").select("campaign_id").eq("creator_id", creatorId).eq("status", "active"),
      supabase.from("ledger_entries").select("*").eq("user_id", creatorId).order("created_at", { ascending: false }),
      supabase.from("payout_requests").select("*").eq("creator_id", creatorId).order("created_at", { ascending: false }),
      supabase.from("social_accounts").select("*").eq("user_id", creatorId).order("created_at", { ascending: false }),
      supabase.from("notifications").select("*").eq("user_id", creatorId).order("created_at", { ascending: false }),
    ]);

    assertSbError(subErr, "Failed to load submissions");
    assertSbError(partErr, "Failed to load participation");
    assertSbError(ledErr, "Failed to load ledger");
    assertSbError(payErr, "Failed to load payouts");
    assertSbError(socErr, "Failed to load social accounts");
    assertSbError(notifErr, "Failed to load notifications");

    const submissions = (subRows ?? []).map(mapSubmission);
    const joinedIds = new Set((partRows ?? []).map((p) => String(p.campaign_id)));
    const myCampaigns = allCampaigns.filter((c) => joinedIds.has(c.id));
    const recommendedCampaigns = allCampaigns
      .filter((c) => c.status === "active" && !joinedIds.has(c.id))
      .slice(0, 4);

    const subIds = submissions.map((s) => s.id);
    const { data: snapRows } =
      subIds.length > 0
        ? await supabase.from("performance_snapshots").select("*").in("submission_id", subIds)
        : { data: [] };
    const snapshots = ((snapRows as DbRow[]) ?? []).map(mapPerformanceSnapshot);

    const totalEligibleViews = submissions.reduce((acc, s) => acc + s.eligibleViews, 0);
    const reviewedCount = submissions.filter(
      (s) => s.status !== "submitted" && s.status !== "under_review"
    ).length;
    const approvedCount = submissions.filter(
      (s) => s.status !== "rejected" && s.status !== "submitted" && s.status !== "under_review"
    ).length;
    const approvalRate = reviewedCount > 0 ? Math.round((approvedCount / reviewedCount) * 100) : 100;

    const dailyEarningsMap = new Map<string, { date: string; earningsCents: number; views: number }>();
    for (let i = 89; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      dailyEarningsMap.set(d, { date: d, earningsCents: 0, views: 0 });
    }
    for (const snap of snapshots) {
      const day = snap.capturedAt.slice(0, 10);
      const entry = dailyEarningsMap.get(day);
      if (entry) {
        entry.views += snap.eligibleViewsDelta;
        entry.earningsCents += Math.round((snap.eligibleViewsDelta * 145) / 1000);
      }
    }

    return {
      balance,
      totalEligibleViews,
      activeCampaignCount: myCampaigns.filter((c) => c.status === "active").length,
      approvalRate,
      submissions,
      myCampaigns,
      recommendedCampaigns,
      ledger: (ledgerRows ?? []).map(mapLedgerEntry),
      payouts: (payoutRows ?? []).map(mapPayoutRequest),
      socialAccounts: (socRows ?? []).map(mapSocialAccount),
      notifications: (notifRows ?? []).map(mapNotification),
      chartSeries: Array.from(dailyEarningsMap.values()),
      campaignsLookup: Object.fromEntries(allCampaigns.map((c) => [c.id, c])),
    };
  }

  async getAdvertiserDashboard(userId: string): Promise<AdvertiserDashboardData> {
    const supabase = await this.getClient();
    const { data: mem } = await supabase
      .from("organization_memberships")
      .select("organization_id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();

    const orgId = mem?.organization_id ? String(mem.organization_id) : null;
    const { data: notifRows } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (!orgId) {
      return {
        organization: null,
        campaigns: [],
        submissions: [],
        paymentTransactions: [],
        ledger: [],
        refunds: [],
        reportLinks: [],
        notifications: (notifRows ?? []).map(mapNotification),
        metrics: {
          totalSpentCents: 0,
          totalFundedCents: 0,
          remainingBudgetCents: 0,
          activeCampaigns: 0,
          totalEligibleViews: 0,
          approvedPosts: 0,
          avgCostPer1kCents: 0,
        },
        chartSeries: [],
        creatorsLookup: {},
      };
    }

    const [
      { data: orgRow },
      { data: campRows },
      { data: ptxRows },
      { data: ledRows },
      { data: refRows },
    ] = await Promise.all([
      supabase.from("organizations").select("*").eq("id", orgId).single(),
      supabase.from("campaigns").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("payment_transactions").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("ledger_entries").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("refunds").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }),
    ]);

    const campaigns = await this.hydrateCampaigns(supabase, (campRows as DbRow[]) ?? []);
    const campIds = campaigns.map((c) => c.id);

    const [{ data: subRows }, { data: rlinkRows }, { data: snapRows }] =
      campIds.length > 0
        ? await Promise.all([
            supabase.from("submissions").select("*").in("campaign_id", campIds).order("submitted_at", { ascending: false }),
            supabase.from("campaign_report_links").select("*").in("campaign_id", campIds).order("created_at", { ascending: false }),
            supabase.from("performance_snapshots").select("*").in("campaign_id", campIds),
          ])
        : [{ data: [] }, { data: [] }, { data: [] }];

    const submissions = ((subRows as DbRow[]) ?? []).map(mapSubmission);
    const snapshots = ((snapRows as DbRow[]) ?? []).map(mapPerformanceSnapshot);

    const totalSpentCents = campaigns.reduce(
      (acc, c) => acc + c.budget.reservedCents + c.budget.paidCents,
      0
    );
    const totalFundedCents = campaigns.reduce((acc, c) => acc + c.budget.totalFundingCents, 0);
    const remainingBudgetCents = campaigns.reduce(
      (acc, c) => acc + getRemainingPoolCents(c.budget),
      0
    );
    const totalEligibleViews = submissions.reduce((acc, s) => acc + s.eligibleViews, 0);
    const approvedPosts = submissions.filter((s) =>
      ["approved", "tracking_performance", "reward_pending", "reward_approved", "paid"].includes(
        s.status
      )
    ).length;
    const avgCostPer1kCents =
      totalEligibleViews > 0 ? Math.round((totalSpentCents * 1000) / totalEligibleViews) : 0;

    const dailyMap = new Map<string, { date: string; views: number; spentCents: number }>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      dailyMap.set(d, { date: d, views: 0, spentCents: 0 });
    }
    for (const snap of snapshots) {
      const day = snap.capturedAt.slice(0, 10);
      const row = dailyMap.get(day);
      if (row) {
        row.views += snap.eligibleViewsDelta;
        row.spentCents += Math.round((snap.eligibleViewsDelta * 150) / 1000);
      }
    }

    return {
      organization: orgRow ? mapOrganization(orgRow as DbRow) : null,
      campaigns,
      submissions,
      paymentTransactions: (ptxRows ?? []).map(mapPaymentTransaction),
      ledger: (ledRows ?? []).map(mapLedgerEntry),
      refunds: (refRows ?? []).map(mapRefund),
      reportLinks: ((rlinkRows as DbRow[]) ?? []).map(mapReportLink),
      notifications: (notifRows ?? []).map(mapNotification),
      metrics: {
        totalSpentCents,
        totalFundedCents,
        remainingBudgetCents,
        activeCampaigns: campaigns.filter((c) => c.status === "active").length,
        totalEligibleViews,
        approvedPosts,
        avgCostPer1kCents,
      },
      chartSeries: Array.from(dailyMap.values()),
      creatorsLookup: {},
    };
  }

  async getAdminDashboard(): Promise<AdminDashboardData> {
    const supabase = await this.getClient();
    const [
      { data: profRows, error: profErr },
      { data: roleRows },
      { data: orgRows },
      { data: campRows },
      { data: subRows },
      { data: payRows },
      { data: refRows },
      { data: ptxRows },
      { data: ledRows },
      { data: tktRows },
      { data: audRows },
      settings,
    ] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("*"),
      supabase.from("organizations").select("*").order("created_at", { ascending: false }),
      supabase.from("campaigns").select("*").order("created_at", { ascending: false }),
      supabase.from("submissions").select("*").order("submitted_at", { ascending: false }),
      supabase.from("payout_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("refunds").select("*").order("created_at", { ascending: false }),
      supabase.from("payment_transactions").select("*").order("created_at", { ascending: false }),
      supabase.from("ledger_entries").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("support_tickets").select("*").order("created_at", { ascending: false }),
      supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
      this.getPlatformSettings(),
    ]);

    assertSbError(profErr, "Failed to load admin overview");

    const campaigns = await this.hydrateCampaigns(supabase, (campRows as DbRow[]) ?? []);
    const organizations = (orgRows ?? []).map(mapOrganization);
    const submissions = (subRows ?? []).map(mapSubmission);
    const supportTickets = (tktRows ?? []).map(mapSupportTicket);

    const totalFundedCents = campaigns.reduce((a, c) => a + c.budget.totalFundingCents, 0);
    const totalFeesCents = campaigns.reduce((a, c) => a + c.budget.platformFeeCents, 0);
    const totalReservedAndPaidCents = campaigns.reduce(
      (a, c) => a + c.budget.reservedCents + c.budget.paidCents,
      0
    );

    return {
      profiles: (profRows ?? []).map(mapProfile),
      userRoles: (roleRows ?? []).map(mapUserRole),
      organizations,
      campaigns,
      submissions,
      payoutRequests: (payRows ?? []).map(mapPayoutRequest),
      refunds: (refRows ?? []).map(mapRefund),
      paymentTransactions: (ptxRows ?? []).map(mapPaymentTransaction),
      ledgerEntries: (ledRows ?? []).map(mapLedgerEntry),
      supportTickets,
      auditLogs: (audRows ?? []).map(mapAuditLog),
      platformSettings: settings,
      summary: {
        totalUsers: (profRows ?? []).length,
        pendingCampaigns: campaigns.filter((c) => c.status === "pending_review").length,
        pendingSubmissions: submissions.filter((s) =>
          ["submitted", "under_review"].includes(s.status)
        ).length,
        suspiciousSubmissions: submissions.filter((s) => s.suspiciousFlag).length,
        pendingOrgs: organizations.filter((o) => o.verificationStatus === "pending").length,
        openTickets: supportTickets.filter((t) => t.status === "open" || t.status === "in_progress")
          .length,
        totalFundedCents,
        totalFeesCents,
        totalReservedAndPaidCents,
      },
    };
  }

  async moderateCampaign(params: {
    campaignId: string;
    admin: SessionUser;
    decision: "active" | "rejected" | "paused";
    notes?: string;
  }): Promise<Campaign> {
    const supabase = await this.getClient();
    const { data, error } = await supabase.rpc("moderate_campaign_atomic", {
      p_campaign_id: params.campaignId,
      p_admin_id: params.admin.id,
      p_decision: params.decision,
      p_notes: params.notes ?? null,
    });
    assertSbError(error, "Failed to moderate campaign");
    return mapCampaign(data as DbRow);
  }

  async verifyOrganization(params: {
    organizationId: string;
    admin: SessionUser;
    status: "verified" | "rejected" | "pending";
    notes?: string;
  }) {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("organizations")
      .update({
        verification_status: params.status,
        verification_notes: params.notes ?? null,
      })
      .eq("id", params.organizationId)
      .select("*")
      .single();
    assertSbError(error, "Failed to update organization verification");
    return mapOrganization(data as DbRow);
  }

  async toggleUserSuspension(params: { userId: string; admin: SessionUser; suspended: boolean }) {
    if (params.userId === params.admin.id) {
      throw new RepositoryError("Cannot suspend your own admin account", 400);
    }
    const admin = createSupabaseAdminClient();
    if (!admin) throw new RepositoryError("Service role key required for admin user suspension", 503);

    const { data, error } = await admin
      .from("profiles")
      .update({ is_suspended: params.suspended })
      .eq("id", params.userId)
      .select("*")
      .single();
    assertSbError(error, "Failed to update user suspension");

    await admin.from("audit_logs").insert({
      actor_id: params.admin.id,
      actor_role: "admin",
      action: params.suspended ? "user.suspended" : "user.reinstated",
      entity_type: "profile",
      entity_id: params.userId,
      metadata: {},
    });

    return mapProfile(data as DbRow);
  }

  async updatePlatformSettings(params: {
    admin: SessionUser;
    platformFeeBps: number;
    minPayoutCents: number;
  }) {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("platform_settings")
      .update({
        platform_fee_bps: params.platformFeeBps,
        min_payout_cents: params.minPayoutCents,
        updated_by: params.admin.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1)
      .select("*")
      .single();
    assertSbError(error, "Failed to update platform settings");
    return mapPlatformSettings(data as DbRow);
  }

  async resolveSupportTicket(params: {
    ticketId: string;
    admin: SessionUser;
    status: "in_progress" | "resolved" | "closed";
    resolutionNote?: string;
  }) {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("support_tickets")
      .update({
        status: params.status,
        resolution_note: params.resolutionNote ?? null,
        assigned_to: params.admin.id,
      })
      .eq("id", params.ticketId)
      .select("*")
      .single();
    assertSbError(error, "Failed to update support ticket");
    return mapSupportTicket(data as DbRow);
  }

  async processPayout(params: {
    payoutId: string;
    admin: SessionUser;
    decision: "approved" | "paid" | "rejected";
    reason?: string;
  }) {
    const supabase = await this.getClient();
    const { data, error } = await supabase.rpc("process_payout_atomic", {
      p_payout_id: params.payoutId,
      p_admin_id: params.admin.id,
      p_decision: params.decision,
      p_reason: params.reason ?? null,
    });
    assertSbError(error, "Failed to process payout");
    return mapPayoutRequest(data as DbRow);
  }

  async issueRefund(params: {
    campaignId: string;
    admin: SessionUser;
    amountCents: number;
    reason: string;
  }) {
    const supabase = await this.getClient();
    const { data, error } = await supabase.rpc("process_refund_atomic", {
      p_campaign_id: params.campaignId,
      p_admin_id: params.admin.id,
      p_amount_cents: params.amountCents,
      p_reason: params.reason,
      p_idempotency_key: `refund-${params.campaignId}-${Date.now()}`,
    });
    assertSbError(error, "Failed to process refund");
    return mapRefund(data as DbRow);
  }

  async createReportLink(campaignId: string, user: SessionUser) {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("campaign_report_links")
      .insert({
        campaign_id: campaignId,
        token: crypto.randomBytes(12).toString("hex"),
        created_by: user.id,
        is_revoked: false,
        expires_at: new Date(Date.now() + 30 * 86400_000).toISOString(),
      })
      .select("*")
      .single();
    assertSbError(error, "Failed to create shareable report link");
    return mapReportLink(data as DbRow);
  }

  async revokeReportLink(campaignId: string, linkId: string) {
    const supabase = await this.getClient();
    const { error } = await supabase
      .from("campaign_report_links")
      .update({ is_revoked: true })
      .eq("id", linkId)
      .eq("campaign_id", campaignId);
    assertSbError(error, "Failed to revoke report link");
  }

  async getShareableReport(token: string) {
    const admin = createSupabaseAdminClient();
    if (!admin) return null;

    const { data: linkRow, error } = await admin
      .from("campaign_report_links")
      .select("*")
      .eq("token", token)
      .maybeSingle();
    if (error || !linkRow) return null;
    const link = mapReportLink(linkRow as DbRow);
    if (link.isRevoked) return null;
    if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) return null;

    const { data: campRow } = await admin
      .from("campaigns")
      .select("*")
      .eq("id", link.campaignId)
      .maybeSingle();
    if (!campRow) return null;

    const hydrated = await this.hydrateCampaigns(admin, [campRow as DbRow]);
    const { data: subRows } = await admin
      .from("submissions")
      .select("*")
      .eq("campaign_id", link.campaignId)
      .order("eligible_views", { ascending: false });

    return {
      link,
      campaign: hydrated[0],
      submissions: ((subRows as DbRow[]) ?? []).map(mapSubmission),
    };
  }

  async getCampaignExportRows(campaignId: string, user: SessionUser) {
    const supabase = await this.getClient();
    const { data: camp, error: campErr } = await supabase
      .from("campaigns")
      .select("id, slug, organization_id")
      .eq("id", campaignId)
      .maybeSingle();
    assertSbError(campErr, "Failed to verify campaign");
    if (!camp) throw new RepositoryError("Campaign not found", 404);

    if (!user.roles.includes("admin")) {
      const { data: mem } = await supabase
        .from("organization_memberships")
        .select("id")
        .eq("organization_id", camp.organization_id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!mem) throw new RepositoryError("Forbidden", 403);
    }

    const { data: subRows, error: subErr } = await supabase
      .from("submissions")
      .select("*")
      .eq("campaign_id", campaignId)
      .order("submitted_at", { ascending: false });
    assertSbError(subErr, "Failed to export campaign submissions");

    return {
      slug: String(camp.slug),
      submissions: ((subRows as DbRow[]) ?? []).map(mapSubmission),
    };
  }

  async connectSocialAccount(
    userId: string,
    input: { platform: SocialPlatform; handle: string; profileUrl: string }
  ) {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("social_accounts")
      .insert({
        user_id: userId,
        platform: input.platform,
        handle: input.handle.startsWith("@") ? input.handle : `@${input.handle}`,
        profile_url: input.profileUrl,
        verification_code: `AMP-VERIFY-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        is_verified: false,
      })
      .select("*")
      .single();
    assertSbError(error, "Failed to connect social account");
    return mapSocialAccount(data as DbRow);
  }

  async verifySocialAccount(userId: string, accountId: string) {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("social_accounts")
      .update({ is_verified: true, verified_at: new Date().toISOString() })
      .eq("id", accountId)
      .eq("user_id", userId)
      .select("*")
      .single();
    assertSbError(error, "Failed to verify social account");
    return mapSocialAccount(data as DbRow);
  }

  async listNotifications(userId: string) {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    assertSbError(error, "Failed to load notifications");
    return (data ?? []).map(mapNotification);
  }

  async markNotificationsRead(userId: string, opts: { notificationId?: string; markAll?: boolean }) {
    const supabase = await this.getClient();
    let q = supabase.from("notifications").update({ is_read: true }).eq("user_id", userId);
    if (!opts.markAll && opts.notificationId) {
      q = q.eq("id", opts.notificationId);
    }
    const { error } = await q;
    assertSbError(error, "Failed to update notifications");
  }

  async createSupportTicket(
    userId: string,
    input: {
      category: "general" | "payout" | "submission_dispute" | "campaign_moderation" | "account_privacy";
      subject: string;
      description: string;
      relatedCampaignId?: string;
      relatedSubmissionId?: string;
    }
  ) {
    const supabase = await this.getClient();
    const { data, error } = await supabase
      .from("support_tickets")
      .insert({
        user_id: userId,
        category: input.category,
        subject: input.subject,
        description: input.description,
        related_campaign_id: input.relatedCampaignId ?? null,
        related_submission_id: input.relatedSubmissionId ?? null,
      })
      .select("*")
      .single();
    assertSbError(error, "Failed to create support ticket");
    return mapSupportTicket(data as DbRow);
  }

  async getProfile(userId: string) {
    const supabase = await this.getClient();
    const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    assertSbError(error, "Failed to load profile");
    return data ? mapProfile(data as DbRow) : null;
  }

  async updateProfile(
    userId: string,
    input: { displayName: string; bio?: string; countryCode?: string; preferredCategories?: string[] }
  ) {
    const supabase = await this.getClient();
    const payload: Record<string, unknown> = { display_name: input.displayName };
    if (input.bio !== undefined) payload.bio = input.bio || null;
    if (input.countryCode) payload.country_code = input.countryCode;
    if (input.preferredCategories) payload.preferred_categories = input.preferredCategories;

    const { data, error } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", userId)
      .select("*")
      .maybeSingle();
    assertSbError(error, "Failed to update profile");
    return data ? mapProfile(data as DbRow) : null;
  }

  async deleteAccount(user: SessionUser) {
    const admin = createSupabaseAdminClient();
    if (!admin) {
      throw new RepositoryError("Service role key required for self-service account deletion.", 503);
    }
    const { error } = await admin
      .from("profiles")
      .update({
        display_name: "Deleted Account",
        email: `deleted-${user.id}@redacted.local`,
        bio: null,
        is_suspended: true,
      })
      .eq("id", user.id);
    assertSbError(error, "Failed to redact profile");

    await admin.from("audit_logs").insert({
      actor_id: user.id,
      actor_role: user.activeRole,
      action: "account.deleted",
      entity_type: "profile",
      entity_id: user.id,
      metadata: { selfService: true },
    });
  }

  async completeOnboarding(
    user: SessionUser,
    input:
      | {
          role: "advertiser";
          displayName: string;
          organizationName: string;
          organizationType: "independent_artist" | "record_label" | "marketing_agency" | "brand";
          websiteUrl?: string;
          contactEmail: string;
          contactPhone?: string;
          countryCode: string;
        }
      | {
          role: "creator";
          displayName: string;
          bio?: string;
          countryCode: string;
          preferredCategories: string[];
          socialPlatform: SocialPlatform;
          socialHandle: string;
          socialProfileUrl: string;
        }
  ) {
    const supabase = await this.getClient();
    if (input.role === "advertiser") {
      const { error: profErr } = await supabase
        .from("profiles")
        .update({
          display_name: input.displayName,
          country_code: input.countryCode,
          onboarding_completed: true,
        })
        .eq("id", user.id);
      assertSbError(profErr, "Failed to update advertiser profile");

      const { data: existingMem } = await supabase
        .from("organization_memberships")
        .select("organization_id")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();

      if (existingMem?.organization_id) {
        const { error: orgUpdErr } = await supabase
          .from("organizations")
          .update({
            name: input.organizationName,
            organization_type: input.organizationType,
            website_url: input.websiteUrl || null,
            contact_email: input.contactEmail,
            contact_phone: input.contactPhone || null,
            country_code: input.countryCode,
          })
          .eq("id", existingMem.organization_id);
        assertSbError(orgUpdErr, "Failed to update organization");
        return { organizationId: String(existingMem.organization_id), redirectTo: "/advertiser" };
      }

      const slug = `${input.organizationName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")}-${crypto.randomUUID().slice(0, 6)}`;

      const { data: org, error: orgErr } = await supabase
        .from("organizations")
        .insert({
          name: input.organizationName,
          slug,
          organization_type: input.organizationType,
          website_url: input.websiteUrl || null,
          contact_email: input.contactEmail,
          contact_phone: input.contactPhone || null,
          country_code: input.countryCode,
          created_by: user.id,
        })
        .select("id")
        .single();
      assertSbError(orgErr, "Failed to create organization");
      if (!org) {
        throw new RepositoryError("Failed to create organization", 500);
      }

      const { error: memErr } = await supabase.from("organization_memberships").insert({
        organization_id: org.id,
        user_id: user.id,
        member_role: "owner",
      });
      assertSbError(memErr, "Failed to create organization membership");

      return { organizationId: String(org.id), redirectTo: "/advertiser" };
    }

    const { error: profErr } = await supabase
      .from("profiles")
      .update({
        display_name: input.displayName,
        bio: input.bio ?? null,
        country_code: input.countryCode,
        preferred_categories: input.preferredCategories,
        onboarding_completed: true,
      })
      .eq("id", user.id);
    assertSbError(profErr, "Failed to update creator profile");

    await supabase.from("social_accounts").upsert(
      {
        user_id: user.id,
        platform: input.socialPlatform,
        handle: input.socialHandle.startsWith("@") ? input.socialHandle : `@${input.socialHandle}`,
        profile_url: input.socialProfileUrl,
        verification_code: `AMP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        is_verified: false,
      },
      { onConflict: "platform,profile_url" }
    );

    return { redirectTo: "/creator" };
  }

  async getOrganizationForUser(userId: string) {
    const supabase = await this.getClient();
    const { data: mem } = await supabase
      .from("organization_memberships")
      .select("organization_id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    if (!mem?.organization_id) return null;
    const { data: org } = await supabase
      .from("organizations")
      .select("*")
      .eq("id", mem.organization_id)
      .maybeSingle();
    return org ? mapOrganization(org as DbRow) : null;
  }

  async syncYouTubeTracking(opts: { useAdminClient?: boolean }) {
    if (!isYouTubeConfigured()) {
      return {
        synced: 0,
        unavailableMarked: 0,
        quotaExhausted: false,
        message:
          "YOUTUBE_API_KEY is missing in environment variables. Live YouTube Data API v3 polling is disabled until configured.",
      };
    }

    const client = opts.useAdminClient
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    if (!client) {
      throw new RepositoryError("Supabase client unavailable for YouTube tracking sync.", 503);
    }

    // Reserve 1 quota unit for the batched YouTube videos.list call (supports up to 50 video IDs)
    const { data: quotaOk, error: quotaErr } = await client.rpc("consume_api_quota", {
      p_provider: "youtube_data_api_v3",
      p_units: 1,
      p_daily_limit: 9500,
    });
    assertSbError(quotaErr, "Failed checking YouTube API quota");
    if (!quotaOk) {
      return {
        synced: 0,
        unavailableMarked: 0,
        quotaExhausted: true,
        message: "Daily YouTube Data API quota safety cap reached.",
      };
    }

    const { data: subRows, error: subErr } = await client
      .from("submissions")
      .select("*")
      .eq("platform", "youtube")
      .eq("is_demo", false)
      .in("status", ["approved", "tracking_performance", "reward_pending"])
      .limit(50);
    assertSbError(subErr, "Failed loading active YouTube submissions");

    const targets = ((subRows as DbRow[]) ?? []).map(mapSubmission);
    if (targets.length === 0) {
      return { synced: 0, unavailableMarked: 0, quotaExhausted: false };
    }

    const batch = await fetchYouTubeVideosBatch(targets.map((t) => t.platformVideoId));
    let synced = 0;
    let unavailableMarked = 0;

    for (const target of targets) {
      const snap = batch.get(target.platformVideoId);
      if (!snap || snap.source !== "youtube_data_api_v3") continue;

      if (!snap.available) {
        await client
          .from("submissions")
          .update({
            video_available: false,
            sync_error: snap.message ?? "Video unavailable",
            last_synced_at: new Date().toISOString(),
          })
          .eq("id", target.id);
        unavailableMarked += 1;
        continue;
      }

      const [{ data: camp }, { data: budget }] = await Promise.all([
        client.from("campaigns").select("*").eq("id", target.campaignId).single(),
        client.from("campaign_budgets").select("*").eq("campaign_id", target.campaignId).single(),
      ]);
      if (!camp || !budget) continue;

      const mappedBudget = mapCampaignBudget(budget as DbRow);
      const delta = Math.max(0, snap.viewCount - target.latestViews);
      const anomaly = delta > 25000 && snap.likeCount < Math.round(snap.viewCount * 0.002);
      const nextEligibleViews = anomaly
        ? target.eligibleViews
        : Math.max(0, snap.viewCount - target.baselineViews);

      const calc = calculateEligibleRewardCents({
        eligibleViews: nextEligibleViews,
        ratePer1kCents: Number(camp.reward_rate_per_1k_cents),
        minEligibleViews: Number(camp.min_eligible_views),
        maxRewardPerSubmissionCents: Number(camp.max_reward_per_submission_cents),
        remainingPoolCents: getRemainingPoolCents(mappedBudget) + target.approvedRewardCents,
      });

      await client
        .from("submissions")
        .update({
          video_available: true,
          sync_error: null,
          last_synced_at: new Date().toISOString(),
          latest_views: snap.viewCount,
          eligible_views: nextEligibleViews,
          estimated_reward_cents: calc.payableCents,
          suspicious_flag: anomaly ? true : target.suspiciousFlag,
          suspicious_reason: anomaly
            ? "Sudden view velocity spike with low engagement ratio."
            : target.suspiciousReason,
        })
        .eq("id", target.id);

      await client.from("performance_snapshots").insert({
        submission_id: target.id,
        campaign_id: target.campaignId,
        platform: "youtube",
        raw_views: snap.viewCount,
        eligible_views_delta: delta,
        like_count: snap.likeCount,
        comment_count: snap.commentCount,
        source: "youtube_data_api_v3",
        anomaly_detected: anomaly,
        anomaly_note: anomaly ? "Sudden view velocity spike with low engagement ratio." : null,
      });

      synced += 1;
    }

    return { synced, unavailableMarked, quotaExhausted: false };
  }
}
