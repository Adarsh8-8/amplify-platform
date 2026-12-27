import type {
  AppRole,
  AuditLog,
  Campaign,
  CampaignAsset,
  CampaignBudget,
  CampaignParticipant,
  CampaignReportLink,
  CampaignRequirements,
  ContentCategory,
  LedgerEntry,
  NotificationItem,
  Organization,
  OrgType,
  PaymentTransaction,
  PayoutRequest,
  PerformanceSnapshot,
  PlatformSettings,
  Profile,
  RefundRecord,
  SocialAccount,
  SocialPlatform,
  Submission,
  SubmissionStatus,
  SupportTicket,
  UserRoleRecord,
  VerificationStatus,
} from "@/types/domain";

export type DbRow = Record<string, unknown>;

export function mapProfile(r: DbRow): Profile {
  return {
    id: String(r.id),
    email: String(r.email ?? ""),
    displayName: String(r.display_name ?? ""),
    avatarUrl: (r.avatar_url as string | null) ?? null,
    bio: (r.bio as string | null) ?? null,
    countryCode: String(r.country_code ?? "US"),
    birthYear: (r.birth_year as number | null) ?? null,
    guardianConsentAt: (r.guardian_consent_at as string | null) ?? null,
    termsAcceptedAt: (r.terms_accepted_at as string | null) ?? null,
    onboardingCompleted: Boolean(r.onboarding_completed),
    preferredCategories: ((r.preferred_categories as string[]) ?? []) as ContentCategory[],
    isSuspended: Boolean(r.is_suspended),
    isDemo: Boolean(r.is_demo),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapUserRole(r: DbRow): UserRoleRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    role: r.role as AppRole,
    grantedBy: (r.granted_by as string | null) ?? null,
    createdAt: String(r.created_at),
  };
}

export function mapOrganization(r: DbRow): Organization {
  return {
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    organizationType: r.organization_type as OrgType,
    websiteUrl: (r.website_url as string | null) ?? null,
    contactEmail: String(r.contact_email),
    contactPhone: (r.contact_phone as string | null) ?? null,
    countryCode: String(r.country_code ?? "US"),
    verificationStatus: r.verification_status as VerificationStatus,
    verificationNotes: (r.verification_notes as string | null) ?? null,
    isDemo: Boolean(r.is_demo),
    createdBy: String(r.created_by),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapSocialAccount(r: DbRow): SocialAccount {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    platform: r.platform as SocialPlatform,
    handle: String(r.handle),
    channelId: (r.channel_id as string | null) ?? null,
    profileUrl: String(r.profile_url),
    verificationCode: (r.verification_code as string | null) ?? null,
    isVerified: Boolean(r.is_verified),
    verifiedAt: (r.verified_at as string | null) ?? null,
    followerCount: Number(r.follower_count ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapCampaign(r: DbRow): Campaign {
  return {
    id: String(r.id),
    organizationId: String(r.organization_id),
    slug: String(r.slug),
    title: String(r.title),
    artistOrBrandName: String(r.artist_or_brand_name),
    songTitle: (r.song_title as string | null) ?? null,
    campaignType: r.campaign_type as Campaign["campaignType"],
    status: r.status as Campaign["status"],
    description: String(r.description),
    creativeBrief: String(r.creative_brief),
    coverArtworkUrl: String(r.cover_artwork_url),
    destinationUrl: (r.destination_url as string | null) ?? null,
    categories: ((r.categories as string[]) ?? []) as ContentCategory[],
    supportedPlatforms: ((r.supported_platforms as string[]) ?? ["youtube"]) as SocialPlatform[],
    rewardRatePer1kCents: Number(r.reward_rate_per_1k_cents),
    maxRewardPerSubmissionCents: Number(r.max_reward_per_submission_cents),
    minEligibleViews: Number(r.min_eligible_views),
    startsAt: String(r.starts_at),
    deadlineAt: String(r.deadline_at),
    isFeatured: Boolean(r.is_featured),
    isDemo: Boolean(r.is_demo),
    moderationNotes: (r.moderation_notes as string | null) ?? null,
    approvedBy: (r.approved_by as string | null) ?? null,
    approvedAt: (r.approved_at as string | null) ?? null,
    createdBy: String(r.created_by),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapCampaignAsset(r: DbRow): CampaignAsset {
  return {
    id: String(r.id),
    campaignId: String(r.campaign_id),
    assetType: r.asset_type as CampaignAsset["assetType"],
    title: String(r.title),
    fileUrl: String(r.file_url),
    mimeType: String(r.mime_type),
    durationSeconds: (r.duration_seconds as number | null) ?? null,
    fileSizeBytes: (r.file_size_bytes as number | null) ?? null,
    isDownloadable: Boolean(r.is_downloadable),
    createdAt: String(r.created_at),
  };
}

export function mapCampaignRequirements(r: DbRow): CampaignRequirements {
  return {
    id: String(r.id),
    campaignId: String(r.campaign_id),
    requiredCaption: String(r.required_caption ?? ""),
    requiredHashtags: (r.required_hashtags as string[]) ?? [],
    disclosureText: String(r.disclosure_text ?? "#ad #sponsored"),
    minVideoDurationSeconds: Number(r.min_video_duration_seconds ?? 15),
    contentGuidelines: (r.content_guidelines as string[]) ?? [],
    prohibitedContent: (r.prohibited_content as string[]) ?? [],
    exampleSubmissionUrls: (r.example_submission_urls as string[]) ?? [],
    ipPermissionConfirmed: Boolean(r.ip_permission_confirmed),
  };
}

export function mapCampaignBudget(r: DbRow): CampaignBudget {
  return {
    id: String(r.id),
    campaignId: String(r.campaign_id),
    totalFundingCents: Number(r.total_funding_cents),
    platformFeeBps: Number(r.platform_fee_bps),
    platformFeeCents: Number(r.platform_fee_cents),
    rewardPoolCents: Number(r.reward_pool_cents),
    reservedCents: Number(r.reserved_cents),
    paidCents: Number(r.paid_cents),
    refundedCents: Number(r.refunded_cents),
    currency: "USD",
    updatedAt: String(r.updated_at),
  };
}

export function mapCampaignParticipant(r: DbRow): CampaignParticipant {
  return {
    id: String(r.id),
    campaignId: String(r.campaign_id),
    creatorId: String(r.creator_id),
    joinedAt: String(r.joined_at),
    acceptedTermsAt: String(r.accepted_terms_at),
    status: r.status as CampaignParticipant["status"],
  };
}

export function mapSubmission(r: DbRow): Submission {
  return {
    id: String(r.id),
    campaignId: String(r.campaign_id),
    creatorId: String(r.creator_id),
    socialAccountId: (r.social_account_id as string | null) ?? null,
    platform: r.platform as SocialPlatform,
    videoUrl: String(r.video_url),
    platformVideoId: String(r.platform_video_id),
    videoTitle: (r.video_title as string | null) ?? null,
    captionSnapshot: (r.caption_snapshot as string | null) ?? null,
    disclosureVerified: Boolean(r.disclosure_verified),
    ownershipVerified: Boolean(r.ownership_verified),
    status: r.status as SubmissionStatus,
    baselineViews: Number(r.baseline_views ?? 0),
    latestViews: Number(r.latest_views ?? 0),
    eligibleViews: Number(r.eligible_views ?? 0),
    estimatedRewardCents: Number(r.estimated_reward_cents ?? 0),
    approvedRewardCents: Number(r.approved_reward_cents ?? 0),
    suspiciousFlag: Boolean(r.suspicious_flag),
    suspiciousReason: (r.suspicious_reason as string | null) ?? null,
    rejectionReason: (r.rejection_reason as string | null) ?? null,
    moderatorFeedback: (r.moderator_feedback as string | null) ?? null,
    resubmissionOf: (r.resubmission_of as string | null) ?? null,
    isDemo: Boolean(r.is_demo),
    submittedAt: String(r.submitted_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapPerformanceSnapshot(r: DbRow): PerformanceSnapshot {
  return {
    id: String(r.id),
    submissionId: String(r.submission_id),
    campaignId: String(r.campaign_id),
    platform: r.platform as SocialPlatform,
    rawViews: Number(r.raw_views),
    eligibleViewsDelta: Number(r.eligible_views_delta),
    likeCount: Number(r.like_count ?? 0),
    commentCount: Number(r.comment_count ?? 0),
    source: String(r.source),
    anomalyDetected: Boolean(r.anomaly_detected),
    anomalyNote: (r.anomaly_note as string | null) ?? null,
    capturedAt: String(r.captured_at),
  };
}

export function mapLedgerEntry(r: DbRow): LedgerEntry {
  return {
    id: String(r.id),
    userId: (r.user_id as string | null) ?? null,
    organizationId: (r.organization_id as string | null) ?? null,
    campaignId: (r.campaign_id as string | null) ?? null,
    submissionId: (r.submission_id as string | null) ?? null,
    entryType: r.entry_type as LedgerEntry["entryType"],
    amountCents: Number(r.amount_cents),
    currency: "USD",
    description: String(r.description),
    idempotencyKey: String(r.idempotency_key),
    isDemo: Boolean(r.is_demo),
    createdAt: String(r.created_at),
  };
}

export function mapPaymentTransaction(r: DbRow): PaymentTransaction {
  return {
    id: String(r.id),
    organizationId: String(r.organization_id),
    campaignId: String(r.campaign_id),
    amountCents: Number(r.amount_cents),
    platformFeeCents: Number(r.platform_fee_cents),
    currency: "USD",
    provider: String(r.provider),
    providerReference: (r.provider_reference as string | null) ?? null,
    status: r.status as PaymentTransaction["status"],
    idempotencyKey: String(r.idempotency_key),
    isDemo: Boolean(r.is_demo),
    createdAt: String(r.created_at),
  };
}

export function mapPayoutRequest(r: DbRow): PayoutRequest {
  return {
    id: String(r.id),
    creatorId: String(r.creator_id),
    amountCents: Number(r.amount_cents),
    currency: "USD",
    payoutMethod: String(r.payout_method),
    destinationSummary: String(r.destination_summary),
    status: r.status as PayoutRequest["status"],
    idempotencyKey: String(r.idempotency_key),
    reviewedBy: (r.reviewed_by as string | null) ?? null,
    reviewedAt: (r.reviewed_at as string | null) ?? null,
    rejectionReason: (r.rejection_reason as string | null) ?? null,
    isDemo: Boolean(r.is_demo),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapRefund(r: DbRow): RefundRecord {
  return {
    id: String(r.id),
    organizationId: String(r.organization_id),
    campaignId: String(r.campaign_id),
    amountCents: Number(r.amount_cents),
    reason: String(r.reason),
    status: r.status as RefundRecord["status"],
    idempotencyKey: String(r.idempotency_key),
    processedBy: (r.processed_by as string | null) ?? null,
    processedAt: (r.processed_at as string | null) ?? null,
    createdAt: String(r.created_at),
  };
}

export function mapNotification(r: DbRow): NotificationItem {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title),
    body: String(r.body),
    category: String(r.category),
    actionUrl: (r.action_url as string | null) ?? null,
    isRead: Boolean(r.is_read),
    createdAt: String(r.created_at),
  };
}

export function mapSupportTicket(r: DbRow): SupportTicket {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    category: r.category as SupportTicket["category"],
    subject: String(r.subject),
    description: String(r.description),
    relatedCampaignId: (r.related_campaign_id as string | null) ?? null,
    relatedSubmissionId: (r.related_submission_id as string | null) ?? null,
    status: r.status as SupportTicket["status"],
    assignedTo: (r.assigned_to as string | null) ?? null,
    resolutionNote: (r.resolution_note as string | null) ?? null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapAuditLog(r: DbRow): AuditLog {
  return {
    id: String(r.id),
    actorId: (r.actor_id as string | null) ?? null,
    actorRole: (r.actor_role as AppRole | null) ?? null,
    action: String(r.action),
    entityType: String(r.entity_type),
    entityId: String(r.entity_id),
    metadata: (r.metadata as Record<string, unknown>) ?? {},
    createdAt: String(r.created_at),
  };
}

export function mapReportLink(r: DbRow): CampaignReportLink {
  return {
    id: String(r.id),
    campaignId: String(r.campaign_id),
    token: String(r.token),
    createdBy: String(r.created_by),
    isRevoked: Boolean(r.is_revoked),
    expiresAt: (r.expires_at as string | null) ?? null,
    createdAt: String(r.created_at),
  };
}

export function mapPlatformSettings(r: DbRow): PlatformSettings {
  return {
    platformFeeBps: Number(r.platform_fee_bps ?? 2000),
    minPayoutCents: Number(r.min_payout_cents ?? 2500),
    livePaymentsEnabled: Boolean(r.live_payments_enabled),
    updatedBy: (r.updated_by as string | null) ?? null,
    updatedAt: String(r.updated_at),
  };
}
