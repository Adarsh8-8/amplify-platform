import type {
  AuditLog,
  Campaign,
  CampaignBudget,
  CampaignParticipant,
  CampaignReportLink,
  CampaignStatus,
  CampaignType,
  CampaignWithDetails,
  LedgerEntry,
  NotificationItem,
  Organization,
  OrgType,
  PaymentTransaction,
  PayoutRequest,
  PlatformSettings,
  Profile,
  RefundRecord,
  SessionUser,
  SocialAccount,
  SocialPlatform,
  Submission,
  SubmissionStatus,
  SupportTicket,
  UserRoleRecord,
} from "@/types/domain";

export class RepositoryError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "RepositoryError";
    this.status = status;
  }
}

export interface CampaignListFilters {
  query?: string;
  category?: string;
  platform?: SocialPlatform | "all";
  campaignType?: CampaignType | "all";
  status?: CampaignStatus | "all";
  minRateCents?: number;
  sort?: "newest" | "highest_reward" | "available_budget";
  includeNonPublic?: boolean;
}

export interface CreateCampaignInput {
  campaignType: CampaignType;
  title: string;
  artistOrBrandName: string;
  songTitle?: string;
  description: string;
  creativeBrief: string;
  coverArtworkUrl: string;
  audioAssetUrl?: string;
  audioAssetTitle?: string;
  destinationUrl: string;
  categories: string[];
  supportedPlatforms: SocialPlatform[];
  requiredCaption: string;
  requiredHashtags: string[];
  disclosureText: string;
  contentGuidelines: string[];
  prohibitedContent: string[];
  minVideoDurationSeconds: number;
  deadlineDays: number;
  totalFundingCents: number;
  rewardRatePer1kCents: number;
  maxRewardPerSubmissionCents: number;
  minEligibleViews: number;
  submitForModeration: boolean;
}

export interface CreatorBalanceSummary {
  lifetimeApprovedCents: number;
  availableLiveCents: number;
  availableDemoCents: number;
  pendingCents: number;
  minPayoutCents: number;
  livePaymentsEnabled: boolean;
}

export interface CreatorDashboardData {
  balance: CreatorBalanceSummary;
  totalEligibleViews: number;
  activeCampaignCount: number;
  approvalRate: number;
  submissions: Submission[];
  myCampaigns: CampaignWithDetails[];
  recommendedCampaigns: CampaignWithDetails[];
  ledger: LedgerEntry[];
  payouts: PayoutRequest[];
  socialAccounts: SocialAccount[];
  notifications: NotificationItem[];
  chartSeries: Array<{ date: string; earningsCents: number; views: number }>;
  campaignsLookup: Record<string, Campaign>;
}

export interface AdvertiserDashboardData {
  organization: Organization | null;
  campaigns: CampaignWithDetails[];
  submissions: Submission[];
  paymentTransactions: PaymentTransaction[];
  ledger: LedgerEntry[];
  refunds: RefundRecord[];
  reportLinks: CampaignReportLink[];
  notifications: NotificationItem[];
  metrics: {
    totalSpentCents: number;
    totalFundedCents: number;
    remainingBudgetCents: number;
    activeCampaigns: number;
    totalEligibleViews: number;
    approvedPosts: number;
    avgCostPer1kCents: number;
  };
  chartSeries: Array<{ date: string; views: number; spentCents: number }>;
  creatorsLookup: Record<string, Profile>;
}

export interface AdminDashboardData {
  profiles: Profile[];
  userRoles: UserRoleRecord[];
  organizations: Organization[];
  campaigns: CampaignWithDetails[];
  submissions: Submission[];
  payoutRequests: PayoutRequest[];
  refunds: RefundRecord[];
  paymentTransactions: PaymentTransaction[];
  ledgerEntries: LedgerEntry[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLog[];
  platformSettings: PlatformSettings;
  summary: {
    totalUsers: number;
    pendingCampaigns: number;
    pendingSubmissions: number;
    suspiciousSubmissions: number;
    pendingOrgs: number;
    openTickets: number;
    totalFundedCents: number;
    totalFeesCents: number;
    totalReservedAndPaidCents: number;
  };
}

export interface MarketplaceRepository {
  readonly kind: "demo" | "supabase";

  getPlatformSettings(): Promise<PlatformSettings>;
  listCampaigns(filters?: CampaignListFilters): Promise<CampaignWithDetails[]>;
  getCampaignById(idOrSlug: string): Promise<CampaignWithDetails | null>;
  isUserJoinedCampaign(campaignId: string, creatorId: string): Promise<boolean>;
  joinCampaign(campaignId: string, creatorId: string): Promise<CampaignParticipant>;
  createCampaign(params: { user: SessionUser; input: CreateCampaignInput }): Promise<CampaignWithDetails>;

  submitVideo(params: {
    campaignId: string;
    creatorId: string;
    videoUrl: string;
    captionSnapshot?: string;
    resubmissionOf?: string;
    isDemoUser: boolean;
  }): Promise<Submission>;

  reviewSubmission(params: {
    submissionId: string;
    reviewer: SessionUser;
    status: SubmissionStatus;
    feedback?: string;
    rejectionReason?: string;
    flagSuspicious?: boolean;
    suspiciousReason?: string;
    eligibleViewsOverride?: number;
  }): Promise<Submission>;

  getCreatorBalance(creatorId: string): Promise<CreatorBalanceSummary>;
  requestPayout(params: {
    creatorId: string;
    amountCents: number;
    payoutMethod: "test_bank_transfer" | "test_paypal";
    destinationSummary: string;
  }): Promise<PayoutRequest>;

  getCreatorDashboard(creatorId: string): Promise<CreatorDashboardData>;
  getAdvertiserDashboard(userId: string): Promise<AdvertiserDashboardData>;
  getAdminDashboard(): Promise<AdminDashboardData>;

  moderateCampaign(params: {
    campaignId: string;
    admin: SessionUser;
    decision: "active" | "rejected" | "paused";
    notes?: string;
  }): Promise<Campaign>;

  verifyOrganization(params: {
    organizationId: string;
    admin: SessionUser;
    status: "verified" | "rejected" | "pending";
    notes?: string;
  }): Promise<Organization>;

  toggleUserSuspension(params: {
    userId: string;
    admin: SessionUser;
    suspended: boolean;
  }): Promise<Profile>;

  updatePlatformSettings(params: {
    admin: SessionUser;
    platformFeeBps: number;
    minPayoutCents: number;
  }): Promise<PlatformSettings>;

  resolveSupportTicket(params: {
    ticketId: string;
    admin: SessionUser;
    status: "in_progress" | "resolved" | "closed";
    resolutionNote?: string;
  }): Promise<SupportTicket>;

  processPayout(params: {
    payoutId: string;
    admin: SessionUser;
    decision: "approved" | "paid" | "rejected";
    reason?: string;
  }): Promise<PayoutRequest>;

  issueRefund(params: {
    campaignId: string;
    admin: SessionUser;
    amountCents: number;
    reason: string;
  }): Promise<RefundRecord>;

  createReportLink(campaignId: string, user: SessionUser): Promise<CampaignReportLink>;
  revokeReportLink(campaignId: string, linkId: string, user: SessionUser): Promise<void>;
  getShareableReport(token: string): Promise<{
    link: CampaignReportLink;
    campaign: CampaignWithDetails;
    submissions: Submission[];
  } | null>;
  getCampaignExportRows(campaignId: string, user: SessionUser): Promise<{
    slug: string;
    submissions: Submission[];
  }>;

  connectSocialAccount(
    userId: string,
    input: { platform: SocialPlatform; handle: string; profileUrl: string }
  ): Promise<SocialAccount>;
  verifySocialAccount(userId: string, accountId: string): Promise<SocialAccount>;

  listNotifications(userId: string): Promise<NotificationItem[]>;
  markNotificationsRead(userId: string, opts: { notificationId?: string; markAll?: boolean }): Promise<void>;

  createSupportTicket(
    userId: string,
    input: {
      category: SupportTicket["category"];
      subject: string;
      description: string;
      relatedCampaignId?: string;
      relatedSubmissionId?: string;
    }
  ): Promise<SupportTicket>;

  getProfile(userId: string): Promise<Profile | null>;
  updateProfile(
    userId: string,
    input: {
      displayName: string;
      bio?: string;
      countryCode?: string;
      preferredCategories?: string[];
    }
  ): Promise<Profile | null>;
  deleteAccount(user: SessionUser): Promise<void>;

  completeOnboarding(
    user: SessionUser,
    input:
      | {
          role: "advertiser";
          displayName: string;
          organizationName: string;
          organizationType: OrgType;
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
  ): Promise<{ organizationId?: string; redirectTo: string }>;

  getOrganizationForUser(userId: string): Promise<Organization | null>;

  syncYouTubeTracking(opts: { useAdminClient?: boolean }): Promise<{
    synced: number;
    unavailableMarked: number;
    quotaExhausted: boolean;
    message?: string;
  }>;
}

export function getRemainingPoolCents(budget: CampaignBudget): number {
  return Math.max(
    0,
    budget.rewardPoolCents - (budget.reservedCents + budget.paidCents + budget.refundedCents)
  );
}
