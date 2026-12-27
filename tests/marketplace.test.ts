import { describe, expect, it, beforeEach } from "vitest";
import {
  calculateCampaignBudgetSplit,
  calculateEligibleRewardCents,
} from "@/lib/format";
import { parseSocialVideoUrl } from "@/lib/platforms";
import { registerSchema } from "@/lib/validation";
import { createInitialDemoDatabase } from "@/lib/data/demo-seed";
import { DemoRepository } from "@/lib/data/demo-repository";
import { getDemoDb, resetDemoDb } from "@/lib/data/demo-store";
import { encodeDemoSession, decodeDemoSession } from "@/lib/auth/session";
import { isDemoModeAllowed, isLivePaymentsEnabled } from "@/lib/supabase/config";
import { SUBMISSION_STATUS_ORDER, type SessionUser } from "@/types/domain";

const repo = new DemoRepository();

describe("Financial & Reward Engine (Integer Minor Units)", () => {
  it("computes 20% platform fee and 80% reward pool accurately", () => {
    const split = calculateCampaignBudgetSplit(100000, 2000); // $1,000.00
    expect(split.platformFeeCents).toBe(20000);
    expect(split.rewardPoolCents).toBe(80000);
    expect(split.platformFeeCents + split.rewardPoolCents).toBe(100000);
  });

  it("enforces minimum qualifying views, per-submission cap, and remaining pool", () => {
    const belowMin = calculateEligibleRewardCents({
      eligibleViews: 850,
      ratePer1kCents: 160,
      minEligibleViews: 1000,
      maxRewardPerSubmissionCents: 50000,
      remainingPoolCents: 100000,
    });
    expect(belowMin.qualifies).toBe(false);
    expect(belowMin.payableCents).toBe(0);

    const cappedBySub = calculateEligibleRewardCents({
      eligibleViews: 1000000,
      ratePer1kCents: 160,
      minEligibleViews: 1000,
      maxRewardPerSubmissionCents: 50000,
      remainingPoolCents: 900000,
    });
    expect(cappedBySub.grossCents).toBe(160000);
    expect(cappedBySub.cappedCents).toBe(50000);
    expect(cappedBySub.payableCents).toBe(50000);

    const cappedByPool = calculateEligibleRewardCents({
      eligibleViews: 50000,
      ratePer1kCents: 160,
      minEligibleViews: 1000,
      maxRewardPerSubmissionCents: 50000,
      remainingPoolCents: 3200,
    });
    expect(cappedByPool.payableCents).toBe(3200);
  });
});

describe("Platform URL Parsing & Detection", () => {
  it("parses YouTube Shorts, watch URLs, and youtu.be links", () => {
    const shorts = parseSocialVideoUrl("https://www.youtube.com/shorts/abcDEF12345");
    expect(shorts?.platform).toBe("youtube");
    expect(shorts?.videoId).toBe("abcDEF12345");

    const watch = parseSocialVideoUrl("https://youtube.com/watch?v=xyz98765432");
    expect(watch?.platform).toBe("youtube");
    expect(watch?.videoId).toBe("xyz98765432");

    const shortHost = parseSocialVideoUrl("https://youtu.be/qrs12345678");
    expect(shortHost?.platform).toBe("youtube");
    expect(shortHost?.videoId).toBe("qrs12345678");
  });

  it("parses Instagram Reels and rejects unsupported hosts", () => {
    const reel = parseSocialVideoUrl("https://www.instagram.com/reel/C9xYz12345/");
    expect(reel?.platform).toBe("instagram");
    expect(reel?.videoId).toBe("C9xYz12345");

    expect(parseSocialVideoUrl("https://example.com/video/123")).toBeNull();
  });
});

describe("Registration Security & Guardian Consent", () => {
  it("never allows admin role assignment via public registration schema", () => {
    const res = registerSchema.safeParse({
      email: "attacker@example.com",
      password: "Password123!",
      displayName: "Attacker",
      role: "admin",
      acceptTerms: true,
    });
    expect(res.success).toBe(false);
  });

  it("requires guardian consent for users aged 13-17", () => {
    const minorYear = new Date().getFullYear() - 15;
    const withoutConsent = registerSchema.safeParse({
      email: "teen@example.com",
      password: "Password123!",
      displayName: "Teen Creator",
      role: "creator",
      birthYear: minorYear,
      acceptTerms: true,
    });
    expect(withoutConsent.success).toBe(false);

    const withConsent = registerSchema.safeParse({
      email: "teen@example.com",
      password: "Password123!",
      displayName: "Teen Creator",
      role: "creator",
      birthYear: minorYear,
      guardianConsentConfirmed: true,
      acceptTerms: true,
    });
    expect(withConsent.success).toBe(true);
  });
});

describe("Demo Seed Integrity & Safeguards", () => {
  beforeEach(() => {
    resetDemoDb();
  });

  it("contains 12 music campaigns, 4 clipping campaigns, 3 orgs, 20 creators, and all 8 submission statuses", () => {
    const seed = createInitialDemoDatabase();
    expect(seed.campaigns.filter((c) => c.campaignType === "music_promotion").length).toBe(12);
    expect(seed.campaigns.filter((c) => c.campaignType === "content_clipping").length).toBe(4);
    expect(seed.organizations.length).toBe(3);
    expect(seed.profiles.filter((p) => p.id.startsWith("user-creator-")).length).toBe(20);

    const statuses = new Set(seed.submissions.map((s) => s.status));
    for (const s of SUBMISSION_STATUS_ORDER) {
      expect(statuses.has(s)).toBe(true);
    }
  });

  it("blocks withdrawing demonstration balances", async () => {
    await expect(
      repo.requestPayout({
        creatorId: "user-creator-01",
        amountCents: 5000,
        payoutMethod: "test_bank_transfer",
        destinationSummary: "Demo Checking 4821",
      })
    ).rejects.toThrow(/Demonstration balances cannot be withdrawn/i);
  });

  it("prevents duplicate video submissions within the same campaign", async () => {
    const first = await repo.submitVideo({
      campaignId: "camp-01",
      creatorId: "user-creator-01",
      videoUrl: "https://www.youtube.com/shorts/uniqueTest999",
      captionSnapshot: "Testing #ad",
      isDemoUser: true,
    });
    expect(first.platformVideoId).toBe("uniqueTest999");

    await expect(
      repo.submitVideo({
        campaignId: "camp-01",
        creatorId: "user-creator-01",
        videoUrl: "https://youtube.com/watch?v=uniqueTest999",
        captionSnapshot: "Duplicate #ad",
        isDemoUser: true,
      })
    ).rejects.toThrow(/already been submitted/i);
  });

  it("signs and verifies HMAC demo session tokens", () => {
    const token = encodeDemoSession({
      userId: "user-creator-01",
      activeRole: "creator",
      exp: Date.now() + 60_000,
    });
    const decoded = decodeDemoSession(token);
    expect(decoded?.userId).toBe("user-creator-01");
    expect(decodeDemoSession(`${token}tampered`)).toBeNull();
  });
});

describe("Full Campaign Lifecycle, Reversals & Cross-Account Authorization", () => {
  const advertiserSession: SessionUser = {
    id: "user-adv-01",
    email: "advertiser@amplify.demo",
    displayName: "Claire Sutton",
    roles: ["advertiser"],
    activeRole: "advertiser",
    organizationId: "org-01",
    isDemo: true,
    onboardingCompleted: true,
    mode: "demo",
  };

  const otherAdvertiserSession: SessionUser = {
    id: "user-adv-02",
    email: "label@kineticlabs.demo",
    displayName: "Andre Sterling",
    roles: ["advertiser"],
    activeRole: "advertiser",
    organizationId: "org-02",
    isDemo: true,
    onboardingCompleted: true,
    mode: "demo",
  };

  const adminSession: SessionUser = {
    id: "user-admin-01",
    email: "admin@amplify.demo",
    displayName: "Jordan Avery",
    roles: ["admin"],
    activeRole: "admin",
    organizationId: null,
    isDemo: true,
    onboardingCompleted: true,
    mode: "demo",
  };

  beforeEach(() => {
    resetDemoDb();
  });

  it("executes full lifecycle: create -> moderate -> join -> submit -> approve -> idempotent reward -> reject reversal", async () => {
    // 1. Advertiser creates campaign ($1,000 funding -> $200 fee, $800 pool)
    const created = await repo.createCampaign({
      user: advertiserSession,
      input: {
        campaignType: "music_promotion",
        title: "Audit Track — Lifecycle Wave",
        artistOrBrandName: "Maren Cole",
        songTitle: "Audit Track",
        description: "Lifecycle verification test campaign with complete rules.",
        creativeBrief: "Use authorized 15s stem with clear #ad caption disclosure.",
        coverArtworkUrl: "/artwork/cover-01.svg",
        destinationUrl: "https://example.com/release",
        categories: ["Music"],
        supportedPlatforms: ["youtube"],
        requiredCaption: "Audit Track #ad",
        requiredHashtags: ["#ad"],
        disclosureText: "#ad #sponsored",
        contentGuidelines: ["Use authorized audio"],
        prohibitedContent: ["No fake views"],
        minVideoDurationSeconds: 15,
        deadlineDays: 30,
        totalFundingCents: 100000,
        rewardRatePer1kCents: 200, // $2.00 per 1K views
        maxRewardPerSubmissionCents: 30000, // $300 cap
        minEligibleViews: 1000,
        submitForModeration: true,
      },
    });
    expect(created.status).toBe("pending_review");
    expect(created.budget.platformFeeCents).toBe(20000);
    expect(created.budget.rewardPoolCents).toBe(80000);

    // 2. Admin approves campaign
    const approvedCamp = await repo.moderateCampaign({
      campaignId: created.id,
      admin: adminSession,
      decision: "active",
      notes: "Approved in lifecycle test",
    });
    expect(approvedCamp.status).toBe("active");

    // 3. Creator joins and submits video
    const participant = await repo.joinCampaign(created.id, "user-creator-02");
    expect(participant.status).toBe("active");

    const sub = await repo.submitVideo({
      campaignId: created.id,
      creatorId: "user-creator-02",
      videoUrl: "https://www.youtube.com/shorts/lifecycle01",
      captionSnapshot: "Audit Track #ad",
      isDemoUser: true,
    });
    expect(sub.status).toBe("submitted");

    // 4. Cross-account advertiser (org-02) is blocked from reviewing org-01's submission
    await expect(
      repo.reviewSubmission({
        submissionId: sub.id,
        reviewer: otherAdvertiserSession,
        status: "approved",
      })
    ).rejects.toThrow(/forbidden/i);

    // 5. Owning advertiser reviews and locks reward for 25,000 views ($50.00 = 5000 cents)
    const beforeBal = (await repo.getCreatorBalance("user-creator-02")).lifetimeApprovedCents;
    const rewarded = await repo.reviewSubmission({
      submissionId: sub.id,
      reviewer: advertiserSession,
      status: "reward_approved",
      eligibleViewsOverride: 25000,
      feedback: "Verified views",
    });
    expect(rewarded.approvedRewardCents).toBe(5000);

    const campAfterReward = (await repo.getCampaignById(created.id))!;
    expect(campAfterReward.budget.reservedCents).toBe(5000);
    expect((await repo.getCreatorBalance("user-creator-02")).lifetimeApprovedCents).toBe(
      beforeBal + 5000
    );

    // 6. Calling reward_approved again with same views does NOT duplicate reward
    const reRun = await repo.reviewSubmission({
      submissionId: sub.id,
      reviewer: advertiserSession,
      status: "reward_approved",
      eligibleViewsOverride: 25000,
    });
    expect(reRun.approvedRewardCents).toBe(5000);
    expect((await repo.getCampaignById(created.id))!.budget.reservedCents).toBe(5000);

    // 7. Rejecting after approval reverses reserved budget and appends reward_reversal
    const reversed = await repo.reviewSubmission({
      submissionId: sub.id,
      reviewer: adminSession,
      status: "rejected",
      rejectionReason: "Post-audit traffic violation",
    });
    expect(reversed.approvedRewardCents).toBe(0);
    expect((await repo.getCampaignById(created.id))!.budget.reservedCents).toBe(0);
    const revEntry = getDemoDb().ledgerEntries.find(
      (l) => l.submissionId === sub.id && l.entryType === "reward_reversal"
    );
    expect(revEntry?.amountCents).toBe(-5000);
  });

  it("disables demo mode when Supabase or production flags are active and keeps live payments off", () => {
    const origEnv = { ...process.env };
    try {
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo-project.supabase.co";
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
      expect(isDemoModeAllowed()).toBe(false);

      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      process.env.VERCEL_ENV = "production";
      delete process.env.ALLOW_DEMO_MODE;
      expect(isDemoModeAllowed()).toBe(false);

      process.env.PAYMENTS_MODE = "live";
      process.env.STRIPE_SECRET_KEY = "sk_test";
      expect(isLivePaymentsEnabled()).toBe(false);
    } finally {
      process.env = origEnv;
    }
  });
});
