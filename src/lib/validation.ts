import { z } from "zod";
import { CONTENT_CATEGORIES } from "@/types/domain";

export const registerSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address").max(255),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
    displayName: z.string().trim().min(2, "Display name must be at least 2 characters").max(80),
    role: z.enum(["creator", "advertiser"]), // Admin role NEVER assignable from public signup
    acceptTerms: z.literal(true, {
      message: "You must accept the Terms of Service and Privacy Policy",
    }),
    birthYear: z.number().int().min(1920).max(2020).optional(),
    guardianConsentConfirmed: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.birthYear !== undefined) {
      const currentYear = new Date().getFullYear();
      const age = currentYear - data.birthYear;
      if (age < 13) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["birthYear"],
          message: "You must be at least 13 years old to register on this platform.",
        });
      } else if (age < 18 && !data.guardianConsentConfirmed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["guardianConsentConfirmed"],
          message: "Creators aged 13–17 require verified parent or legal guardian consent.",
        });
      }
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const creatorOnboardingSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(400).optional(),
  countryCode: z.string().trim().length(2).default("US"),
  preferredCategories: z
    .array(z.enum(CONTENT_CATEGORIES as [string, ...string[]]))
    .min(1, "Select at least one content category")
    .max(6),
  socialPlatform: z.enum(["youtube", "instagram", "tiktok"]),
  socialHandle: z.string().trim().min(2, "Enter your handle").max(80),
  socialProfileUrl: z.string().trim().url("Enter a valid social profile URL"),
});

export const advertiserOnboardingSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  organizationName: z.string().trim().min(2, "Business or artist name is required").max(120),
  organizationType: z.enum(["independent_artist", "record_label", "marketing_agency", "brand"]),
  websiteUrl: z
    .string()
    .trim()
    .url("Enter a valid website URL (https://...)")
    .or(z.literal("")),
  contactEmail: z.string().trim().email("Enter a valid business contact email"),
  contactPhone: z.string().trim().max(30).optional(),
  countryCode: z.string().trim().length(2).default("US"),
});

export const submitVideoSchema = z.object({
  campaignId: z.string().min(1),
  videoUrl: z.string().trim().url("Enter a valid YouTube or Instagram video URL"),
  captionSnapshot: z.string().trim().max(2200).optional(),
  disclosureConfirmed: z.literal(true, {
    message: "Confirm advertising disclosure compliance before submitting",
  }),
  originalityConfirmed: z.literal(true, {
    message: "Confirm your submission adheres to authorized asset & IP terms",
  }),
  resubmissionOf: z.string().optional(),
});

export const createCampaignSchema = z.object({
  campaignType: z.enum(["music_promotion", "content_clipping", "logo_promotion", "ugc_campaign"]),
  title: z.string().trim().min(4, "Campaign title must be at least 4 characters").max(120),
  artistOrBrandName: z.string().trim().min(2).max(100),
  songTitle: z.string().trim().max(100).optional(),
  description: z.string().trim().min(20, "Provide a clear campaign description").max(1500),
  creativeBrief: z.string().trim().min(20, "Provide actionable creative instructions").max(2500),
  coverArtworkUrl: z.string().trim().min(1),
  audioAssetUrl: z.string().trim().optional(),
  audioAssetTitle: z.string().trim().max(120).optional(),
  destinationUrl: z.string().trim().url("Enter a valid destination URL").or(z.literal("")),
  categories: z.array(z.string()).min(1, "Select at least one content category"),
  supportedPlatforms: z.array(z.enum(["youtube", "instagram", "tiktok"])).min(1),
  requiredCaption: z.string().trim().max(500).default(""),
  requiredHashtags: z.array(z.string()).default([]),
  disclosureText: z.string().trim().min(2).max(120).default("#ad #sponsored"),
  contentGuidelines: z.array(z.string()).min(1),
  prohibitedContent: z.array(z.string()).min(1),
  minVideoDurationSeconds: z.number().int().min(5).max(180).default(15),
  deadlineDays: z.number().int().min(7).max(180).default(30),
  totalFundingCents: z.number().int().min(10000, "Minimum campaign funding is $100.00").max(50000000),
  rewardRatePer1kCents: z.number().int().min(25, "Minimum rate is $0.25 per 1,000 views").max(50000),
  maxRewardPerSubmissionCents: z.number().int().min(500, "Minimum cap per submission is $5.00").max(10000000),
  minEligibleViews: z.number().int().min(100).max(100000).default(1000),
  ipPermissionConfirmed: z.literal(true, {
    message: "You must confirm IP ownership or licensing rights",
  }),
  submitForModeration: z.boolean().default(true),
});

export const reviewSubmissionSchema = z.object({
  status: z.enum([
    "under_review",
    "approved",
    "tracking_performance",
    "reward_pending",
    "reward_approved",
    "rejected",
  ]),
  feedback: z.string().trim().max(600).optional(),
  rejectionReason: z.string().trim().max(400).optional(),
  flagSuspicious: z.boolean().optional(),
  suspiciousReason: z.string().trim().max(400).optional(),
  eligibleViewsOverride: z.number().int().min(0).optional(),
});

export const payoutRequestSchema = z.object({
  amountCents: z.number().int().min(100),
  payoutMethod: z.enum(["test_bank_transfer", "test_paypal"]),
  destinationSummary: z.string().trim().min(4).max(120),
});

export const supportTicketSchema = z.object({
  category: z.enum(["general", "payout", "submission_dispute", "campaign_moderation", "account_privacy"]),
  subject: z.string().trim().min(4).max(140),
  description: z.string().trim().min(12).max(2000),
  relatedCampaignId: z.string().optional(),
  relatedSubmissionId: z.string().optional(),
});

export const socialConnectSchema = z.object({
  platform: z.enum(["youtube", "instagram", "tiktok"]),
  handle: z.string().trim().min(2).max(80),
  profileUrl: z.string().trim().url("Enter a valid profile URL"),
});
