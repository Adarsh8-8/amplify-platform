-- ==============================================================================
-- AMPLIFY Marketplace — Initial Relational Database Schema
-- Compatible with PostgreSQL 15+ / Supabase
-- All monetary amounts are stored as integer minor currency units (USD cents).
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------------------------
CREATE TYPE app_role AS ENUM ('creator', 'advertiser', 'admin');
CREATE TYPE org_type AS ENUM ('independent_artist', 'record_label', 'marketing_agency', 'brand');
CREATE TYPE org_member_role AS ENUM ('owner', 'manager', 'analyst');
CREATE TYPE verification_status AS ENUM ('unverified', 'pending', 'verified', 'rejected');
CREATE TYPE social_platform AS ENUM ('youtube', 'instagram', 'tiktok');
CREATE TYPE campaign_type AS ENUM ('music_promotion', 'content_clipping', 'logo_promotion', 'ugc_campaign');
CREATE TYPE campaign_status AS ENUM ('draft', 'pending_review', 'active', 'paused', 'completed', 'rejected', 'archived');
CREATE TYPE submission_status AS ENUM (
  'submitted',
  'under_review',
  'approved',
  'tracking_performance',
  'reward_pending',
  'reward_approved',
  'paid',
  'rejected'
);
CREATE TYPE ledger_entry_type AS ENUM (
  'campaign_funding',
  'platform_fee',
  'reward_accrual',
  'reward_reversal',
  'payout_debit',
  'payout_reversal',
  'refund_credit'
);
CREATE TYPE payment_status AS ENUM ('pending', 'succeeded', 'failed', 'refunded', 'test_mode');
CREATE TYPE payout_status AS ENUM ('requested', 'under_review', 'approved', 'processing', 'paid', 'rejected', 'cancelled');
CREATE TYPE refund_status AS ENUM ('requested', 'approved', 'processed', 'rejected');
CREATE TYPE ticket_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');

-- ------------------------------------------------------------------------------
-- 1. Profiles (1:1 with auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT,
  country_code CHAR(2) DEFAULT 'US',
  birth_year INTEGER CHECK (birth_year IS NULL OR (birth_year >= 1900 AND birth_year <= 2025)),
  guardian_consent_at TIMESTAMPTZ,
  terms_accepted_at TIMESTAMPTZ,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_categories TEXT[] NOT NULL DEFAULT '{}',
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_email ON public.profiles(email);
CREATE INDEX idx_profiles_demo ON public.profiles(is_demo);

-- ------------------------------------------------------------------------------
-- 2. User Roles (Server-managed; admins never assigned via public registration)
-- ------------------------------------------------------------------------------
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, role)
);

CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);

-- ------------------------------------------------------------------------------
-- 3. Organizations (Artists, Labels, Marketing Agencies)
-- ------------------------------------------------------------------------------
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  organization_type org_type NOT NULL DEFAULT 'independent_artist',
  website_url TEXT,
  contact_email TEXT NOT NULL,
  contact_phone TEXT,
  country_code CHAR(2) DEFAULT 'US',
  verification_status verification_status NOT NULL DEFAULT 'unverified',
  verification_notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_organizations_verification ON public.organizations(verification_status);

-- ------------------------------------------------------------------------------
-- 4. Organization Memberships
-- ------------------------------------------------------------------------------
CREATE TABLE public.organization_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role org_member_role NOT NULL DEFAULT 'owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(organization_id, user_id)
);

CREATE INDEX idx_org_memberships_user ON public.organization_memberships(user_id);
CREATE INDEX idx_org_memberships_org ON public.organization_memberships(organization_id);

-- ------------------------------------------------------------------------------
-- 5. Social Accounts (Connected Creator Channels)
-- ------------------------------------------------------------------------------
CREATE TABLE public.social_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform social_platform NOT NULL,
  handle TEXT NOT NULL,
  channel_id TEXT,
  profile_url TEXT NOT NULL,
  verification_code TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  follower_count INTEGER NOT NULL DEFAULT 0 CHECK (follower_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(platform, profile_url)
);

CREATE INDEX idx_social_accounts_user ON public.social_accounts(user_id);

-- ------------------------------------------------------------------------------
-- 6. Campaigns
-- ------------------------------------------------------------------------------
CREATE TABLE public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  artist_or_brand_name TEXT NOT NULL,
  song_title TEXT,
  campaign_type campaign_type NOT NULL DEFAULT 'music_promotion',
  status campaign_status NOT NULL DEFAULT 'draft',
  description TEXT NOT NULL,
  creative_brief TEXT NOT NULL,
  cover_artwork_url TEXT NOT NULL,
  destination_url TEXT,
  categories TEXT[] NOT NULL DEFAULT '{}',
  supported_platforms social_platform[] NOT NULL DEFAULT ARRAY['youtube']::social_platform[],
  reward_rate_per_1k_cents INTEGER NOT NULL CHECK (reward_rate_per_1k_cents > 0),
  max_reward_per_submission_cents INTEGER NOT NULL CHECK (max_reward_per_submission_cents > 0),
  min_eligible_views INTEGER NOT NULL DEFAULT 1000 CHECK (min_eligible_views >= 0),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deadline_at TIMESTAMPTZ NOT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_notes TEXT,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (deadline_at > starts_at)
);

CREATE INDEX idx_campaigns_status ON public.campaigns(status);
CREATE INDEX idx_campaigns_org ON public.campaigns(organization_id);
CREATE INDEX idx_campaigns_type ON public.campaigns(campaign_type);
CREATE INDEX idx_campaigns_featured ON public.campaigns(is_featured) WHERE is_featured = TRUE;

-- ------------------------------------------------------------------------------
-- 7. Campaign Assets (Authorized audio tracks, stems, video kits, brand logos)
-- ------------------------------------------------------------------------------
CREATE TABLE public.campaign_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('audio_preview', 'audio_master', 'video_kit', 'brand_logo', 'cover_art')),
  title TEXT NOT NULL,
  file_url TEXT NOT NULL,
  storage_path TEXT,
  mime_type TEXT NOT NULL,
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  is_downloadable BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_campaign_assets_campaign ON public.campaign_assets(campaign_id);

-- ------------------------------------------------------------------------------
-- 8. Campaign Requirements
-- ------------------------------------------------------------------------------
CREATE TABLE public.campaign_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL UNIQUE REFERENCES public.campaigns(id) ON DELETE CASCADE,
  required_caption TEXT NOT NULL DEFAULT '',
  required_hashtags TEXT[] NOT NULL DEFAULT '{}',
  disclosure_text TEXT NOT NULL DEFAULT '#ad #sponsored',
  min_video_duration_seconds INTEGER NOT NULL DEFAULT 15 CHECK (min_video_duration_seconds >= 5),
  content_guidelines TEXT[] NOT NULL DEFAULT '{}',
  prohibited_content TEXT[] NOT NULL DEFAULT '{}',
  example_submission_urls TEXT[] NOT NULL DEFAULT '{}',
  ip_permission_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 9. Campaign Budgets (1:1 Financial Envelope in Integer Minor Units)
-- ------------------------------------------------------------------------------
CREATE TABLE public.campaign_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL UNIQUE REFERENCES public.campaigns(id) ON DELETE CASCADE,
  total_funding_cents BIGINT NOT NULL CHECK (total_funding_cents >= 0),
  platform_fee_bps INTEGER NOT NULL DEFAULT 2000 CHECK (platform_fee_bps >= 0 AND platform_fee_bps <= 5000),
  platform_fee_cents BIGINT NOT NULL CHECK (platform_fee_cents >= 0),
  reward_pool_cents BIGINT NOT NULL CHECK (reward_pool_cents >= 0),
  reserved_cents BIGINT NOT NULL DEFAULT 0 CHECK (reserved_cents >= 0),
  paid_cents BIGINT NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
  refunded_cents BIGINT NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (reserved_cents + paid_cents + refunded_cents <= reward_pool_cents)
);

-- ------------------------------------------------------------------------------
-- 10. Campaign Participants
-- ------------------------------------------------------------------------------
CREATE TABLE public.campaign_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_terms_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'withdrawn', 'removed')),
  UNIQUE(campaign_id, creator_id)
);

CREATE INDEX idx_campaign_participants_creator ON public.campaign_participants(creator_id);

-- ------------------------------------------------------------------------------
-- 11. Submissions
-- ------------------------------------------------------------------------------
CREATE TABLE public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  social_account_id UUID REFERENCES public.social_accounts(id) ON DELETE SET NULL,
  platform social_platform NOT NULL,
  video_url TEXT NOT NULL,
  platform_video_id TEXT NOT NULL,
  video_title TEXT,
  caption_snapshot TEXT,
  disclosure_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ownership_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status submission_status NOT NULL DEFAULT 'submitted',
  baseline_views BIGINT NOT NULL DEFAULT 0 CHECK (baseline_views >= 0),
  latest_views BIGINT NOT NULL DEFAULT 0 CHECK (latest_views >= 0),
  eligible_views BIGINT NOT NULL DEFAULT 0 CHECK (eligible_views >= 0),
  estimated_reward_cents BIGINT NOT NULL DEFAULT 0 CHECK (estimated_reward_cents >= 0),
  approved_reward_cents BIGINT NOT NULL DEFAULT 0 CHECK (approved_reward_cents >= 0),
  suspicious_flag BOOLEAN NOT NULL DEFAULT FALSE,
  suspicious_reason TEXT,
  rejection_reason TEXT,
  moderator_feedback TEXT,
  resubmission_of UUID REFERENCES public.submissions(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Duplicate video protection across same platform+video_id within a campaign (and globally unless resubmitted)
  UNIQUE(campaign_id, platform, platform_video_id)
);

CREATE INDEX idx_submissions_campaign ON public.submissions(campaign_id);
CREATE INDEX idx_submissions_creator ON public.submissions(creator_id);
CREATE INDEX idx_submissions_status ON public.submissions(status);
CREATE INDEX idx_submissions_video_lookup ON public.submissions(platform, platform_video_id);

-- ------------------------------------------------------------------------------
-- 12. Submission Reviews (Immutable Review Trail)
-- ------------------------------------------------------------------------------
CREATE TABLE public.submission_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  previous_status submission_status NOT NULL,
  new_status submission_status NOT NULL,
  feedback TEXT,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_submission_reviews_sub ON public.submission_reviews(submission_id);

-- ------------------------------------------------------------------------------
-- 13. Performance Snapshots (Historical View Tracking)
-- ------------------------------------------------------------------------------
CREATE TABLE public.performance_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  platform social_platform NOT NULL,
  raw_views BIGINT NOT NULL CHECK (raw_views >= 0),
  eligible_views_delta BIGINT NOT NULL DEFAULT 0 CHECK (eligible_views_delta >= 0),
  like_count BIGINT NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  comment_count BIGINT NOT NULL DEFAULT 0 CHECK (comment_count >= 0),
  source TEXT NOT NULL DEFAULT 'youtube_data_api_v3',
  anomaly_detected BOOLEAN NOT NULL DEFAULT FALSE,
  anomaly_note TEXT,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_perf_snapshots_sub ON public.performance_snapshots(submission_id, captured_at DESC);
CREATE INDEX idx_perf_snapshots_campaign ON public.performance_snapshots(campaign_id, captured_at DESC);

-- ------------------------------------------------------------------------------
-- 14. Reward Calculations
-- ------------------------------------------------------------------------------
CREATE TABLE public.reward_calculations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  eligible_views BIGINT NOT NULL CHECK (eligible_views >= 0),
  rate_per_1k_cents INTEGER NOT NULL CHECK (rate_per_1k_cents > 0),
  gross_calculated_cents BIGINT NOT NULL CHECK (gross_calculated_cents >= 0),
  capped_reward_cents BIGINT NOT NULL CHECK (capped_reward_cents >= 0),
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'reversed')),
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ
);

CREATE INDEX idx_reward_calc_creator ON public.reward_calculations(creator_id);

-- ------------------------------------------------------------------------------
-- 15. Ledger Entries (Double-entry style immutable financial ledger)
-- ------------------------------------------------------------------------------
CREATE TABLE public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE RESTRICT,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE RESTRICT,
  submission_id UUID REFERENCES public.submissions(id) ON DELETE RESTRICT,
  entry_type ledger_entry_type NOT NULL,
  amount_cents BIGINT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  description TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ledger_user ON public.ledger_entries(user_id, created_at DESC);
CREATE INDEX idx_ledger_org ON public.ledger_entries(organization_id, created_at DESC);
CREATE INDEX idx_ledger_campaign ON public.ledger_entries(campaign_id);

-- ------------------------------------------------------------------------------
-- 16. Payment Transactions (Advertiser Funding Events)
-- ------------------------------------------------------------------------------
CREATE TABLE public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE RESTRICT,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  platform_fee_cents BIGINT NOT NULL CHECK (platform_fee_cents >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  provider TEXT NOT NULL DEFAULT 'test_mode',
  provider_reference TEXT,
  status payment_status NOT NULL DEFAULT 'test_mode',
  idempotency_key TEXT NOT NULL UNIQUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 17. Payout Requests (Creator Withdrawals)
-- ------------------------------------------------------------------------------
CREATE TABLE public.payout_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  payout_method TEXT NOT NULL DEFAULT 'test_bank_transfer',
  destination_summary TEXT NOT NULL,
  status payout_status NOT NULL DEFAULT 'requested',
  idempotency_key TEXT NOT NULL UNIQUE,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payout_requests_creator ON public.payout_requests(creator_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 18. Refunds
-- ------------------------------------------------------------------------------
CREATE TABLE public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE RESTRICT,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  reason TEXT NOT NULL,
  status refund_status NOT NULL DEFAULT 'requested',
  idempotency_key TEXT NOT NULL UNIQUE,
  processed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 19. Notifications
-- ------------------------------------------------------------------------------
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system',
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON public.notifications(user_id, is_read, created_at DESC);

-- ------------------------------------------------------------------------------
-- 20. Support Tickets & Disputes
-- ------------------------------------------------------------------------------
CREATE TABLE public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('general', 'payout', 'submission_dispute', 'campaign_moderation', 'account_privacy')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  related_campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  related_submission_id UUID REFERENCES public.submissions(id) ON DELETE SET NULL,
  status ticket_status NOT NULL DEFAULT 'open',
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolution_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 21. Immutable Audit Logs
-- ------------------------------------------------------------------------------
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role app_role,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- ------------------------------------------------------------------------------
-- 22. Shareable Campaign Report Links (Revocable)
-- ------------------------------------------------------------------------------
CREATE TABLE public.campaign_report_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 23. Platform Settings (Commission rate, test mode flags)
-- ------------------------------------------------------------------------------
CREATE TABLE public.platform_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  platform_fee_bps INTEGER NOT NULL DEFAULT 2000 CHECK (platform_fee_bps >= 0 AND platform_fee_bps <= 5000),
  min_payout_cents INTEGER NOT NULL DEFAULT 2500 CHECK (min_payout_cents >= 100),
  live_payments_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (id, platform_fee_bps, min_payout_cents, live_payments_enabled)
VALUES (1, 2000, 2500, FALSE)
ON CONFLICT (id) DO NOTHING;
