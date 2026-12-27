export type AppRole = "creator" | "advertiser" | "admin";
export type OrgType = "independent_artist" | "record_label" | "marketing_agency" | "brand";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";
export type SocialPlatform = "youtube" | "instagram" | "tiktok";
export type CampaignType = "music_promotion" | "content_clipping" | "logo_promotion" | "ugc_campaign";
export type CampaignStatus =
  | "draft"
  | "pending_review"
  | "active"
  | "paused"
  | "completed"
  | "rejected"
  | "archived";

export type SubmissionStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "tracking_performance"
  | "reward_pending"
  | "reward_approved"
  | "paid"
  | "rejected";

export type ContentCategory =
  | "Anime"
  | "Movies"
  | "Gaming"
  | "Sports"
  | "Cars"
  | "Lifestyle"
  | "Music"
  | "Fitness"
  | "Memes"
  | "Original content";

export const CONTENT_CATEGORIES: ContentCategory[] = [
  "Anime",
  "Movies",
  "Gaming",
  "Sports",
  "Cars",
  "Lifestyle",
  "Music",
  "Fitness",
  "Memes",
  "Original content",
];

export const SUBMISSION_STATUS_ORDER: SubmissionStatus[] = [
  "submitted",
  "under_review",
  "approved",
  "tracking_performance",
  "reward_pending",
  "reward_approved",
  "paid",
  "rejected",
];

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  countryCode: string;
  birthYear: number | null;
  guardianConsentAt: string | null;
  termsAcceptedAt: string | null;
  onboardingCompleted: boolean;
  preferredCategories: ContentCategory[];
  isSuspended: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserRoleRecord {
  id: string;
  userId: string;
  role: AppRole;
  grantedBy: string | null;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  organizationType: OrgType;
  websiteUrl: string | null;
  contactEmail: string;
  contactPhone: string | null;
  countryCode: string;
  verificationStatus: VerificationStatus;
  verificationNotes: string | null;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationMembership {
  id: string;
  organizationId: string;
  userId: string;
  memberRole: "owner" | "manager" | "analyst";
  createdAt: string;
}

export interface SocialAccount {
  id: string;
  userId: string;
  platform: SocialPlatform;
  handle: string;
  channelId: string | null;
  profileUrl: string;
  verificationCode: string | null;
  isVerified: boolean;
  verifiedAt: string | null;
  followerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  organizationId: string;
  slug: string;
  title: string;
  artistOrBrandName: string;
  songTitle: string | null;
  campaignType: CampaignType;
  status: CampaignStatus;
  description: string;
  creativeBrief: string;
  coverArtworkUrl: string;
  destinationUrl: string | null;
  categories: ContentCategory[];
  supportedPlatforms: SocialPlatform[];
  rewardRatePer1kCents: number;
  maxRewardPerSubmissionCents: number;
  minEligibleViews: number;
  startsAt: string;
  deadlineAt: string;
  isFeatured: boolean;
  isDemo: boolean;
  moderationNotes: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignAsset {
  id: string;
  campaignId: string;
  assetType: "audio_preview" | "audio_master" | "video_kit" | "brand_logo" | "cover_art";
  title: string;
  fileUrl: string;
  mimeType: string;
  durationSeconds: number | null;
  fileSizeBytes: number | null;
  isDownloadable: boolean;
  createdAt: string;
}

export interface CampaignRequirements {
  id: string;
  campaignId: string;
  requiredCaption: string;
  requiredHashtags: string[];
  disclosureText: string;
  minVideoDurationSeconds: number;
  contentGuidelines: string[];
  prohibitedContent: string[];
  exampleSubmissionUrls: string[];
  ipPermissionConfirmed: boolean;
}

export interface CampaignBudget {
  id: string;
  campaignId: string;
  totalFundingCents: number;
  platformFeeBps: number;
  platformFeeCents: number;
  rewardPoolCents: number;
  reservedCents: number;
  paidCents: number;
  refundedCents: number;
  currency: "USD";
  updatedAt: string;
}

export interface CampaignWithDetails extends Campaign {
  organization: Organization | null;
  budget: CampaignBudget;
  requirements: CampaignRequirements;
  assets: CampaignAsset[];
  participantCount: number;
  submissionCount: number;
  totalEligibleViews: number;
}

export interface CampaignParticipant {
  id: string;
  campaignId: string;
  creatorId: string;
  joinedAt: string;
  acceptedTermsAt: string;
  status: "active" | "withdrawn" | "removed";
}

export interface Submission {
  id: string;
  campaignId: string;
  creatorId: string;
  socialAccountId: string | null;
  platform: SocialPlatform;
  videoUrl: string;
  platformVideoId: string;
  videoTitle: string | null;
  captionSnapshot: string | null;
  disclosureVerified: boolean;
  ownershipVerified: boolean;
  status: SubmissionStatus;
  baselineViews: number;
  latestViews: number;
  eligibleViews: number;
  estimatedRewardCents: number;
  approvedRewardCents: number;
  suspiciousFlag: boolean;
  suspiciousReason: string | null;
  rejectionReason: string | null;
  moderatorFeedback: string | null;
  resubmissionOf: string | null;
  isDemo: boolean;
  submittedAt: string;
  updatedAt: string;
}

export interface SubmissionReview {
  id: string;
  submissionId: string;
  reviewerId: string;
  previousStatus: SubmissionStatus;
  newStatus: SubmissionStatus;
  feedback: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export interface PerformanceSnapshot {
  id: string;
  submissionId: string;
  campaignId: string;
  platform: SocialPlatform;
  rawViews: number;
  eligibleViewsDelta: number;
  likeCount: number;
  commentCount: number;
  source: string;
  anomalyDetected: boolean;
  anomalyNote: string | null;
  capturedAt: string;
}

export interface RewardCalculation {
  id: string;
  submissionId: string;
  campaignId: string;
  creatorId: string;
  eligibleViews: number;
  ratePer1kCents: number;
  grossCalculatedCents: number;
  cappedRewardCents: number;
  idempotencyKey: string;
  status: "pending" | "approved" | "paid" | "reversed";
  calculatedAt: string;
  approvedAt: string | null;
}

export interface LedgerEntry {
  id: string;
  userId: string | null;
  organizationId: string | null;
  campaignId: string | null;
  submissionId: string | null;
  entryType:
    | "campaign_funding"
    | "platform_fee"
    | "reward_accrual"
    | "reward_reversal"
    | "payout_debit"
    | "payout_reversal"
    | "refund_credit";
  amountCents: number;
  currency: "USD";
  description: string;
  idempotencyKey: string;
  isDemo: boolean;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  organizationId: string;
  campaignId: string;
  amountCents: number;
  platformFeeCents: number;
  currency: "USD";
  provider: string;
  providerReference: string | null;
  status: "pending" | "succeeded" | "failed" | "refunded" | "test_mode";
  idempotencyKey: string;
  isDemo: boolean;
  createdAt: string;
}

export interface PayoutRequest {
  id: string;
  creatorId: string;
  amountCents: number;
  currency: "USD";
  payoutMethod: string;
  destinationSummary: string;
  status: "requested" | "under_review" | "approved" | "processing" | "paid" | "rejected" | "cancelled";
  idempotencyKey: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RefundRecord {
  id: string;
  organizationId: string;
  campaignId: string;
  amountCents: number;
  reason: string;
  status: "requested" | "approved" | "processed" | "rejected";
  idempotencyKey: string;
  processedBy: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: string;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  category: "general" | "payout" | "submission_dispute" | "campaign_moderation" | "account_privacy";
  subject: string;
  description: string;
  relatedCampaignId: string | null;
  relatedSubmissionId: string | null;
  status: "open" | "in_progress" | "resolved" | "closed";
  assignedTo: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorRole: AppRole | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface CampaignReportLink {
  id: string;
  campaignId: string;
  token: string;
  createdBy: string;
  isRevoked: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface PlatformSettings {
  platformFeeBps: number;
  minPayoutCents: number;
  livePaymentsEnabled: boolean;
  updatedBy: string | null;
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  roles: AppRole[];
  activeRole: AppRole;
  organizationId: string | null;
  isDemo: boolean;
  onboardingCompleted: boolean;
  mode: "supabase" | "demo";
}
