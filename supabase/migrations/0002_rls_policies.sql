-- ==============================================================================
-- AMPLIFY Marketplace — Row Level Security Policies
-- Prevents unauthorized cross-account access across Creator, Advertiser & Admin.
-- ==============================================================================

-- Helper functions executed with SECURITY DEFINER to inspect roles cleanly.
-- Protects against user/org enumeration: non-admin callers can only query their own uid.
CREATE OR REPLACE FUNCTION public.has_role(target_user UUID, target_role app_role)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF target_user IS NULL THEN
    RETURN FALSE;
  END IF;

  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL)
     AND target_user IS DISTINCT FROM v_caller THEN
    IF v_caller IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = v_caller AND ur.role = 'admin'
    ) THEN
      RETURN FALSE;
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = target_user AND role = target_role
  );
END;
$$;

REVOKE ALL ON FUNCTION public.has_role(UUID, app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, app_role) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_org_member(target_user UUID, target_org UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF target_user IS NULL OR target_org IS NULL THEN
    RETURN FALSE;
  END IF;

  IF v_jwt_role <> 'service_role'
     AND NOT (v_caller IS NULL AND current_setting('request.jwt.claim.role', true) IS NULL)
     AND target_user IS DISTINCT FROM v_caller THEN
    IF v_caller IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = v_caller AND ur.role = 'admin'
    ) THEN
      RETURN FALSE;
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.organization_memberships
    WHERE user_id = target_user AND organization_id = target_org
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_org_member(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_org_member(UUID, UUID) TO anon, authenticated, service_role;

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_calculations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_report_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Users read own profile or admins read all" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins update profiles" ON public.profiles
  FOR UPDATE USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- User Roles (Read own, write admin only)
CREATE POLICY "Users read own roles" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Organizations & Memberships
CREATE POLICY "Members and admins view organizations" ON public.organizations
  FOR SELECT USING (
    created_by = auth.uid()
    OR public.is_org_member(auth.uid(), id)
    OR public.has_role(auth.uid(), 'admin')
    OR verification_status = 'verified'
  );

CREATE POLICY "Authenticated users create own organization" ON public.organizations
  FOR INSERT WITH CHECK (
    auth.uid() = created_by
    AND verification_status IN ('unverified', 'pending')
    AND is_demo = FALSE
  );

CREATE POLICY "Org members update organization" ON public.organizations
  FOR UPDATE USING (public.is_org_member(auth.uid(), id) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.is_org_member(auth.uid(), id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Members read own memberships" ON public.organization_memberships
  FOR SELECT USING (user_id = auth.uid() OR public.is_org_member(auth.uid(), organization_id) OR public.has_role(auth.uid(), 'admin'));

-- Social Accounts
CREATE POLICY "Creators manage own social accounts" ON public.social_accounts
  FOR ALL USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- Campaigns & Assets & Requirements
CREATE POLICY "Public reads active or completed campaigns; orgs & admins read all theirs" ON public.campaigns
  FOR SELECT USING (
    status IN ('active', 'completed')
    OR public.is_org_member(auth.uid(), organization_id)
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Org members create campaigns" ON public.campaigns
  FOR INSERT WITH CHECK (
    public.is_org_member(auth.uid(), organization_id)
    AND auth.uid() = created_by
    AND status IN ('draft', 'pending_review')
    AND is_demo = FALSE
  );

CREATE POLICY "Org members or admins update campaigns" ON public.campaigns
  FOR UPDATE USING (public.is_org_member(auth.uid(), organization_id) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.is_org_member(auth.uid(), organization_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Campaign assets visible for active campaigns or participants/org" ON public.campaign_assets
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id
        AND (
          (c.status IN ('active', 'completed') AND (asset_type IN ('audio_preview', 'cover_art') OR EXISTS (
            SELECT 1 FROM public.campaign_participants cp WHERE cp.campaign_id = c.id AND cp.creator_id = auth.uid()
          )))
          OR public.is_org_member(auth.uid(), c.organization_id)
          OR public.has_role(auth.uid(), 'admin')
        )
    )
  );

CREATE POLICY "Campaign requirements readable for visible campaigns" ON public.campaign_requirements
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id
        AND (c.status IN ('active', 'completed') OR public.is_org_member(auth.uid(), c.organization_id) OR public.has_role(auth.uid(), 'admin'))
    )
  );

CREATE POLICY "Campaign budgets readable for active campaigns, orgs, and admins" ON public.campaign_budgets
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id
        AND (c.status IN ('active', 'completed') OR public.is_org_member(auth.uid(), c.organization_id) OR public.has_role(auth.uid(), 'admin'))
    )
  );

-- Campaign Participants
CREATE POLICY "Creators view and join campaigns" ON public.campaign_participants
  FOR SELECT USING (
    creator_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id))
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Creators join active campaigns themselves" ON public.campaign_participants
  FOR INSERT WITH CHECK (
    creator_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.status = 'active'
    )
  );

-- Submissions (Creators see own; Advertisers see submissions to their org's campaigns; Admins see all)
CREATE POLICY "Scoped submission visibility" ON public.submissions
  FOR SELECT USING (
    creator_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id))
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Creators insert own submissions" ON public.submissions
  FOR INSERT WITH CHECK (
    creator_id = auth.uid()
    AND status = 'submitted'
    AND approved_reward_cents = 0
    AND eligible_views = 0
    AND estimated_reward_cents = 0
    AND is_demo = FALSE
    AND EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.status = 'active'
    )
  );

CREATE POLICY "Reviewers update campaign submissions; admins update all" ON public.submissions
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id))
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id))
    OR public.has_role(auth.uid(), 'admin')
  );

-- Submission Reviews & Performance Snapshots
CREATE POLICY "Scoped review visibility" ON public.submission_reviews
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.campaigns c ON c.id = s.campaign_id
      WHERE s.id = submission_id
        AND (s.creator_id = auth.uid() OR public.is_org_member(auth.uid(), c.organization_id) OR public.has_role(auth.uid(), 'admin'))
    )
  );

CREATE POLICY "Scoped performance snapshot visibility" ON public.performance_snapshots
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.campaigns c ON c.id = s.campaign_id
      WHERE s.id = submission_id
        AND (s.creator_id = auth.uid() OR public.is_org_member(auth.uid(), c.organization_id) OR public.has_role(auth.uid(), 'admin'))
    )
  );

CREATE POLICY "Orgs and admins insert performance snapshots" ON public.performance_snapshots
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.campaigns c ON c.id = s.campaign_id
      WHERE s.id = submission_id
        AND s.campaign_id = campaign_id
        AND (public.is_org_member(auth.uid(), c.organization_id) OR public.has_role(auth.uid(), 'admin'))
    )
  );

-- Financial tables: STRICT creator isolation + org isolation + admin access
CREATE POLICY "Creators view own reward calculations" ON public.reward_calculations
  FOR SELECT USING (creator_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Strict ledger visibility" ON public.ledger_entries
  FOR SELECT USING (
    user_id = auth.uid()
    OR (organization_id IS NOT NULL AND public.is_org_member(auth.uid(), organization_id))
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Orgs and admins read payment transactions" ON public.payment_transactions
  FOR SELECT USING (public.is_org_member(auth.uid(), organization_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Creators view and request own payouts" ON public.payout_requests
  FOR SELECT USING (creator_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Creators insert own payout requests" ON public.payout_requests
  FOR INSERT WITH CHECK (creator_id = auth.uid() AND is_demo = FALSE);

CREATE POLICY "Orgs and admins view refunds" ON public.refunds
  FOR SELECT USING (public.is_org_member(auth.uid(), organization_id) OR public.has_role(auth.uid(), 'admin'));

-- Notifications & Support Tickets
CREATE POLICY "Users read and update own notifications" ON public.notifications
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users read and create own support tickets; admins manage all" ON public.support_tickets
  FOR ALL USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- Audit Logs (Admin read-only; inserts via service role / triggers)
CREATE POLICY "Admins read audit logs" ON public.audit_logs
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- Shareable Report Links
CREATE POLICY "Orgs and admins manage report links" ON public.campaign_report_links
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id))
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_id AND public.is_org_member(auth.uid(), c.organization_id))
    OR public.has_role(auth.uid(), 'admin')
  );

-- Platform Settings (readable publicly for fee transparency, writable only by admins)
CREATE POLICY "Anyone can read platform fee settings" ON public.platform_settings
  FOR SELECT USING (TRUE);

CREATE POLICY "Admins update platform settings" ON public.platform_settings
  FOR UPDATE USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
