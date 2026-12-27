-- ==============================================================================
-- AMPLIFY Marketplace — Triggers & Atomic Financial Functions
-- Prevents overspending, negative balances, and duplicate financial mutations.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_organizations_updated BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_social_accounts_updated BEFORE UPDATE ON public.social_accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_campaigns_updated BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_campaign_reqs_updated BEFORE UPDATE ON public.campaign_requirements FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_campaign_budgets_updated BEFORE UPDATE ON public.campaign_budgets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_submissions_updated BEFORE UPDATE ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_payout_requests_updated BEFORE UPDATE ON public.payout_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_support_tickets_updated BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent mutations or deletions on immutable audit_logs
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and cannot be modified or deleted';
END;
$$;

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- Atomic Reward Accrual Function (integer minor units, idempotent, service-role / authorized reviewer only)
CREATE OR REPLACE FUNCTION public.accrue_submission_reward(
  p_submission_id UUID,
  p_eligible_views BIGINT,
  p_idempotency_key TEXT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sub RECORD;
  v_campaign RECORD;
  v_budget RECORD;
  v_gross_cents BIGINT;
  v_capped_cents BIGINT;
  v_remaining_pool BIGINT;
  v_delta_cents BIGINT;
  v_caller_id UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF p_eligible_views < 0 THEN
    RAISE EXCEPTION 'Eligible views cannot be negative';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;

  SELECT * INTO v_campaign FROM public.campaigns WHERE id = v_sub.campaign_id;

  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller_id IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL) THEN
    IF v_caller_id IS NULL THEN
      RAISE EXCEPTION 'Authentication required';
    END IF;
    IF NOT (
      public.has_role(v_caller_id, 'admin')
      OR public.is_org_member(v_caller_id, v_campaign.organization_id)
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN: Caller is not authorized to accrue rewards for this campaign';
    END IF;
  END IF;

  -- Idempotency check
  IF EXISTS (SELECT 1 FROM public.reward_calculations WHERE idempotency_key = p_idempotency_key) THEN
    SELECT capped_reward_cents INTO v_capped_cents FROM public.reward_calculations WHERE idempotency_key = p_idempotency_key;
    RETURN v_capped_cents;
  END IF;

  SELECT * INTO v_budget FROM public.campaign_budgets WHERE campaign_id = v_sub.campaign_id FOR UPDATE;

  IF p_eligible_views < v_campaign.min_eligible_views THEN
    RETURN 0;
  END IF;

  -- Integer floor division: (eligible_views * rate_per_1k_cents) / 1000
  v_gross_cents := (p_eligible_views * v_campaign.reward_rate_per_1k_cents) / 1000;
  v_capped_cents := LEAST(v_gross_cents, v_campaign.max_reward_per_submission_cents);

  v_remaining_pool := v_budget.reward_pool_cents - (v_budget.reserved_cents + v_budget.paid_cents + v_budget.refunded_cents);
  v_delta_cents := GREATEST(0, v_capped_cents - v_sub.approved_reward_cents);
  v_delta_cents := LEAST(v_delta_cents, v_remaining_pool);

  IF v_delta_cents <= 0 THEN
    RETURN v_sub.approved_reward_cents;
  END IF;

  UPDATE public.campaign_budgets
    SET reserved_cents = reserved_cents + v_delta_cents
    WHERE id = v_budget.id;

  UPDATE public.submissions
    SET eligible_views = p_eligible_views,
        approved_reward_cents = approved_reward_cents + v_delta_cents,
        status = 'reward_approved'
    WHERE id = v_sub.id;

  INSERT INTO public.reward_calculations (
    submission_id, campaign_id, creator_id, eligible_views,
    rate_per_1k_cents, gross_calculated_cents, capped_reward_cents, idempotency_key, status, approved_at
  ) VALUES (
    v_sub.id, v_sub.campaign_id, v_sub.creator_id, p_eligible_views,
    v_campaign.reward_rate_per_1k_cents, v_gross_cents, v_sub.approved_reward_cents + v_delta_cents,
    p_idempotency_key, 'approved', NOW()
  );

  INSERT INTO public.ledger_entries (
    user_id, campaign_id, submission_id, entry_type, amount_cents, description, idempotency_key, is_demo
  ) VALUES (
    v_sub.creator_id, v_sub.campaign_id, v_sub.id, 'reward_accrual', v_delta_cents,
    'Approved performance reward for ' || p_eligible_views || ' eligible views',
    p_idempotency_key, v_sub.is_demo
  );

  RETURN v_sub.approved_reward_cents + v_delta_cents;
END;
$$;

REVOKE ALL ON FUNCTION public.accrue_submission_reward(UUID, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accrue_submission_reward(UUID, BIGINT, TEXT) TO service_role;

-- Column-level privilege protection so non-admin authenticated users cannot self-elevate
-- sensitive flags (profiles.is_suspended, profiles.is_demo, organizations.verification_status).
CREATE OR REPLACE FUNCTION public.protect_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF TG_TABLE_NAME = 'profiles' THEN
      NEW.is_suspended := OLD.is_suspended;
      NEW.is_demo := OLD.is_demo;
      NEW.email := OLD.email;
    ELSIF TG_TABLE_NAME = 'organizations' THEN
      NEW.verification_status := OLD.verification_status;
      NEW.verification_notes := OLD.verification_notes;
      NEW.is_demo := OLD.is_demo;
      NEW.created_by := OLD.created_by;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_profiles_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_sensitive_columns();

CREATE TRIGGER trg_protect_organizations_columns
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.protect_sensitive_columns();
