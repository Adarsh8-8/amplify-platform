-- ==============================================================================
-- AMPLIFY Marketplace — Phase 3 Migration:
-- 1. Partial unique index on submissions (allows resubmission after rejection)
-- 2. Additional RLS write policies & column-level guards for RLS-safe operations
-- 3. Auth user bootstrap trigger (profiles + default role safety)
-- 4. Atomic PostgreSQL RPCs with strict auth.uid() caller verification & grants
-- 5. YouTube Data API quota tracking table & atomic quota consumer
-- 6. Supabase Storage buckets & strict storage RLS policies
-- ==============================================================================

-- Safe UUID parser for storage RLS object path validation
CREATE OR REPLACE FUNCTION public.try_parse_uuid(input_text TEXT)
RETURNS UUID
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
BEGIN
  IF input_text IS NULL OR input_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN input_text::UUID;
END;
$$;

-- ------------------------------------------------------------------------------
-- 1. Submissions partial unique index (allows resubmission of rejected videos)
-- ------------------------------------------------------------------------------
ALTER TABLE public.submissions
  DROP CONSTRAINT IF EXISTS submissions_campaign_id_platform_platform_video_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_active_unique
  ON public.submissions(campaign_id, platform, platform_video_id)
  WHERE status <> 'rejected';

-- Add video availability / sync metadata columns on submissions
ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS video_available BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sync_error TEXT;

-- ------------------------------------------------------------------------------
-- 2. Tighten RLS policies so authenticated clients work cleanly without bypass
-- ------------------------------------------------------------------------------
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (
    auth.uid() = id
    AND is_suspended = FALSE
    AND is_demo = FALSE
  );

CREATE POLICY "Owners insert initial organization membership" ON public.organization_memberships
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND member_role = 'owner'
    AND EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = organization_id AND o.created_by = auth.uid()
    )
  );

CREATE POLICY "Org members manage campaign assets" ON public.campaign_assets
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id)
    ) OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id)
    ) OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Org members manage campaign requirements" ON public.campaign_requirements
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id)
    ) OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id)
    ) OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Reviewers insert submission reviews" ON public.submission_reviews
  FOR INSERT WITH CHECK (
    reviewer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.campaigns c ON c.id = s.campaign_id
      WHERE s.id = submission_id
        AND (public.is_org_member(auth.uid(), c.organization_id) OR public.has_role(auth.uid(), 'admin'))
    )
  );

-- Prevent non-admins from self-approving campaigns or altering moderation fields
CREATE OR REPLACE FUNCTION public.protect_campaign_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF NEW.status = 'active' AND OLD.status <> 'active' THEN
      RAISE EXCEPTION 'Only platform administrators can approve campaigns into active status';
    END IF;
    NEW.approved_by := OLD.approved_by;
    NEW.approved_at := OLD.approved_at;
    NEW.is_featured := OLD.is_featured;
    NEW.is_demo := OLD.is_demo;
    NEW.organization_id := OLD.organization_id;
    NEW.created_by := OLD.created_by;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_campaign_columns ON public.campaigns;
CREATE TRIGGER trg_protect_campaign_columns
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.protect_campaign_columns();

-- Prevent reversing previously settled (paid) payouts
CREATE OR REPLACE FUNCTION public.prevent_settled_payout_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status = 'paid' AND NEW.status <> 'paid' THEN
    RAISE EXCEPTION 'Previously settled payouts cannot be reversed or modified';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_settled_payout_mutation ON public.payout_requests;
CREATE TRIGGER trg_prevent_settled_payout_mutation
  BEFORE UPDATE ON public.payout_requests
  FOR EACH ROW EXECUTE FUNCTION public.prevent_settled_payout_mutation();

-- ------------------------------------------------------------------------------
-- 3. Auth User Bootstrap Trigger (safe fallback for OAuth / Email Sign-Up)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_display TEXT;
BEGIN
  v_display := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    SPLIT_PART(COALESCE(NEW.email, 'user@example.com'), '@', 1)
  );

  INSERT INTO public.profiles (id, email, display_name, terms_accepted_at, onboarding_completed, is_demo)
  VALUES (NEW.id, COALESCE(NEW.email, ''), v_display, NOW(), FALSE, FALSE)
  ON CONFLICT (id) DO NOTHING;

  -- Default role is always 'creator' unless server-assigned to 'advertiser'. Never 'admin'.
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.id) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'creator')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ------------------------------------------------------------------------------
-- 4. Public Aggregate Stats RPC (preserves privacy of participant/submission rows)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_campaign_stats(p_campaign_ids UUID[])
RETURNS TABLE (
  campaign_id UUID,
  participant_count BIGINT,
  submission_count BIGINT,
  total_eligible_views BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    c.id AS campaign_id,
    COALESCE((SELECT COUNT(*) FROM public.campaign_participants cp WHERE cp.campaign_id = c.id AND cp.status = 'active'), 0) AS participant_count,
    COALESCE((SELECT COUNT(*) FROM public.submissions s WHERE s.campaign_id = c.id), 0) AS submission_count,
    COALESCE((SELECT SUM(s.eligible_views) FROM public.submissions s WHERE s.campaign_id = c.id), 0)::BIGINT AS total_eligible_views
  FROM public.campaigns c
  WHERE c.id = ANY(p_campaign_ids)
    AND (
      c.status IN ('active', 'completed')
      OR (auth.uid() IS NOT NULL AND (public.is_org_member(auth.uid(), c.organization_id) OR public.has_role(auth.uid(), 'admin')))
    );
$$;

REVOKE ALL ON FUNCTION public.get_public_campaign_stats(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_campaign_stats(UUID[]) TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 5. Atomic Campaign Creation RPC (Campaign + Budget + Requirements + Assets + Ledger)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_campaign_atomic(
  p_actor_id UUID,
  p_org_id UUID,
  p_campaign_type campaign_type,
  p_title TEXT,
  p_artist_or_brand TEXT,
  p_song_title TEXT,
  p_description TEXT,
  p_creative_brief TEXT,
  p_cover_artwork_url TEXT,
  p_audio_asset_url TEXT,
  p_audio_asset_title TEXT,
  p_destination_url TEXT,
  p_categories TEXT[],
  p_platforms social_platform[],
  p_required_caption TEXT,
  p_required_hashtags TEXT[],
  p_disclosure_text TEXT,
  p_content_guidelines TEXT[],
  p_prohibited_content TEXT[],
  p_min_duration INTEGER,
  p_deadline_days INTEGER,
  p_total_funding_cents BIGINT,
  p_rate_per_1k_cents INTEGER,
  p_max_reward_per_sub_cents INTEGER,
  p_min_eligible_views INTEGER,
  p_submit_for_moderation BOOLEAN
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_campaign_id UUID;
  v_slug TEXT;
  v_fee_bps INTEGER;
  v_fee_cents BIGINT;
  v_pool_cents BIGINT;
  v_status campaign_status;
  v_starts TIMESTAMPTZ := NOW();
  v_deadline TIMESTAMPTZ := NOW() + make_interval(days => GREATEST(1, p_deadline_days));
  v_caller_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_actor_id UUID;
BEGIN
  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller_id IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL) THEN
    IF v_caller_id IS NULL THEN
      RAISE EXCEPTION 'Authentication required';
    END IF;
    IF p_actor_id IS DISTINCT FROM v_caller_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Actor mismatch';
    END IF;
  END IF;

  v_actor_id := COALESCE(v_caller_id, p_actor_id);
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Actor ID is required';
  END IF;

  IF NOT (public.is_org_member(v_actor_id, p_org_id) OR public.has_role(v_actor_id, 'admin')) THEN
    RAISE EXCEPTION 'FORBIDDEN: User does not belong to target organization';
  END IF;

  IF p_total_funding_cents < 10000 THEN
    RAISE EXCEPTION 'Minimum campaign funding is 10000 cents ($100.00)';
  END IF;
  IF p_rate_per_1k_cents < 10 OR p_max_reward_per_sub_cents < 100 OR p_min_eligible_views < 0 THEN
    RAISE EXCEPTION 'Invalid campaign reward parameters';
  END IF;

  SELECT platform_fee_bps INTO v_fee_bps FROM public.platform_settings WHERE id = 1;
  v_fee_bps := COALESCE(v_fee_bps, 2000);
  v_fee_cents := ROUND((p_total_funding_cents::NUMERIC * v_fee_bps) / 10000)::BIGINT;
  v_pool_cents := p_total_funding_cents - v_fee_cents;

  v_status := CASE WHEN p_submit_for_moderation THEN 'pending_review'::campaign_status ELSE 'draft'::campaign_status END;
  v_slug := LOWER(REGEXP_REPLACE(p_title, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || SUBSTRING(gen_random_uuid()::TEXT FROM 1 FOR 8);

  INSERT INTO public.campaigns (
    organization_id, slug, title, artist_or_brand_name, song_title, campaign_type, status,
    description, creative_brief, cover_artwork_url, destination_url, categories, supported_platforms,
    reward_rate_per_1k_cents, max_reward_per_submission_cents, min_eligible_views,
    starts_at, deadline_at, is_featured, is_demo, moderation_notes, created_by
  ) VALUES (
    p_org_id, v_slug, p_title, p_artist_or_brand, NULLIF(p_song_title, ''), p_campaign_type, v_status,
    p_description, p_creative_brief, COALESCE(NULLIF(p_cover_artwork_url, ''), '/artwork/cover-01.svg'),
    NULLIF(p_destination_url, ''), p_categories, p_platforms,
    p_rate_per_1k_cents, p_max_reward_per_sub_cents, p_min_eligible_views,
    v_starts, v_deadline, FALSE, FALSE,
    CASE WHEN p_submit_for_moderation THEN 'Submitted for platform moderation review.' ELSE 'Saved as draft.' END,
    v_actor_id
  )
  RETURNING id INTO v_campaign_id;

  INSERT INTO public.campaign_budgets (
    campaign_id, total_funding_cents, platform_fee_bps, platform_fee_cents, reward_pool_cents
  ) VALUES (
    v_campaign_id, p_total_funding_cents, v_fee_bps, v_fee_cents, v_pool_cents
  );

  INSERT INTO public.campaign_requirements (
    campaign_id, required_caption, required_hashtags, disclosure_text,
    min_video_duration_seconds, content_guidelines, prohibited_content, ip_permission_confirmed
  ) VALUES (
    v_campaign_id, COALESCE(p_required_caption, ''), COALESCE(p_required_hashtags, ARRAY['#ad']),
    COALESCE(NULLIF(p_disclosure_text, ''), '#ad #sponsored'),
    GREATEST(5, p_min_duration), COALESCE(p_content_guidelines, '{}'), COALESCE(p_prohibited_content, '{}'), TRUE
  );

  IF COALESCE(p_audio_asset_url, '') <> '' THEN
    INSERT INTO public.campaign_assets (
      campaign_id, asset_type, title, file_url, mime_type, is_downloadable
    ) VALUES (
      v_campaign_id, 'audio_preview', COALESCE(NULLIF(p_audio_asset_title, ''), p_title || ' — Authorized Audio'),
      p_audio_asset_url,
      CASE WHEN p_audio_asset_url ILIKE '%.mp3%' THEN 'audio/mpeg' ELSE 'audio/wav' END,
      TRUE
    );
  END IF;

  INSERT INTO public.payment_transactions (
    organization_id, campaign_id, amount_cents, platform_fee_cents, provider, provider_reference, status, idempotency_key, is_demo
  ) VALUES (
    p_org_id, v_campaign_id, p_total_funding_cents, v_fee_cents, 'test_mode',
    'TEST-PAY-' || UPPER(SUBSTRING(v_campaign_id::TEXT FROM 1 FOR 8)),
    'test_mode', 'fund-' || v_campaign_id::TEXT, FALSE
  );

  INSERT INTO public.ledger_entries (
    organization_id, campaign_id, entry_type, amount_cents, description, idempotency_key, is_demo
  ) VALUES
    (p_org_id, v_campaign_id, 'campaign_funding', p_total_funding_cents, 'Test-mode campaign funding for ' || p_title, 'fund-' || v_campaign_id::TEXT || '-funding', FALSE),
    (p_org_id, v_campaign_id, 'platform_fee', -v_fee_cents, 'Platform fee (' || (v_fee_bps / 100)::TEXT || '%) for ' || p_title, 'fund-' || v_campaign_id::TEXT || '-fee', FALSE);

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    v_actor_id,
    CASE WHEN public.has_role(v_actor_id, 'admin') THEN 'admin'::app_role ELSE 'advertiser'::app_role END,
    'campaign.created', 'campaign', v_campaign_id::TEXT,
    jsonb_build_object('title', p_title, 'fundingCents', p_total_funding_cents)
  );

  RETURN v_campaign_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_campaign_atomic(
  UUID, UUID, campaign_type, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
  TEXT[], social_platform[], TEXT, TEXT[], TEXT, TEXT[], TEXT[], INTEGER, INTEGER,
  BIGINT, INTEGER, INTEGER, INTEGER, BOOLEAN
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(
  UUID, UUID, campaign_type, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
  TEXT[], social_platform[], TEXT, TEXT[], TEXT, TEXT[], TEXT[], INTEGER, INTEGER,
  BIGINT, INTEGER, INTEGER, INTEGER, BOOLEAN
) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 6. Atomic Submission Moderation & Reward Accrual/Reversal RPC
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.moderate_submission_atomic(
  p_submission_id UUID,
  p_reviewer_id UUID,
  p_new_status submission_status,
  p_feedback TEXT DEFAULT NULL,
  p_rejection_reason TEXT DEFAULT NULL,
  p_flag_suspicious BOOLEAN DEFAULT NULL,
  p_suspicious_reason TEXT DEFAULT NULL,
  p_eligible_views_override BIGINT DEFAULT NULL
)
RETURNS public.submissions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sub public.submissions;
  v_campaign public.campaigns;
  v_budget public.campaign_budgets;
  v_prev_status submission_status;
  v_effective_views BIGINT;
  v_gross_cents BIGINT;
  v_capped_cents BIGINT;
  v_remaining_pool BIGINT;
  v_payable_cents BIGINT;
  v_delta_cents BIGINT;
  v_reversal_cents BIGINT;
  v_idem_key TEXT;
  v_is_admin BOOLEAN;
  v_caller_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_reviewer_id UUID;
BEGIN
  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller_id IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL) THEN
    IF v_caller_id IS NULL THEN
      RAISE EXCEPTION 'Authentication required';
    END IF;
    IF p_reviewer_id IS DISTINCT FROM v_caller_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Reviewer mismatch';
    END IF;
  END IF;

  v_reviewer_id := COALESCE(v_caller_id, p_reviewer_id);
  IF v_reviewer_id IS NULL THEN
    RAISE EXCEPTION 'Reviewer ID is required';
  END IF;

  IF p_eligible_views_override IS NOT NULL AND p_eligible_views_override < 0 THEN
    RAISE EXCEPTION 'Eligible views override cannot be negative';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;

  SELECT * INTO v_campaign FROM public.campaigns WHERE id = v_sub.campaign_id;
  v_is_admin := public.has_role(v_reviewer_id, 'admin');

  IF NOT v_is_admin AND NOT public.is_org_member(v_reviewer_id, v_campaign.organization_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  v_prev_status := v_sub.status;
  v_effective_views := COALESCE(p_eligible_views_override, v_sub.eligible_views);

  SELECT * INTO v_budget FROM public.campaign_budgets WHERE campaign_id = v_campaign.id FOR UPDATE;
  v_remaining_pool := v_budget.reward_pool_cents - (v_budget.reserved_cents + v_budget.paid_cents + v_budget.refunded_cents);

  IF p_new_status = 'rejected' THEN
    IF v_sub.approved_reward_cents > 0 THEN
      IF v_sub.status = 'paid' THEN
        RAISE EXCEPTION 'Settled paid submissions cannot be reversed via moderation';
      END IF;
      v_reversal_cents := v_sub.approved_reward_cents;
      UPDATE public.campaign_budgets
        SET reserved_cents = GREATEST(0, reserved_cents - v_reversal_cents)
        WHERE id = v_budget.id;

      UPDATE public.reward_calculations
        SET status = 'reversed'
        WHERE submission_id = v_sub.id AND status = 'approved';

      INSERT INTO public.ledger_entries (
        user_id, campaign_id, submission_id, entry_type, amount_cents, description, idempotency_key, is_demo
      ) VALUES (
        v_sub.creator_id, v_campaign.id, v_sub.id, 'reward_reversal', -v_reversal_cents,
        'Reversed reward on rejected submission for ' || v_campaign.title,
        'rev-rej-' || v_sub.id::TEXT || '-' || EXTRACT(EPOCH FROM NOW())::BIGINT::TEXT,
        v_sub.is_demo
      );
    END IF;

    UPDATE public.submissions
      SET status = 'rejected',
          eligible_views = v_effective_views,
          latest_views = GREATEST(latest_views, v_effective_views),
          estimated_reward_cents = 0,
          approved_reward_cents = 0,
          rejection_reason = COALESCE(NULLIF(p_rejection_reason, ''), 'Did not meet campaign guidelines.'),
          moderator_feedback = COALESCE(p_feedback, moderator_feedback),
          suspicious_flag = COALESCE(p_flag_suspicious, suspicious_flag),
          suspicious_reason = COALESCE(p_suspicious_reason, suspicious_reason)
      WHERE id = v_sub.id
      RETURNING * INTO v_sub;

  ELSIF p_new_status = 'reward_approved' THEN
    IF v_effective_views >= v_campaign.min_eligible_views THEN
      v_gross_cents := (v_effective_views * v_campaign.reward_rate_per_1k_cents) / 1000;
      v_capped_cents := LEAST(v_gross_cents, v_campaign.max_reward_per_submission_cents);
      v_payable_cents := LEAST(v_capped_cents, v_remaining_pool + v_sub.approved_reward_cents);
    ELSE
      v_gross_cents := 0;
      v_payable_cents := 0;
    END IF;

    v_delta_cents := GREATEST(0, v_payable_cents - v_sub.approved_reward_cents);
    v_delta_cents := LEAST(v_delta_cents, v_remaining_pool);

    IF v_delta_cents > 0 THEN
      UPDATE public.campaign_budgets
        SET reserved_cents = reserved_cents + v_delta_cents
        WHERE id = v_budget.id;

      v_idem_key := 'rew-' || v_sub.id::TEXT || '-' || v_effective_views::TEXT || '-' || (v_sub.approved_reward_cents + v_delta_cents)::TEXT;

      INSERT INTO public.reward_calculations (
        submission_id, campaign_id, creator_id, eligible_views,
        rate_per_1k_cents, gross_calculated_cents, capped_reward_cents, idempotency_key, status, approved_at
      ) VALUES (
        v_sub.id, v_campaign.id, v_sub.creator_id, v_effective_views,
        v_campaign.reward_rate_per_1k_cents, v_gross_cents, v_sub.approved_reward_cents + v_delta_cents,
        v_idem_key, 'approved', NOW()
      ) ON CONFLICT (idempotency_key) DO NOTHING;

      INSERT INTO public.ledger_entries (
        user_id, campaign_id, submission_id, entry_type, amount_cents, description, idempotency_key, is_demo
      ) VALUES (
        v_sub.creator_id, v_campaign.id, v_sub.id, 'reward_accrual', v_delta_cents,
        'Approved reward on ' || v_campaign.title || ' (' || v_effective_views || ' eligible views)',
        v_idem_key, v_sub.is_demo
      ) ON CONFLICT (idempotency_key) DO NOTHING;
    END IF;

    UPDATE public.submissions
      SET status = 'reward_approved',
          eligible_views = v_effective_views,
          latest_views = GREATEST(latest_views, v_effective_views),
          approved_reward_cents = approved_reward_cents + v_delta_cents,
          estimated_reward_cents = approved_reward_cents + v_delta_cents,
          moderator_feedback = COALESCE(p_feedback, moderator_feedback),
          suspicious_flag = COALESCE(p_flag_suspicious, suspicious_flag),
          suspicious_reason = COALESCE(p_suspicious_reason, suspicious_reason)
      WHERE id = v_sub.id
      RETURNING * INTO v_sub;

  ELSE
    IF v_effective_views >= v_campaign.min_eligible_views THEN
      v_gross_cents := (v_effective_views * v_campaign.reward_rate_per_1k_cents) / 1000;
      v_capped_cents := LEAST(v_gross_cents, v_campaign.max_reward_per_submission_cents);
      v_payable_cents := LEAST(v_capped_cents, v_remaining_pool + v_sub.approved_reward_cents);
    ELSE
      v_payable_cents := 0;
    END IF;

    UPDATE public.submissions
      SET status = p_new_status,
          eligible_views = v_effective_views,
          latest_views = GREATEST(latest_views, v_effective_views),
          estimated_reward_cents = v_payable_cents,
          moderator_feedback = COALESCE(p_feedback, moderator_feedback),
          suspicious_flag = COALESCE(p_flag_suspicious, suspicious_flag),
          suspicious_reason = COALESCE(p_suspicious_reason, suspicious_reason)
      WHERE id = v_sub.id
      RETURNING * INTO v_sub;
  END IF;

  INSERT INTO public.submission_reviews (
    submission_id, reviewer_id, previous_status, new_status, feedback, rejection_reason
  ) VALUES (
    v_sub.id, v_reviewer_id, v_prev_status, p_new_status, p_feedback, p_rejection_reason
  );

  INSERT INTO public.notifications (
    user_id, title, body, category, action_url
  ) VALUES (
    v_sub.creator_id,
    'Submission updated: ' || REPLACE(p_new_status::TEXT, '_', ' '),
    COALESCE(p_rejection_reason, p_feedback, 'Status changed on ' || v_campaign.title || '.'),
    'submission',
    '/creator/submissions'
  );

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    v_reviewer_id,
    CASE WHEN v_is_admin THEN 'admin'::app_role ELSE 'advertiser'::app_role END,
    'submission.' || p_new_status::TEXT,
    'submission',
    v_sub.id::TEXT,
    jsonb_build_object('campaignId', v_campaign.id, 'previousStatus', v_prev_status, 'newStatus', p_new_status, 'suspiciousFlag', v_sub.suspicious_flag)
  );

  RETURN v_sub;
END;
$$;

REVOKE ALL ON FUNCTION public.moderate_submission_atomic(
  UUID, UUID, submission_status, TEXT, TEXT, BOOLEAN, TEXT, BIGINT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.moderate_submission_atomic(
  UUID, UUID, submission_status, TEXT, TEXT, BOOLEAN, TEXT, BIGINT
) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 7. Atomic Admin Actions (Campaign Approval, Refund, Payout Settlement)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.moderate_campaign_atomic(
  p_campaign_id UUID,
  p_admin_id UUID,
  p_decision campaign_status,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.campaigns
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_camp public.campaigns;
  v_caller_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_admin_id UUID;
BEGIN
  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller_id IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL) THEN
    IF v_caller_id IS NULL THEN
      RAISE EXCEPTION 'Authentication required';
    END IF;
    IF p_admin_id IS DISTINCT FROM v_caller_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Admin identity mismatch';
    END IF;
  END IF;

  v_admin_id := COALESCE(v_caller_id, p_admin_id);
  IF v_admin_id IS NULL OR NOT public.has_role(v_admin_id, 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Admin role required';
  END IF;

  UPDATE public.campaigns
    SET status = p_decision,
        moderation_notes = COALESCE(p_notes, moderation_notes),
        approved_by = CASE WHEN p_decision = 'active' THEN v_admin_id ELSE approved_by END,
        approved_at = CASE WHEN p_decision = 'active' THEN NOW() ELSE approved_at END
    WHERE id = p_campaign_id
    RETURNING * INTO v_camp;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found';
  END IF;

  INSERT INTO public.notifications (user_id, title, body, category, action_url)
  VALUES (
    v_camp.created_by,
    'Campaign ' || p_decision::TEXT || ': ' || v_camp.title,
    COALESCE(p_notes, 'An administrator updated your campaign status to ' || p_decision::TEXT || '.'),
    'campaign',
    '/advertiser/campaigns'
  );

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
  VALUES (v_admin_id, 'admin', 'campaign.' || p_decision::TEXT, 'campaign', v_camp.id::TEXT, jsonb_build_object('notes', p_notes));

  RETURN v_camp;
END;
$$;

REVOKE ALL ON FUNCTION public.moderate_campaign_atomic(UUID, UUID, campaign_status, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.moderate_campaign_atomic(UUID, UUID, campaign_status, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.process_refund_atomic(
  p_campaign_id UUID,
  p_admin_id UUID,
  p_amount_cents BIGINT,
  p_reason TEXT,
  p_idempotency_key TEXT
)
RETURNS public.refunds
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_camp public.campaigns;
  v_budget public.campaign_budgets;
  v_remaining BIGINT;
  v_refund public.refunds;
  v_caller_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_admin_id UUID;
BEGIN
  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller_id IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL) THEN
    IF v_caller_id IS NULL THEN
      RAISE EXCEPTION 'Authentication required';
    END IF;
    IF p_admin_id IS DISTINCT FROM v_caller_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Admin identity mismatch';
    END IF;
  END IF;

  v_admin_id := COALESCE(v_caller_id, p_admin_id);
  IF v_admin_id IS NULL OR NOT public.has_role(v_admin_id, 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Admin role required';
  END IF;

  IF EXISTS (SELECT 1 FROM public.refunds WHERE idempotency_key = p_idempotency_key) THEN
    SELECT * INTO v_refund FROM public.refunds WHERE idempotency_key = p_idempotency_key;
    RETURN v_refund;
  END IF;

  SELECT * INTO v_camp FROM public.campaigns WHERE id = p_campaign_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found';
  END IF;

  SELECT * INTO v_budget FROM public.campaign_budgets WHERE campaign_id = p_campaign_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign budget not found';
  END IF;

  v_remaining := v_budget.reward_pool_cents - (v_budget.reserved_cents + v_budget.paid_cents + v_budget.refunded_cents);
  IF p_amount_cents <= 0 OR p_amount_cents > v_remaining THEN
    RAISE EXCEPTION 'Refund amount exceeds remaining unallocated reward pool';
  END IF;

  UPDATE public.campaign_budgets
    SET refunded_cents = refunded_cents + p_amount_cents
    WHERE id = v_budget.id;

  INSERT INTO public.refunds (
    organization_id, campaign_id, amount_cents, reason, status, idempotency_key, processed_by, processed_at
  ) VALUES (
    v_camp.organization_id, v_camp.id, p_amount_cents, p_reason, 'processed', p_idempotency_key, v_admin_id, NOW()
  )
  RETURNING * INTO v_refund;

  INSERT INTO public.ledger_entries (
    organization_id, campaign_id, entry_type, amount_cents, description, idempotency_key, is_demo
  ) VALUES (
    v_camp.organization_id, v_camp.id, 'refund_credit', p_amount_cents,
    'Refund processed for ' || v_camp.title || ': ' || p_reason,
    p_idempotency_key || '-ledger', v_camp.is_demo
  );

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
  VALUES (v_admin_id, 'admin', 'refund.processed', 'refund', v_refund.id::TEXT, jsonb_build_object('campaignId', v_camp.id, 'amountCents', p_amount_cents));

  RETURN v_refund;
END;
$$;

REVOKE ALL ON FUNCTION public.process_refund_atomic(UUID, UUID, BIGINT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_refund_atomic(UUID, UUID, BIGINT, TEXT, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.process_payout_atomic(
  p_payout_id UUID,
  p_admin_id UUID,
  p_decision payout_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.payout_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_payout public.payout_requests;
  v_caller_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_admin_id UUID;
BEGIN
  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller_id IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL) THEN
    IF v_caller_id IS NULL THEN
      RAISE EXCEPTION 'Authentication required';
    END IF;
    IF p_admin_id IS DISTINCT FROM v_caller_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Admin identity mismatch';
    END IF;
  END IF;

  v_admin_id := COALESCE(v_caller_id, p_admin_id);
  IF v_admin_id IS NULL OR NOT public.has_role(v_admin_id, 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Admin role required';
  END IF;

  SELECT * INTO v_payout FROM public.payout_requests WHERE id = p_payout_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payout request not found';
  END IF;

  IF v_payout.status = 'paid' THEN
    RAISE EXCEPTION 'Previously settled payouts cannot be reversed or modified';
  END IF;

  UPDATE public.payout_requests
    SET status = p_decision,
        reviewed_by = v_admin_id,
        reviewed_at = NOW(),
        rejection_reason = p_reason
    WHERE id = v_payout.id
    RETURNING * INTO v_payout;

  IF p_decision = 'rejected' THEN
    INSERT INTO public.ledger_entries (
      user_id, entry_type, amount_cents, description, idempotency_key, is_demo
    ) VALUES (
      v_payout.creator_id, 'payout_reversal', v_payout.amount_cents,
      'Reversed rejected payout ' || v_payout.id::TEXT,
      'rev-pay-' || v_payout.id::TEXT, v_payout.is_demo
    ) ON CONFLICT (idempotency_key) DO NOTHING;
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
  VALUES (v_admin_id, 'admin', 'payout.' || p_decision::TEXT, 'payout_request', v_payout.id::TEXT, jsonb_build_object('amountCents', v_payout.amount_cents));

  RETURN v_payout;
END;
$$;

REVOKE ALL ON FUNCTION public.process_payout_atomic(UUID, UUID, payout_status, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_payout_atomic(UUID, UUID, payout_status, TEXT) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 8. YouTube Data API Quota Management
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.api_quota_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  units_consumed INTEGER NOT NULL DEFAULT 0 CHECK (units_consumed >= 0),
  daily_limit INTEGER NOT NULL DEFAULT 10000 CHECK (daily_limit > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(provider, usage_date)
);

ALTER TABLE public.api_quota_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view API quota usage" ON public.api_quota_usage
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.consume_api_quota(
  p_provider TEXT,
  p_units INTEGER,
  p_daily_limit INTEGER DEFAULT 10000
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.api_quota_usage;
  v_caller_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller_id IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL) THEN
    IF v_caller_id IS NULL OR NOT (
      public.has_role(v_caller_id, 'admin') OR public.has_role(v_caller_id, 'advertiser')
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN: Only authorized sync workflows may consume API quota';
    END IF;
  END IF;

  IF p_units <= 0 OR p_units > 100 THEN
    RAISE EXCEPTION 'Quota unit request must be between 1 and 100';
  END IF;

  INSERT INTO public.api_quota_usage (provider, usage_date, units_consumed, daily_limit)
  VALUES (p_provider, CURRENT_DATE, 0, p_daily_limit)
  ON CONFLICT (provider, usage_date) DO NOTHING;

  SELECT * INTO v_row FROM public.api_quota_usage
  WHERE provider = p_provider AND usage_date = CURRENT_DATE
  FOR UPDATE;

  IF v_row.units_consumed + p_units > v_row.daily_limit THEN
    RETURN FALSE;
  END IF;

  UPDATE public.api_quota_usage
    SET units_consumed = units_consumed + p_units,
        updated_at = NOW()
    WHERE id = v_row.id;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_api_quota(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_api_quota(TEXT, INTEGER, INTEGER) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 9. Supabase Storage Buckets & Strict RLS Policies
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'campaign-artwork',
    'campaign-artwork',
    TRUE,
    5242880, -- 5 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
  ),
  (
    'campaign-assets',
    'campaign-assets',
    FALSE, -- Private bucket; downloaded via signed URLs
    52428800, -- 50 MB
    ARRAY['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'video/mp4', 'video/quicktime', 'application/pdf']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public read campaign artwork" ON storage.objects
  FOR SELECT USING (bucket_id = 'campaign-artwork');

CREATE POLICY "Org members upload campaign artwork" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'campaign-artwork'
    AND auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.is_org_member(auth.uid(), public.try_parse_uuid(SPLIT_PART(name, '/', 1)))
    )
  );

CREATE POLICY "Org members delete own campaign artwork" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'campaign-artwork'
    AND auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.is_org_member(auth.uid(), public.try_parse_uuid(SPLIT_PART(name, '/', 1)))
    )
  );

CREATE POLICY "Scoped read private campaign assets" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'campaign-assets'
    AND auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.is_org_member(auth.uid(), public.try_parse_uuid(SPLIT_PART(name, '/', 1)))
      OR EXISTS (
        SELECT 1 FROM public.campaign_participants cp
        JOIN public.campaigns c ON c.id = cp.campaign_id
        WHERE cp.creator_id = auth.uid()
          AND cp.status = 'active'
          AND c.status IN ('active', 'completed')
          AND c.organization_id = public.try_parse_uuid(SPLIT_PART(name, '/', 1))
      )
    )
  );

CREATE POLICY "Org members upload private campaign assets" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'campaign-assets'
    AND auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.is_org_member(auth.uid(), public.try_parse_uuid(SPLIT_PART(name, '/', 1)))
    )
  );

CREATE POLICY "Org members delete private campaign assets" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'campaign-assets'
    AND auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.is_org_member(auth.uid(), public.try_parse_uuid(SPLIT_PART(name, '/', 1)))
    )
  );
