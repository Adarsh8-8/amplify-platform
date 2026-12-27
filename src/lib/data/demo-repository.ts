import crypto from "node:crypto";
import type {
  Campaign,
  CampaignBudget,
  CampaignWithDetails,
  ContentCategory,
  PayoutRequest,
  SessionUser,
  SocialPlatform,
  Submission,
  SubmissionStatus,
} from "@/types/domain";
import { getDemoDb, mutateDemoDb } from "./demo-store";
import {
  calculateCampaignBudgetSplit,
  calculateEligibleRewardCents,
} from "@/lib/format";
import { fetchPlatformVideoSnapshot, parseSocialVideoUrl } from "@/lib/platforms";
import { isLivePaymentsEnabled, isYouTubeConfigured } from "@/lib/supabase/config";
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

function buildDemoCampaignDetails(campaign: Campaign): CampaignWithDetails {
  const db = getDemoDb();
  const organization = db.organizations.find((o) => o.id === campaign.organizationId) ?? null;
  const budget =
    db.campaignBudgets.find((b) => b.campaignId === campaign.id) ??
    ({
      id: `budget-fallback-${campaign.id}`,
      campaignId: campaign.id,
      totalFundingCents: 0,
      platformFeeBps: 2000,
      platformFeeCents: 0,
      rewardPoolCents: 0,
      reservedCents: 0,
      paidCents: 0,
      refundedCents: 0,
      currency: "USD",
      updatedAt: campaign.updatedAt,
    } satisfies CampaignBudget);

  const requirements =
    db.campaignRequirements.find((r) => r.campaignId === campaign.id) ?? {
      id: `req-fallback-${campaign.id}`,
      campaignId: campaign.id,
      requiredCaption: "",
      requiredHashtags: ["#ad"],
      disclosureText: "#ad #sponsored",
      minVideoDurationSeconds: 15,
      contentGuidelines: [],
      prohibitedContent: [],
      exampleSubmissionUrls: [],
      ipPermissionConfirmed: true,
    };

  const assets = db.campaignAssets.filter((a) => a.campaignId === campaign.id);
  const participantCount = db.campaignParticipants.filter(
    (p) => p.campaignId === campaign.id && p.status === "active"
  ).length;
  const campSubs = db.submissions.filter((s) => s.campaignId === campaign.id);
  const submissionCount = campSubs.length;
  const totalEligibleViews = campSubs.reduce((acc, s) => acc + s.eligibleViews, 0);

  return {
    ...campaign,
    organization,
    budget,
    requirements,
    assets,
    participantCount,
    submissionCount,
    totalEligibleViews,
  };
}

function computeDemoCreatorBalance(creatorId: string): CreatorBalanceSummary {
  const db = getDemoDb();
  const userLedger = db.ledgerEntries.filter((l) => l.userId === creatorId);
  const userSubs = db.submissions.filter((s) => s.creatorId === creatorId);

  const lifetimeApprovedCents = userLedger
    .filter((l) => l.entryType === "reward_accrual")
    .reduce((acc, l) => acc + l.amountCents, 0);

  const liveApprovedCents = userLedger
    .filter((l) => l.entryType === "reward_accrual" && !l.isDemo)
    .reduce((acc, l) => acc + l.amountCents, 0);

  const liveDebitsCents = userLedger
    .filter((l) => (l.entryType === "payout_debit" || l.entryType === "reward_reversal") && !l.isDemo)
    .reduce((acc, l) => acc + Math.abs(l.amountCents), 0);

  const demoDebitsCents = userLedger
    .filter((l) => (l.entryType === "payout_debit" || l.entryType === "reward_reversal") && l.isDemo)
    .reduce((acc, l) => acc + Math.abs(l.amountCents), 0);

  const availableLiveCents = Math.max(0, liveApprovedCents - liveDebitsCents);
  const availableDemoCents = Math.max(0, lifetimeApprovedCents - liveApprovedCents - demoDebitsCents);

  const pendingCents = userSubs
    .filter((s) => ["approved", "tracking_performance", "reward_pending"].includes(s.status))
    .reduce((acc, s) => acc + s.estimatedRewardCents, 0);

  return {
    lifetimeApprovedCents,
    availableLiveCents,
    availableDemoCents,
    pendingCents,
    minPayoutCents: db.platformSettings.minPayoutCents,
    livePaymentsEnabled: isLivePaymentsEnabled() && db.platformSettings.livePaymentsEnabled,
  };
}

export class DemoRepository implements MarketplaceRepository {
  readonly kind = "demo" as const;

  async getPlatformSettings() {
    return getDemoDb().platformSettings;
  }

  async listCampaigns(filters?: CampaignListFilters): Promise<CampaignWithDetails[]> {
    const db = getDemoDb();
    let items = db.campaigns.map(buildDemoCampaignDetails);

    if (!filters?.includeNonPublic) {
      items = items.filter((c) => c.status === "active" || c.status === "completed");
    }
    if (filters?.status && filters.status !== "all") {
      items = items.filter((c) => c.status === filters.status);
    }
    if (filters?.campaignType && filters.campaignType !== "all") {
      items = items.filter((c) => c.campaignType === filters.campaignType);
    }
    if (filters?.category && filters.category !== "all") {
      items = items.filter((c) => c.categories.includes(filters.category as ContentCategory));
    }
    if (filters?.platform && filters.platform !== "all") {
      items = items.filter((c) => c.supportedPlatforms.includes(filters.platform as SocialPlatform));
    }
    if (filters?.minRateCents && filters.minRateCents > 0) {
      items = items.filter((c) => c.rewardRatePer1kCents >= filters.minRateCents!);
    }
    if (filters?.query && filters.query.trim().length > 0) {
      const q = filters.query.trim().toLowerCase();
      items = items.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.artistOrBrandName.toLowerCase().includes(q) ||
          (c.songTitle ?? "").toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      );
    }

    const sort = filters?.sort ?? "newest";
    if (sort === "highest_reward") {
      items.sort((a, b) => b.rewardRatePer1kCents - a.rewardRatePer1kCents);
    } else if (sort === "available_budget") {
      items.sort((a, b) => getRemainingPoolCents(b.budget) - getRemainingPoolCents(a.budget));
    } else {
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    return items;
  }

  async getCampaignById(idOrSlug: string) {
    const db = getDemoDb();
    const found = db.campaigns.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
    return found ? buildDemoCampaignDetails(found) : null;
  }

  async isUserJoinedCampaign(campaignId: string, creatorId: string) {
    return getDemoDb().campaignParticipants.some(
      (p) => p.campaignId === campaignId && p.creatorId === creatorId && p.status === "active"
    );
  }

  async joinCampaign(campaignId: string, creatorId: string) {
    return mutateDemoDb((db) => {
      const camp = db.campaigns.find((c) => c.id === campaignId);
      if (!camp) throw new RepositoryError("Campaign not found", 404);
      if (camp.status !== "active") {
        throw new RepositoryError("Campaign is not currently accepting participants", 400);
      }

      const existing = db.campaignParticipants.find(
        (p) => p.campaignId === campaignId && p.creatorId === creatorId
      );
      if (existing) {
        existing.status = "active";
        return existing;
      }

      const participant = {
        id: `part-${crypto.randomUUID().slice(0, 8)}`,
        campaignId,
        creatorId,
        joinedAt: new Date().toISOString(),
        acceptedTermsAt: new Date().toISOString(),
        status: "active" as const,
      };
      db.campaignParticipants.push(participant);
      return participant;
    });
  }

  async createCampaign(params: { user: SessionUser; input: CreateCampaignInput }) {
    return mutateDemoDb((db) => {
      const membership = db.organizationMemberships.find((m) => m.userId === params.user.id);
      if (!membership) {
        throw new RepositoryError(
          "Complete advertiser organization onboarding before launching a campaign.",
          400
        );
      }

      const now = new Date();
      const startsAt = now.toISOString();
      const deadlineAt = new Date(now.getTime() + params.input.deadlineDays * 86400_000).toISOString();
      const id = `camp-${crypto.randomUUID().slice(0, 8)}`;
      const slug = `${id}-${params.input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
      const feeBps = db.platformSettings.platformFeeBps;
      const split = calculateCampaignBudgetSplit(params.input.totalFundingCents, feeBps);

      const campaign: Campaign = {
        id,
        organizationId: membership.organizationId,
        slug,
        title: params.input.title,
        artistOrBrandName: params.input.artistOrBrandName,
        songTitle: params.input.songTitle || null,
        campaignType: params.input.campaignType,
        status: params.input.submitForModeration ? "pending_review" : "draft",
        description: params.input.description,
        creativeBrief: params.input.creativeBrief,
        coverArtworkUrl: params.input.coverArtworkUrl || "/artwork/cover-01.svg",
        destinationUrl: params.input.destinationUrl || null,
        categories: params.input.categories as ContentCategory[],
        supportedPlatforms: params.input.supportedPlatforms,
        rewardRatePer1kCents: params.input.rewardRatePer1kCents,
        maxRewardPerSubmissionCents: params.input.maxRewardPerSubmissionCents,
        minEligibleViews: params.input.minEligibleViews,
        startsAt,
        deadlineAt,
        isFeatured: false,
        isDemo: params.user.isDemo,
        moderationNotes: params.input.submitForModeration
          ? "Submitted for platform moderation review."
          : "Saved as draft.",
        approvedBy: null,
        approvedAt: null,
        createdBy: params.user.id,
        createdAt: startsAt,
        updatedAt: startsAt,
      };

      db.campaigns.unshift(campaign);
      db.campaignBudgets.unshift({
        id: `budget-${id}`,
        campaignId: id,
        totalFundingCents: split.totalFundingCents,
        platformFeeBps: feeBps,
        platformFeeCents: split.platformFeeCents,
        rewardPoolCents: split.rewardPoolCents,
        reservedCents: 0,
        paidCents: 0,
        refundedCents: 0,
        currency: "USD",
        updatedAt: startsAt,
      });

      db.campaignRequirements.unshift({
        id: `req-${id}`,
        campaignId: id,
        requiredCaption: params.input.requiredCaption,
        requiredHashtags: params.input.requiredHashtags,
        disclosureText: params.input.disclosureText,
        minVideoDurationSeconds: params.input.minVideoDurationSeconds,
        contentGuidelines: params.input.contentGuidelines,
        prohibitedContent: params.input.prohibitedContent,
        exampleSubmissionUrls: [],
        ipPermissionConfirmed: true,
      });

      db.campaignAssets.unshift({
        id: `asset-${id}-audio`,
        campaignId: id,
        assetType: "audio_preview",
        title: params.input.audioAssetTitle || `${params.input.title} — Authorized Audio`,
        fileUrl: params.input.audioAssetUrl || "/audio/track-01.wav",
        mimeType: "audio/wav",
        durationSeconds: 12,
        fileSizeBytes: 529244,
        isDownloadable: true,
        createdAt: startsAt,
      });

      const idem = `fund-${id}`;
      db.paymentTransactions.unshift({
        id: `ptx-${id}`,
        organizationId: membership.organizationId,
        campaignId: id,
        amountCents: split.totalFundingCents,
        platformFeeCents: split.platformFeeCents,
        currency: "USD",
        provider: "test_mode",
        providerReference: `TEST-PAY-${id.toUpperCase()}`,
        status: "test_mode",
        idempotencyKey: idem,
        isDemo: params.user.isDemo,
        createdAt: startsAt,
      });

      db.ledgerEntries.unshift(
        {
          id: `led-fund-${id}`,
          userId: null,
          organizationId: membership.organizationId,
          campaignId: id,
          submissionId: null,
          entryType: "campaign_funding",
          amountCents: split.totalFundingCents,
          currency: "USD",
          description: `Test-mode campaign funding for ${campaign.title}`,
          idempotencyKey: `${idem}-fund`,
          isDemo: params.user.isDemo,
          createdAt: startsAt,
        },
        {
          id: `led-fee-${id}`,
          userId: null,
          organizationId: membership.organizationId,
          campaignId: id,
          submissionId: null,
          entryType: "platform_fee",
          amountCents: -split.platformFeeCents,
          currency: "USD",
          description: `Platform fee (${(feeBps / 100).toFixed(0)}%) for ${campaign.title}`,
          idempotencyKey: `${idem}-fee`,
          isDemo: params.user.isDemo,
          createdAt: startsAt,
        }
      );

      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.user.id,
        actorRole: params.user.activeRole,
        action: "campaign.created",
        entityType: "campaign",
        entityId: id,
        metadata: { title: campaign.title, fundingCents: split.totalFundingCents },
        createdAt: startsAt,
      });

      return buildDemoCampaignDetails(campaign);
    });
  }

  async submitVideo(params: {
    campaignId: string;
    creatorId: string;
    videoUrl: string;
    captionSnapshot?: string;
    resubmissionOf?: string;
    isDemoUser: boolean;
  }) {
    const parsed = parseSocialVideoUrl(params.videoUrl);
    if (!parsed) {
      throw new RepositoryError(
        "Enter a valid YouTube (watch/shorts/youtu.be) or Instagram (reel/p) video URL",
        400
      );
    }

    return mutateDemoDb((db) => {
      const camp = db.campaigns.find((c) => c.id === params.campaignId);
      if (!camp) throw new RepositoryError("Campaign not found", 404);
      if (camp.status !== "active") {
        throw new RepositoryError("Campaign is not accepting new submissions", 400);
      }
      if (!camp.supportedPlatforms.includes(parsed.platform)) {
        throw new RepositoryError(
          `This campaign accepts ${camp.supportedPlatforms.join(", ")} submissions only.`,
          400
        );
      }

      const duplicate = db.submissions.find(
        (s) =>
          s.campaignId === params.campaignId &&
          s.platform === parsed.platform &&
          s.platformVideoId === parsed.videoId &&
          s.status !== "rejected"
      );
      if (duplicate) {
        throw new RepositoryError("This video URL has already been submitted to this campaign.", 409);
      }

      let participant = db.campaignParticipants.find(
        (p) => p.campaignId === params.campaignId && p.creatorId === params.creatorId
      );
      if (!participant) {
        participant = {
          id: `part-${crypto.randomUUID().slice(0, 8)}`,
          campaignId: params.campaignId,
          creatorId: params.creatorId,
          joinedAt: new Date().toISOString(),
          acceptedTermsAt: new Date().toISOString(),
          status: "active",
        };
        db.campaignParticipants.push(participant);
      }

      const social = db.socialAccounts.find(
        (a) => a.userId === params.creatorId && a.platform === parsed.platform
      );

      const now = new Date().toISOString();
      const submission: Submission = {
        id: `sub-${crypto.randomUUID().slice(0, 8)}`,
        campaignId: params.campaignId,
        creatorId: params.creatorId,
        socialAccountId: social?.id ?? null,
        platform: parsed.platform,
        videoUrl: parsed.normalizedUrl,
        platformVideoId: parsed.videoId,
        videoTitle: `${camp.songTitle ?? camp.title} — Creator Submission`,
        captionSnapshot: params.captionSnapshot ?? null,
        disclosureVerified: Boolean(
          params.captionSnapshot?.toLowerCase().includes("#ad") ||
            params.captionSnapshot?.toLowerCase().includes("#sponsored")
        ),
        ownershipVerified: Boolean(social?.isVerified),
        status: "submitted",
        baselineViews: 0,
        latestViews: 0,
        eligibleViews: 0,
        estimatedRewardCents: 0,
        approvedRewardCents: 0,
        suspiciousFlag: false,
        suspiciousReason: null,
        rejectionReason: null,
        moderatorFeedback: null,
        resubmissionOf: params.resubmissionOf ?? null,
        isDemo: params.isDemoUser || camp.isDemo,
        submittedAt: now,
        updatedAt: now,
      };

      db.submissions.unshift(submission);
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        userId: camp.createdBy,
        title: "New creator submission received",
        body: `A creator submitted a ${parsed.platform} video to ${camp.title}.`,
        category: "submission",
        actionUrl: "/advertiser/submissions",
        isRead: false,
        createdAt: now,
      });

      return submission;
    });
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
  }) {
    return mutateDemoDb((db) => {
      const sub = db.submissions.find((s) => s.id === params.submissionId);
      if (!sub) throw new RepositoryError("Submission not found", 404);

      const camp = db.campaigns.find((c) => c.id === sub.campaignId);
      if (!camp) throw new RepositoryError("Campaign not found", 404);

      if (!params.reviewer.roles.includes("admin")) {
        const isMember = db.organizationMemberships.some(
          (m) => m.organizationId === camp.organizationId && m.userId === params.reviewer.id
        );
        if (!isMember) throw new RepositoryError("FORBIDDEN", 403);
      }

      const previousStatus = sub.status;
      const now = new Date().toISOString();

      if (typeof params.eligibleViewsOverride === "number") {
        sub.eligibleViews = params.eligibleViewsOverride;
        sub.latestViews = Math.max(sub.latestViews, params.eligibleViewsOverride);
      }

      if (params.flagSuspicious !== undefined) {
        sub.suspiciousFlag = params.flagSuspicious;
        sub.suspiciousReason = params.suspiciousReason ?? sub.suspiciousReason;
      }

      sub.status = params.status;
      sub.moderatorFeedback = params.feedback ?? sub.moderatorFeedback;
      if (params.status === "rejected") {
        if (previousStatus === "paid") {
          throw new RepositoryError("Settled paid submissions cannot be reversed via moderation", 400);
        }
        sub.rejectionReason = params.rejectionReason || "Did not meet campaign guidelines.";
        sub.estimatedRewardCents = 0;

        if (sub.approvedRewardCents > 0) {
          const reversalCents = sub.approvedRewardCents;
          const budget = db.campaignBudgets.find((b) => b.campaignId === camp.id);
          if (budget) {
            budget.reservedCents = Math.max(0, budget.reservedCents - reversalCents);
            budget.updatedAt = now;
          }
          sub.approvedRewardCents = 0;
          db.ledgerEntries.unshift({
            id: `led-${crypto.randomUUID().slice(0, 8)}`,
            userId: sub.creatorId,
            organizationId: null,
            campaignId: camp.id,
            submissionId: sub.id,
            entryType: "reward_reversal",
            amountCents: -reversalCents,
            currency: "USD",
            description: `Reversed reward on rejected submission for ${camp.title}`,
            idempotencyKey: `rev-rej-${sub.id}-${now}`,
            isDemo: sub.isDemo,
            createdAt: now,
          });
        }
      } else if (params.status === "reward_approved") {
        const budget = db.campaignBudgets.find((b) => b.campaignId === camp.id)!;
        const remainingPool = getRemainingPoolCents(budget);
        const calc = calculateEligibleRewardCents({
          eligibleViews: sub.eligibleViews,
          ratePer1kCents: camp.rewardRatePer1kCents,
          minEligibleViews: camp.minEligibleViews,
          maxRewardPerSubmissionCents: camp.maxRewardPerSubmissionCents,
          remainingPoolCents: remainingPool + sub.approvedRewardCents,
        });

        const delta = Math.max(0, calc.payableCents - sub.approvedRewardCents);
        if (delta > 0 && delta <= remainingPool) {
          budget.reservedCents += delta;
          budget.updatedAt = now;
          sub.approvedRewardCents += delta;
          sub.estimatedRewardCents = sub.approvedRewardCents;

          const idemKey = `rew-${sub.id}-${sub.eligibleViews}-${sub.approvedRewardCents}`;
          if (!db.ledgerEntries.some((l) => l.idempotencyKey === idemKey)) {
            db.rewardCalculations.unshift({
              id: `rcalc-${crypto.randomUUID().slice(0, 8)}`,
              submissionId: sub.id,
              campaignId: camp.id,
              creatorId: sub.creatorId,
              eligibleViews: sub.eligibleViews,
              ratePer1kCents: camp.rewardRatePer1kCents,
              grossCalculatedCents: calc.grossCents,
              cappedRewardCents: sub.approvedRewardCents,
              idempotencyKey: idemKey,
              status: "approved",
              calculatedAt: now,
              approvedAt: now,
            });

            db.ledgerEntries.unshift({
              id: `led-${crypto.randomUUID().slice(0, 8)}`,
              userId: sub.creatorId,
              organizationId: null,
              campaignId: camp.id,
              submissionId: sub.id,
              entryType: "reward_accrual",
              amountCents: delta,
              currency: "USD",
              description: `Approved reward on ${camp.title} (${sub.eligibleViews.toLocaleString()} eligible views)`,
              idempotencyKey: idemKey,
              isDemo: sub.isDemo,
              createdAt: now,
            });
          }
        }
      } else if (typeof params.eligibleViewsOverride === "number") {
        const budget = db.campaignBudgets.find((b) => b.campaignId === camp.id);
        const remainingPool = budget ? getRemainingPoolCents(budget) : 0;
        const calc = calculateEligibleRewardCents({
          eligibleViews: sub.eligibleViews,
          ratePer1kCents: camp.rewardRatePer1kCents,
          minEligibleViews: camp.minEligibleViews,
          maxRewardPerSubmissionCents: camp.maxRewardPerSubmissionCents,
          remainingPoolCents: remainingPool + sub.approvedRewardCents,
        });
        sub.estimatedRewardCents = calc.payableCents;
      }

      sub.updatedAt = now;

      db.submissionReviews.unshift({
        id: `rev-${crypto.randomUUID().slice(0, 8)}`,
        submissionId: sub.id,
        reviewerId: params.reviewer.id,
        previousStatus,
        newStatus: params.status,
        feedback: params.feedback ?? null,
        rejectionReason: params.rejectionReason ?? null,
        createdAt: now,
      });

      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        userId: sub.creatorId,
        title: `Submission updated: ${params.status.replace(/_/g, " ")}`,
        body: params.rejectionReason || params.feedback || `Status changed on ${camp.title}.`,
        category: "submission",
        actionUrl: "/creator/submissions",
        isRead: false,
        createdAt: now,
      });

      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.reviewer.id,
        actorRole: params.reviewer.activeRole,
        action: `submission.${params.status}`,
        entityType: "submission",
        entityId: sub.id,
        metadata: {
          campaignId: camp.id,
          previousStatus,
          newStatus: params.status,
          suspiciousFlag: sub.suspiciousFlag,
        },
        createdAt: now,
      });

      return sub;
    });
  }

  async getCreatorBalance(creatorId: string) {
    return computeDemoCreatorBalance(creatorId);
  }

  async requestPayout(params: {
    creatorId: string;
    amountCents: number;
    payoutMethod: "test_bank_transfer" | "test_paypal";
    destinationSummary: string;
  }) {
    return mutateDemoDb((db) => {
      const summary = computeDemoCreatorBalance(params.creatorId);
      if (summary.availableLiveCents <= 0) {
        throw new RepositoryError(
          "Demonstration balances cannot be withdrawn. Only verified non-demo rewards qualify for payouts once live payment onboarding is completed.",
          400
        );
      }
      if (!isLivePaymentsEnabled()) {
        throw new RepositoryError(
          "Live payouts are disabled until merchant verification, KYC, and payment provider compliance checks are completed.",
          400
        );
      }
      if (params.amountCents < db.platformSettings.minPayoutCents) {
        throw new RepositoryError(
          `Minimum withdrawal amount is $${(db.platformSettings.minPayoutCents / 100).toFixed(2)}.`,
          400
        );
      }
      if (params.amountCents > summary.availableLiveCents) {
        throw new RepositoryError("Requested amount exceeds available withdrawable balance.", 400);
      }

      const now = new Date().toISOString();
      const idemKey = `payout-${params.creatorId}-${Date.now()}`;
      const payout: PayoutRequest = {
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        creatorId: params.creatorId,
        amountCents: params.amountCents,
        currency: "USD",
        payoutMethod: params.payoutMethod,
        destinationSummary: params.destinationSummary,
        status: "requested",
        idempotencyKey: idemKey,
        reviewedBy: null,
        reviewedAt: null,
        rejectionReason: null,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };
      db.payoutRequests.unshift(payout);
      db.ledgerEntries.unshift({
        id: `led-${crypto.randomUUID().slice(0, 8)}`,
        userId: params.creatorId,
        organizationId: null,
        campaignId: null,
        submissionId: null,
        entryType: "payout_debit",
        amountCents: -params.amountCents,
        currency: "USD",
        description: `Payout request (${params.payoutMethod})`,
        idempotencyKey: `${idemKey}-debit`,
        isDemo: false,
        createdAt: now,
      });
      return payout;
    });
  }

  async getCreatorDashboard(creatorId: string): Promise<CreatorDashboardData> {
    const db = getDemoDb();
    const balance = computeDemoCreatorBalance(creatorId);
    const submissions = db.submissions.filter((s) => s.creatorId === creatorId);
    const joinedIds = new Set(
      db.campaignParticipants
        .filter((p) => p.creatorId === creatorId && p.status === "active")
        .map((p) => p.campaignId)
    );
    const allCampaigns = await this.listCampaigns({ includeNonPublic: false });
    const myCampaigns = allCampaigns.filter((c) => joinedIds.has(c.id));
    const recommendedCampaigns = allCampaigns
      .filter((c) => c.status === "active" && !joinedIds.has(c.id))
      .slice(0, 4);

    const totalEligibleViews = submissions.reduce((acc, s) => acc + s.eligibleViews, 0);
    const reviewedCount = submissions.filter(
      (s) => s.status !== "submitted" && s.status !== "under_review"
    ).length;
    const approvedCount = submissions.filter(
      (s) => s.status !== "rejected" && s.status !== "submitted" && s.status !== "under_review"
    ).length;
    const approvalRate = reviewedCount > 0 ? Math.round((approvedCount / reviewedCount) * 100) : 100;

    const ledger = db.ledgerEntries.filter((l) => l.userId === creatorId);
    const payouts = db.payoutRequests.filter((p) => p.creatorId === creatorId);
    const socialAccounts = db.socialAccounts.filter((a) => a.userId === creatorId);
    const notifications = db.notifications.filter((n) => n.userId === creatorId);
    const snapshots = db.performanceSnapshots.filter((sn) =>
      submissions.some((s) => s.id === sn.submissionId)
    );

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
      ledger,
      payouts,
      socialAccounts,
      notifications,
      chartSeries: Array.from(dailyEarningsMap.values()),
      campaignsLookup: Object.fromEntries(db.campaigns.map((c) => [c.id, c])),
    };
  }

  async getAdvertiserDashboard(userId: string): Promise<AdvertiserDashboardData> {
    const db = getDemoDb();
    const membership = db.organizationMemberships.find((m) => m.userId === userId);
    const organization = membership
      ? db.organizations.find((o) => o.id === membership.organizationId) ?? null
      : null;

    const campaigns = organization
      ? (await this.listCampaigns({ includeNonPublic: true })).filter(
          (c) => c.organizationId === organization.id
        )
      : [];

    const campaignIds = new Set(campaigns.map((c) => c.id));
    const submissions = db.submissions.filter((s) => campaignIds.has(s.campaignId));
    const paymentTransactions = organization
      ? db.paymentTransactions.filter((p) => p.organizationId === organization.id)
      : [];
    const ledger = organization
      ? db.ledgerEntries.filter((l) => l.organizationId === organization.id)
      : [];
    const refunds = organization
      ? db.refunds.filter((r) => r.organizationId === organization.id)
      : [];
    const reportLinks = db.campaignReportLinks.filter((r) => campaignIds.has(r.campaignId));
    const notifications = db.notifications.filter((n) => n.userId === userId);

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
    for (const snap of db.performanceSnapshots) {
      if (!campaignIds.has(snap.campaignId)) continue;
      const day = snap.capturedAt.slice(0, 10);
      const row = dailyMap.get(day);
      if (row) {
        row.views += snap.eligibleViewsDelta;
        row.spentCents += Math.round((snap.eligibleViewsDelta * 150) / 1000);
      }
    }

    return {
      organization,
      campaigns,
      submissions,
      paymentTransactions,
      ledger,
      refunds,
      reportLinks,
      notifications,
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
      creatorsLookup: Object.fromEntries(db.profiles.map((p) => [p.id, p])),
    };
  }

  async getAdminDashboard(): Promise<AdminDashboardData> {
    const db = getDemoDb();
    const campaigns = await this.listCampaigns({ includeNonPublic: true });
    const totalFundedCents = db.campaignBudgets.reduce((a, b) => a + b.totalFundingCents, 0);
    const totalFeesCents = db.campaignBudgets.reduce((a, b) => a + b.platformFeeCents, 0);
    const totalReservedAndPaidCents = db.campaignBudgets.reduce(
      (a, b) => a + b.reservedCents + b.paidCents,
      0
    );

    return {
      profiles: db.profiles,
      userRoles: db.userRoles,
      organizations: db.organizations,
      campaigns,
      submissions: db.submissions,
      payoutRequests: db.payoutRequests,
      refunds: db.refunds,
      paymentTransactions: db.paymentTransactions,
      ledgerEntries: db.ledgerEntries,
      supportTickets: db.supportTickets,
      auditLogs: db.auditLogs,
      platformSettings: db.platformSettings,
      summary: {
        totalUsers: db.profiles.length,
        pendingCampaigns: campaigns.filter((c) => c.status === "pending_review").length,
        pendingSubmissions: db.submissions.filter((s) =>
          ["submitted", "under_review"].includes(s.status)
        ).length,
        suspiciousSubmissions: db.submissions.filter((s) => s.suspiciousFlag).length,
        pendingOrgs: db.organizations.filter((o) => o.verificationStatus === "pending").length,
        openTickets: db.supportTickets.filter((t) => t.status === "open" || t.status === "in_progress")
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
  }) {
    return mutateDemoDb((db) => {
      const camp = db.campaigns.find((c) => c.id === params.campaignId);
      if (!camp) throw new RepositoryError("Campaign not found", 404);
      const now = new Date().toISOString();
      camp.status = params.decision;
      camp.moderationNotes = params.notes ?? camp.moderationNotes;
      if (params.decision === "active") {
        camp.approvedBy = params.admin.id;
        camp.approvedAt = now;
      }
      camp.updatedAt = now;

      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        userId: camp.createdBy,
        title: `Campaign ${params.decision}: ${camp.title}`,
        body: params.notes || `An administrator updated your campaign status to ${params.decision}.`,
        category: "campaign",
        actionUrl: "/advertiser/campaigns",
        isRead: false,
        createdAt: now,
      });

      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.admin.id,
        actorRole: "admin",
        action: `campaign.${params.decision}`,
        entityType: "campaign",
        entityId: camp.id,
        metadata: { notes: params.notes ?? null },
        createdAt: now,
      });

      return camp;
    });
  }

  async verifyOrganization(params: {
    organizationId: string;
    admin: SessionUser;
    status: "verified" | "rejected" | "pending";
    notes?: string;
  }) {
    return mutateDemoDb((db) => {
      const org = db.organizations.find((o) => o.id === params.organizationId);
      if (!org) throw new RepositoryError("Organization not found", 404);
      const now = new Date().toISOString();
      org.verificationStatus = params.status;
      org.verificationNotes = params.notes ?? org.verificationNotes;
      org.updatedAt = now;
      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.admin.id,
        actorRole: "admin",
        action: `organization.${params.status}`,
        entityType: "organization",
        entityId: org.id,
        metadata: { notes: params.notes ?? null },
        createdAt: now,
      });
      return org;
    });
  }

  async toggleUserSuspension(params: { userId: string; admin: SessionUser; suspended: boolean }) {
    if (params.userId === params.admin.id) {
      throw new RepositoryError("Cannot suspend your own admin account", 400);
    }
    return mutateDemoDb((db) => {
      const target = db.profiles.find((p) => p.id === params.userId);
      if (!target) throw new RepositoryError("User not found", 404);
      const now = new Date().toISOString();
      target.isSuspended = params.suspended;
      target.updatedAt = now;
      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.admin.id,
        actorRole: "admin",
        action: params.suspended ? "user.suspended" : "user.reinstated",
        entityType: "profile",
        entityId: target.id,
        metadata: {},
        createdAt: now,
      });
      return target;
    });
  }

  async updatePlatformSettings(params: {
    admin: SessionUser;
    platformFeeBps: number;
    minPayoutCents: number;
  }) {
    return mutateDemoDb((db) => {
      const now = new Date().toISOString();
      db.platformSettings.platformFeeBps = params.platformFeeBps;
      db.platformSettings.minPayoutCents = params.minPayoutCents;
      db.platformSettings.updatedBy = params.admin.id;
      db.platformSettings.updatedAt = now;
      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.admin.id,
        actorRole: "admin",
        action: "platform_settings.updated",
        entityType: "platform_settings",
        entityId: "1",
        metadata: {
          platformFeeBps: params.platformFeeBps,
          minPayoutCents: params.minPayoutCents,
        },
        createdAt: now,
      });
      return db.platformSettings;
    });
  }

  async resolveSupportTicket(params: {
    ticketId: string;
    admin: SessionUser;
    status: "in_progress" | "resolved" | "closed";
    resolutionNote?: string;
  }) {
    return mutateDemoDb((db) => {
      const ticket = db.supportTickets.find((t) => t.id === params.ticketId);
      if (!ticket) throw new RepositoryError("Ticket not found", 404);
      const now = new Date().toISOString();
      ticket.status = params.status;
      ticket.resolutionNote = params.resolutionNote ?? ticket.resolutionNote;
      ticket.assignedTo = params.admin.id;
      ticket.updatedAt = now;
      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.admin.id,
        actorRole: "admin",
        action: `ticket.${params.status}`,
        entityType: "support_ticket",
        entityId: ticket.id,
        metadata: {},
        createdAt: now,
      });
      return ticket;
    });
  }

  async processPayout(params: {
    payoutId: string;
    admin: SessionUser;
    decision: "approved" | "paid" | "rejected";
    reason?: string;
  }) {
    return mutateDemoDb((db) => {
      const payout = db.payoutRequests.find((p) => p.id === params.payoutId);
      if (!payout) throw new RepositoryError("Payout request not found", 404);
      if (payout.status === "paid") {
        throw new RepositoryError("Previously settled payouts cannot be reversed or modified", 400);
      }
      const now = new Date().toISOString();
      payout.status = params.decision;
      payout.reviewedBy = params.admin.id;
      payout.reviewedAt = now;
      payout.rejectionReason = params.reason ?? null;
      payout.updatedAt = now;
      if (params.decision === "rejected") {
        db.ledgerEntries.unshift({
          id: `led-${crypto.randomUUID().slice(0, 8)}`,
          userId: payout.creatorId,
          organizationId: null,
          campaignId: null,
          submissionId: null,
          entryType: "payout_reversal",
          amountCents: payout.amountCents,
          currency: "USD",
          description: `Reversed rejected payout ${payout.id}`,
          idempotencyKey: `rev-pay-${payout.id}`,
          isDemo: payout.isDemo,
          createdAt: now,
        });
      }
      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.admin.id,
        actorRole: "admin",
        action: `payout.${params.decision}`,
        entityType: "payout_request",
        entityId: payout.id,
        metadata: { amountCents: payout.amountCents },
        createdAt: now,
      });
      return payout;
    });
  }

  async issueRefund(params: {
    campaignId: string;
    admin: SessionUser;
    amountCents: number;
    reason: string;
  }) {
    return mutateDemoDb((db) => {
      const camp = db.campaigns.find((c) => c.id === params.campaignId);
      const budget = db.campaignBudgets.find((b) => b.campaignId === params.campaignId);
      if (!camp || !budget) throw new RepositoryError("Campaign budget not found", 404);
      const remaining = getRemainingPoolCents(budget);
      if (params.amountCents > remaining) {
        throw new RepositoryError(
          `Refund exceeds remaining unallocated pool ($${(remaining / 100).toFixed(2)})`,
          400
        );
      }
      const now = new Date().toISOString();
      budget.refundedCents += params.amountCents;
      budget.updatedAt = now;
      const refund = {
        id: `ref-${crypto.randomUUID().slice(0, 8)}`,
        organizationId: camp.organizationId,
        campaignId: camp.id,
        amountCents: params.amountCents,
        reason: params.reason,
        status: "processed" as const,
        idempotencyKey: `refund-${camp.id}-${Date.now()}`,
        processedBy: params.admin.id,
        processedAt: now,
        createdAt: now,
      };
      db.refunds.unshift(refund);
      db.ledgerEntries.unshift({
        id: `led-${crypto.randomUUID().slice(0, 8)}`,
        userId: null,
        organizationId: camp.organizationId,
        campaignId: camp.id,
        submissionId: null,
        entryType: "refund_credit",
        amountCents: params.amountCents,
        currency: "USD",
        description: `Refund processed for ${camp.title}: ${params.reason}`,
        idempotencyKey: `${refund.idempotencyKey}-ledger`,
        isDemo: camp.isDemo,
        createdAt: now,
      });
      db.auditLogs.unshift({
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        actorId: params.admin.id,
        actorRole: "admin",
        action: "refund.processed",
        entityType: "refund",
        entityId: refund.id,
        metadata: { campaignId: camp.id, amountCents: params.amountCents },
        createdAt: now,
      });
      return refund;
    });
  }

  async createReportLink(campaignId: string, user: SessionUser) {
    return mutateDemoDb((db) => {
      const camp = db.campaigns.find((c) => c.id === campaignId);
      if (!camp) throw new RepositoryError("Campaign not found", 404);
      if (!user.roles.includes("admin")) {
        const isMember = db.organizationMemberships.some(
          (m) => m.organizationId === camp.organizationId && m.userId === user.id
        );
        if (!isMember) throw new RepositoryError("FORBIDDEN", 403);
      }
      const record = {
        id: `rlink-${crypto.randomUUID().slice(0, 8)}`,
        campaignId,
        token: crypto.randomBytes(12).toString("hex"),
        createdBy: user.id,
        isRevoked: false,
        expiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
        createdAt: new Date().toISOString(),
      };
      db.campaignReportLinks.unshift(record);
      return record;
    });
  }

  async revokeReportLink(campaignId: string, linkId: string, user: SessionUser) {
    mutateDemoDb((db) => {
      const camp = db.campaigns.find((c) => c.id === campaignId);
      if (!camp) throw new RepositoryError("Campaign not found", 404);
      if (!user.roles.includes("admin")) {
        const isMember = db.organizationMemberships.some(
          (m) => m.organizationId === camp.organizationId && m.userId === user.id
        );
        if (!isMember) throw new RepositoryError("FORBIDDEN", 403);
      }
      const link = db.campaignReportLinks.find((l) => l.id === linkId && l.campaignId === campaignId);
      if (!link) throw new RepositoryError("Report link not found", 404);
      link.isRevoked = true;
    });
  }

  async getShareableReport(token: string) {
    const db = getDemoDb();
    const link = db.campaignReportLinks.find((r) => r.token === token);
    if (!link || link.isRevoked) return null;
    if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) return null;
    const campaign = await this.getCampaignById(link.campaignId);
    if (!campaign) return null;
    const submissions = db.submissions.filter((s) => s.campaignId === campaign.id);
    return { link, campaign, submissions };
  }

  async getCampaignExportRows(campaignId: string, user: SessionUser) {
    const db = getDemoDb();
    const camp = db.campaigns.find((c) => c.id === campaignId);
    if (!camp) throw new RepositoryError("Campaign not found", 404);
    if (!user.roles.includes("admin")) {
      const isMember = db.organizationMemberships.some(
        (m) => m.organizationId === camp.organizationId && m.userId === user.id
      );
      if (!isMember) throw new RepositoryError("Forbidden", 403);
    }
    const submissions = db.submissions.filter((s) => s.campaignId === camp.id);
    return { slug: camp.slug, submissions };
  }

  async connectSocialAccount(
    userId: string,
    input: { platform: SocialPlatform; handle: string; profileUrl: string }
  ) {
    return mutateDemoDb((db) => {
      const duplicate = db.socialAccounts.find(
        (a) => a.platform === input.platform && a.profileUrl === input.profileUrl
      );
      if (duplicate) {
        throw new RepositoryError("This social profile URL is already connected to an account.", 409);
      }
      const now = new Date().toISOString();
      const record = {
        id: `soc-${crypto.randomUUID().slice(0, 8)}`,
        userId,
        platform: input.platform,
        handle: input.handle.startsWith("@") ? input.handle : `@${input.handle}`,
        channelId: null,
        profileUrl: input.profileUrl,
        verificationCode: `AMP-VERIFY-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        isVerified: false,
        verifiedAt: null,
        followerCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      db.socialAccounts.push(record);
      return record;
    });
  }

  async verifySocialAccount(userId: string, accountId: string) {
    return mutateDemoDb((db) => {
      const acc = db.socialAccounts.find((a) => a.id === accountId && a.userId === userId);
      if (!acc) throw new RepositoryError("Social account not found", 404);
      acc.isVerified = true;
      acc.verifiedAt = new Date().toISOString();
      acc.updatedAt = new Date().toISOString();
      return acc;
    });
  }

  async listNotifications(userId: string) {
    return getDemoDb().notifications.filter((n) => n.userId === userId);
  }

  async markNotificationsRead(userId: string, opts: { notificationId?: string; markAll?: boolean }) {
    mutateDemoDb((db) => {
      for (const item of db.notifications) {
        if (item.userId !== userId) continue;
        if (opts.markAll || item.id === opts.notificationId) {
          item.isRead = true;
        }
      }
    });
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
    const now = new Date().toISOString();
    return mutateDemoDb((db) => {
      const record = {
        id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
        userId,
        category: input.category,
        subject: input.subject,
        description: input.description,
        relatedCampaignId: input.relatedCampaignId ?? null,
        relatedSubmissionId: input.relatedSubmissionId ?? null,
        status: "open" as const,
        assignedTo: null,
        resolutionNote: null,
        createdAt: now,
        updatedAt: now,
      };
      db.supportTickets.unshift(record);
      return record;
    });
  }

  async getProfile(userId: string) {
    return getDemoDb().profiles.find((p) => p.id === userId) ?? null;
  }

  async updateProfile(
    userId: string,
    input: {
      displayName: string;
      bio?: string;
      countryCode?: string;
      preferredCategories?: string[];
    }
  ) {
    return mutateDemoDb((db) => {
      const profile = db.profiles.find((p) => p.id === userId);
      if (!profile) return null;
      profile.displayName = input.displayName;
      if (input.bio !== undefined) profile.bio = input.bio || null;
      if (input.countryCode) profile.countryCode = input.countryCode;
      if (input.preferredCategories) {
        profile.preferredCategories = input.preferredCategories as ContentCategory[];
      }
      profile.updatedAt = new Date().toISOString();
      return profile;
    });
  }

  async deleteAccount(user: SessionUser) {
    mutateDemoDb((db) => {
      const profile = db.profiles.find((p) => p.id === user.id);
      if (profile) {
        profile.displayName = "Deleted Account";
        profile.email = `deleted-${profile.id}@redacted.local`;
        profile.bio = null;
        profile.isSuspended = true;
        profile.updatedAt = new Date().toISOString();
      }
      db.auditLogs.unshift({
        id: `aud-del-${Date.now()}`,
        actorId: user.id,
        actorRole: user.activeRole,
        action: "account.deleted",
        entityType: "profile",
        entityId: user.id,
        metadata: { selfService: true },
        createdAt: new Date().toISOString(),
      });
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
    const now = new Date().toISOString();
    if (input.role === "advertiser") {
      const orgId = mutateDemoDb((db) => {
        const profile = db.profiles.find((p) => p.id === user.id);
        if (profile) {
          profile.displayName = input.displayName;
          profile.countryCode = input.countryCode;
          profile.onboardingCompleted = true;
          profile.updatedAt = now;
        }

        const existingMem = db.organizationMemberships.find((m) => m.userId === user.id);
        if (existingMem) {
          const org = db.organizations.find((o) => o.id === existingMem.organizationId);
          if (org) {
            org.name = input.organizationName;
            org.organizationType = input.organizationType;
            org.websiteUrl = input.websiteUrl || null;
            org.contactEmail = input.contactEmail;
            org.contactPhone = input.contactPhone || null;
            org.countryCode = input.countryCode;
            org.updatedAt = now;
            return org.id;
          }
        }

        const newOrgId = `org-${crypto.randomUUID().slice(0, 8)}`;
        const slug = `${input.organizationName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${newOrgId.slice(-4)}`;
        db.organizations.push({
          id: newOrgId,
          name: input.organizationName,
          slug,
          organizationType: input.organizationType,
          websiteUrl: input.websiteUrl || null,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone || null,
          countryCode: input.countryCode,
          verificationStatus: "pending",
          verificationNotes: "Submitted during onboarding.",
          isDemo: user.isDemo,
          createdBy: user.id,
          createdAt: now,
          updatedAt: now,
        });

        db.organizationMemberships.push({
          id: `mem-${crypto.randomUUID().slice(0, 8)}`,
          organizationId: newOrgId,
          userId: user.id,
          memberRole: "owner",
          createdAt: now,
        });

        return newOrgId;
      });
      return { organizationId: orgId, redirectTo: "/advertiser" };
    }

    mutateDemoDb((db) => {
      const profile = db.profiles.find((p) => p.id === user.id);
      if (profile) {
        profile.displayName = input.displayName;
        profile.bio = input.bio ?? null;
        profile.countryCode = input.countryCode;
        profile.preferredCategories = input.preferredCategories as ContentCategory[];
        profile.onboardingCompleted = true;
        profile.updatedAt = now;
      }

      const exists = db.socialAccounts.some(
        (s) => s.userId === user.id && s.profileUrl === input.socialProfileUrl
      );
      if (!exists) {
        db.socialAccounts.push({
          id: `soc-${crypto.randomUUID().slice(0, 8)}`,
          userId: user.id,
          platform: input.socialPlatform,
          handle: input.socialHandle,
          channelId: null,
          profileUrl: input.socialProfileUrl,
          verificationCode: `AMP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          isVerified: false,
          verifiedAt: null,
          followerCount: 0,
          createdAt: now,
          updatedAt: now,
        });
      }
    });
    return { redirectTo: "/creator" };
  }

  async getOrganizationForUser(userId: string) {
    const db = getDemoDb();
    const mem = db.organizationMemberships.find((m) => m.userId === userId);
    if (!mem) return null;
    return db.organizations.find((o) => o.id === mem.organizationId) ?? null;
  }

  async syncYouTubeTracking() {
    if (!isYouTubeConfigured()) {
      return {
        synced: 0,
        unavailableMarked: 0,
        quotaExhausted: false,
        message:
          "YOUTUBE_API_KEY is missing in environment variables. Live YouTube Data API v3 polling is disabled until configured.",
      };
    }

    const db = getDemoDb();
    const targets = db.submissions.filter(
      (s) =>
        s.platform === "youtube" &&
        !s.isDemo &&
        ["approved", "tracking_performance", "reward_pending"].includes(s.status)
    );

    let synced = 0;
    let unavailableMarked = 0;

    for (const sub of targets.slice(0, 20)) {
      const snap = await fetchPlatformVideoSnapshot("youtube", sub.platformVideoId);
      if (snap.source === "adapter_unavailable") {
        if (snap.message?.toLowerCase().includes("not found")) {
          unavailableMarked += 1;
        }
        continue;
      }

      mutateDemoDb((draft) => {
        const target = draft.submissions.find((x) => x.id === sub.id);
        const camp = draft.campaigns.find((c) => c.id === sub.campaignId);
        const budget = draft.campaignBudgets.find((b) => b.campaignId === sub.campaignId);
        if (!target || !camp || !budget) return;

        const delta = Math.max(0, snap.viewCount - target.latestViews);
        const anomaly = delta > 25000 && snap.likeCount < Math.round(snap.viewCount * 0.002);

        target.latestViews = snap.viewCount;
        if (!anomaly) {
          target.eligibleViews = Math.max(0, snap.viewCount - target.baselineViews);
        } else {
          target.suspiciousFlag = true;
          target.suspiciousReason = "Sudden view velocity spike with low engagement ratio.";
        }

        const calc = calculateEligibleRewardCents({
          eligibleViews: target.eligibleViews,
          ratePer1kCents: camp.rewardRatePer1kCents,
          minEligibleViews: camp.minEligibleViews,
          maxRewardPerSubmissionCents: camp.maxRewardPerSubmissionCents,
          remainingPoolCents: getRemainingPoolCents(budget),
        });
        target.estimatedRewardCents = calc.payableCents;
        target.updatedAt = new Date().toISOString();

        draft.performanceSnapshots.push({
          id: `snap-${crypto.randomUUID().slice(0, 8)}`,
          submissionId: target.id,
          campaignId: target.campaignId,
          platform: "youtube",
          rawViews: snap.viewCount,
          eligibleViewsDelta: delta,
          likeCount: snap.likeCount,
          commentCount: snap.commentCount,
          source: "youtube_data_api_v3",
          anomalyDetected: anomaly,
          anomalyNote: anomaly ? target.suspiciousReason : null,
          capturedAt: new Date().toISOString(),
        });
        synced += 1;
      });
    }

    return { synced, unavailableMarked, quotaExhausted: false };
  }
}
