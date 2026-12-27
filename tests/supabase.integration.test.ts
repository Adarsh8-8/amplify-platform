import crypto from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { loadLocalEnv } from "../scripts/load-env";

loadLocalEnv();

const runLiveSuite =
  process.env.RUN_SUPABASE_INTEGRATION_TESTS === "true" &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
  Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!runLiveSuite)(
  "Live Supabase PostgreSQL, RLS, Atomic RPCs & Storage Integration",
  () => {
    const createdUserIds: string[] = [];
    const createdOrgIds: string[] = [];

    function getClients() {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
      const admin = createClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      return { url, anonKey, admin };
    }

    afterAll(async () => {
      if (!runLiveSuite) return;
      const { admin } = getClients();
      for (const orgId of createdOrgIds) {
        await admin.from("campaigns").delete().eq("organization_id", orgId);
        await admin.from("organizations").delete().eq("id", orgId);
      }
      for (const uid of createdUserIds) {
        await admin.auth.admin.deleteUser(uid);
      }
    }, 30_000);

    it(
      "enforces auth.uid(), cross-org isolation, role guards, idempotent rewards, concurrency & storage security",
      async () => {
      const { url, anonKey, admin } = getClients();
      const suffix = crypto.randomUUID().slice(0, 8);
      const advEmail = `adv-it-${suffix}@example.com`;
      const adv2Email = `adv2-it-${suffix}@example.com`;
      const creatorEmail = `cr-it-${suffix}@example.com`;
      const adminEmail = `adm-it-${suffix}@example.com`;
      const password = `TestPass!${suffix}99`;

      // 1. Provision isolated advertiser 1, advertiser 2, creator, and admin users
      const [
        { data: advCreated },
        { data: adv2Created },
        { data: creatorCreated },
        { data: adminCreated },
      ] = await Promise.all([
        admin.auth.admin.createUser({ email: advEmail, password, email_confirm: true }),
        admin.auth.admin.createUser({ email: adv2Email, password, email_confirm: true }),
        admin.auth.admin.createUser({ email: creatorEmail, password, email_confirm: true }),
        admin.auth.admin.createUser({ email: adminEmail, password, email_confirm: true }),
      ]);

      const advId = advCreated.user!.id;
      const adv2Id = adv2Created.user!.id;
      const creatorId = creatorCreated.user!.id;
      const adminId = adminCreated.user!.id;
      createdUserIds.push(advId, adv2Id, creatorId, adminId);

      await Promise.all([
        admin.from("profiles").upsert({
          id: advId,
          email: advEmail,
          display_name: "IT Advertiser One",
          onboarding_completed: true,
          is_demo: false,
        }),
        admin.from("profiles").upsert({
          id: adv2Id,
          email: adv2Email,
          display_name: "IT Advertiser Two",
          onboarding_completed: true,
          is_demo: false,
        }),
        admin.from("profiles").upsert({
          id: creatorId,
          email: creatorEmail,
          display_name: "IT Creator",
          onboarding_completed: true,
          is_demo: false,
        }),
        admin.from("profiles").upsert({
          id: adminId,
          email: adminEmail,
          display_name: "IT Admin",
          onboarding_completed: true,
          is_demo: false,
        }),
      ]);

      await Promise.all([
        admin.from("user_roles").upsert({ user_id: advId, role: "advertiser" }),
        admin.from("user_roles").upsert({ user_id: adv2Id, role: "advertiser" }),
        admin.from("user_roles").upsert({ user_id: creatorId, role: "creator" }),
        admin.from("user_roles").upsert({ user_id: adminId, role: "admin" }),
      ]);

      // Create user-scoped clients (subject to RLS)
      const anonClient = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const advClient = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const adv2Client = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const creatorClient = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const adminClient = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      await Promise.all([
        advClient.auth.signInWithPassword({ email: advEmail, password }),
        adv2Client.auth.signInWithPassword({ email: adv2Email, password }),
        creatorClient.auth.signInWithPassword({ email: creatorEmail, password }),
        adminClient.auth.signInWithPassword({ email: adminEmail, password }),
      ]);

      // 2. Role escalation & identity spoofing blocked
      const { error: escalateErr } = await creatorClient
        .from("user_roles")
        .insert({ user_id: creatorId, role: "admin" });
      expect(escalateErr).not.toBeNull();

      // 3. Create advertiser 1 & 2 organizations
      const { data: orgRow, error: orgErr } = await advClient
        .from("organizations")
        .insert({
          name: `IT Label ${suffix}`,
          slug: `it-label-${suffix}`,
          organization_type: "record_label",
          contact_email: advEmail,
          country_code: "US",
          is_demo: false,
          created_by: advId,
        })
        .select("id")
        .single();
      expect(orgErr).toBeNull();
      createdOrgIds.push(orgRow!.id);

      await advClient.from("organization_memberships").insert({
        organization_id: orgRow!.id,
        user_id: advId,
        member_role: "owner",
      });

      const campaignParams = {
        p_actor_id: advId,
        p_org_id: orgRow!.id,
        p_campaign_type: "music_promotion",
        p_title: `IT Campaign ${suffix}`,
        p_artist_or_brand: "Integration Artist",
        p_song_title: "Live Query",
        p_description: "Integration test campaign",
        p_creative_brief: "Post a YouTube Short with authorized track.",
        p_cover_artwork_url: "/artwork/cover-01.svg",
        p_audio_asset_url: "",
        p_audio_asset_title: "",
        p_destination_url: "https://example.com",
        p_categories: ["Music"],
        p_platforms: ["youtube"],
        p_required_caption: "#ad",
        p_required_hashtags: ["#ad"],
        p_disclosure_text: "#ad #sponsored",
        p_content_guidelines: ["Original edit"],
        p_prohibited_content: ["No bots"],
        p_min_duration: 15,
        p_deadline_days: 14,
        p_total_funding_cents: 10000, // $100.00 -> $20 fee, $80.00 (8000 cents) pool
        p_rate_per_1k_cents: 1000, // $10.00 per 1k views
        p_max_reward_per_sub_cents: 5000, // $50.00 cap per submission
        p_min_eligible_views: 1000,
        p_submit_for_moderation: true,
      };

      // Anon caller cannot invoke create_campaign_atomic even passing real advId
      const { error: anonCampErr } = await anonClient.rpc(
        "create_campaign_atomic",
        campaignParams
      );
      expect(anonCampErr).not.toBeNull();

      // Creator cannot spoof p_actor_id = advId
      const { error: spoofCampErr } = await creatorClient.rpc(
        "create_campaign_atomic",
        campaignParams
      );
      expect(spoofCampErr).not.toBeNull();

      // Legitimate org member creates campaign atomically
      const { data: campId, error: campErr } = await advClient.rpc(
        "create_campaign_atomic",
        campaignParams
      );
      expect(campErr).toBeNull();
      expect(campId).toBeTruthy();

      // Unrelated org advertiser (adv2Client) cannot read pending campaign or moderate it
      const { data: adv2Visible } = await adv2Client
        .from("campaigns")
        .select("id")
        .eq("id", campId);
      expect(adv2Visible ?? []).toHaveLength(0);

      // Non-admin cannot self-approve campaign or spoof p_admin_id
      const { error: spoofApproveErr } = await advClient.rpc("moderate_campaign_atomic", {
        p_campaign_id: campId,
        p_admin_id: adminId,
        p_decision: "active",
        p_notes: "Spoofed approval",
      });
      expect(spoofApproveErr).not.toBeNull();

      const { error: anonApproveErr } = await anonClient.rpc("moderate_campaign_atomic", {
        p_campaign_id: campId,
        p_admin_id: adminId,
        p_decision: "active",
        p_notes: "Anon approval",
      });
      expect(anonApproveErr).not.toBeNull();

      // Admin approves campaign legitimately
      const { error: modErr } = await adminClient.rpc("moderate_campaign_atomic", {
        p_campaign_id: campId,
        p_admin_id: adminId,
        p_decision: "active",
        p_notes: "Live integration approval",
      });
      expect(modErr).toBeNull();

      // 4. Creator joins & submits two videos (to test concurrent budget lock within $80 pool)
      const { error: joinErr } = await creatorClient.from("campaign_participants").insert({
        campaign_id: campId,
        creator_id: creatorId,
        status: "active",
      });
      expect(joinErr).toBeNull();

      const [{ data: sub1, error: sub1Err }, { data: sub2, error: sub2Err }] = await Promise.all([
        creatorClient
          .from("submissions")
          .insert({
            campaign_id: campId,
            creator_id: creatorId,
            platform: "youtube",
            video_url: `https://www.youtube.com/shorts/it${suffix}01`,
            platform_video_id: `it${suffix}01`,
            status: "submitted",
            is_demo: false,
          })
          .select("id")
          .single(),
        creatorClient
          .from("submissions")
          .insert({
            campaign_id: campId,
            creator_id: creatorId,
            platform: "youtube",
            video_url: `https://www.youtube.com/shorts/it${suffix}02`,
            platform_video_id: `it${suffix}02`,
            status: "submitted",
            is_demo: false,
          })
          .select("id")
          .single(),
      ]);
      expect(sub1Err).toBeNull();
      expect(sub2Err).toBeNull();

      // Duplicate active video URL is blocked by partial unique index
      const { error: dupErr } = await creatorClient.from("submissions").insert({
        campaign_id: campId,
        creator_id: creatorId,
        platform: "youtube",
        video_url: `https://www.youtube.com/shorts/it${suffix}01`,
        platform_video_id: `it${suffix}01`,
        status: "submitted",
        is_demo: false,
      });
      expect(dupErr).not.toBeNull();

      // 5. Creator cannot self-approve reward or call accrue_submission_reward directly
      const [{ error: selfRewardErr }, { error: directAccrueErr }] = await Promise.all([
        creatorClient.rpc("moderate_submission_atomic", {
          p_submission_id: sub1!.id,
          p_reviewer_id: creatorId,
          p_new_status: "reward_approved",
          p_eligible_views_override: 5000,
        }),
        creatorClient.rpc("accrue_submission_reward", {
          p_submission_id: sub1!.id,
          p_eligible_views: 5000,
          p_idempotency_key: `forged-${suffix}`,
        }),
      ]);
      expect(selfRewardErr).not.toBeNull();
      expect(directAccrueErr).not.toBeNull();

      // Cross-org advertiser (adv2Client) cannot moderate org 1's submission
      const { error: crossOrgErr } = await adv2Client.rpc("moderate_submission_atomic", {
        p_submission_id: sub1!.id,
        p_reviewer_id: adv2Id,
        p_new_status: "reward_approved",
        p_eligible_views_override: 5000,
      });
      expect(crossOrgErr).not.toBeNull();

      // Creator cannot spoof advId in moderate_submission_atomic
      const { error: spoofRevErr } = await creatorClient.rpc("moderate_submission_atomic", {
        p_submission_id: sub1!.id,
        p_reviewer_id: advId,
        p_new_status: "reward_approved",
        p_eligible_views_override: 5000,
      });
      expect(spoofRevErr).not.toBeNull();

      // 6. Concurrent duplicate moderation calls on sub1 stay idempotent ($50.00 = 5000 cents)
      await Promise.all([
        advClient.rpc("moderate_submission_atomic", {
          p_submission_id: sub1!.id,
          p_reviewer_id: advId,
          p_new_status: "reward_approved",
          p_eligible_views_override: 5000,
        }),
        advClient.rpc("moderate_submission_atomic", {
          p_submission_id: sub1!.id,
          p_reviewer_id: advId,
          p_new_status: "reward_approved",
          p_eligible_views_override: 5000,
        }),
      ]);

      // Approving sub2 for 5,000 views ($50) is capped cleanly to remaining pool ($30 -> total $80)
      const { error: sub2ModErr } = await advClient.rpc("moderate_submission_atomic", {
        p_submission_id: sub2!.id,
        p_reviewer_id: advId,
        p_new_status: "reward_approved",
        p_eligible_views_override: 5000,
      });
      expect(sub2ModErr).toBeNull();

      const { data: budgetRow } = await advClient
        .from("campaign_budgets")
        .select("reward_pool_cents, reserved_cents")
        .eq("campaign_id", campId)
        .single();
      expect(budgetRow?.reward_pool_cents).toBe(8000);
      expect(budgetRow?.reserved_cents).toBe(8000);

      // 7. Rejecting sub2 releases its $30 reserved reward back to the campaign pool
      const { error: rejectErr } = await adminClient.rpc("moderate_submission_atomic", {
        p_submission_id: sub2!.id,
        p_reviewer_id: adminId,
        p_new_status: "rejected",
        p_rejection_reason: "Post-audit quality check",
      });
      expect(rejectErr).toBeNull();

      const { data: budgetAfterReject } = await advClient
        .from("campaign_budgets")
        .select("reserved_cents")
        .eq("campaign_id", campId)
        .single();
      expect(budgetAfterReject?.reserved_cents).toBe(5000);

      // 8. Admin RPCs block creator/anon from spoofing adminId
      const { error: spoofRefundErr } = await creatorClient.rpc("process_refund_atomic", {
        p_campaign_id: campId,
        p_admin_id: adminId,
        p_amount_cents: 1000,
        p_reason: "Unauthorized refund",
        p_idempotency_key: `forged-ref-${suffix}`,
      });
      expect(spoofRefundErr).not.toBeNull();

      // 9. Storage security: anon & cross-org users blocked from uploading to org's folder
      const [{ error: anonUploadErr }, { error: crossUploadErr }] = await Promise.all([
        anonClient.storage
          .from("campaign-assets")
          .upload(`${orgRow!.id}/unauth.txt`, new Blob(["blocked"])),
        adv2Client.storage
          .from("campaign-artwork")
          .upload(`${orgRow!.id}/unauth.png`, new Blob(["blocked"])),
      ]);
      expect(anonUploadErr).not.toBeNull();
      expect(crossUploadErr).not.toBeNull();
    },
      60_000
    );
  }
);
