import "node:process";
import { createClient } from "@supabase/supabase-js";
import { createInitialDemoDatabase } from "../src/lib/data/demo-seed";
import { loadLocalEnv } from "./load-env";

loadLocalEnv();

async function main() {
  if (process.env.DISABLE_DEMO_MODE === "true" || process.env.VERCEL_ENV === "production") {
    console.error(
      "Refusing to seed demonstration accounts and demo campaigns when DISABLE_DEMO_MODE=true or VERCEL_ENV=production."
    );
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set them in .env.local before running npm run seed."
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const seed = createInitialDemoDatabase();
  console.log("Seeding AMPLIFY demo users, organizations, 16 campaigns, and assets (is_demo = true)...");

  const { data: existingList, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 500,
  });
  if (listErr) {
    throw new Error(`Failed to list existing auth users: ${listErr.message}`);
  }
  const existingByEmail = new Map(
    (existingList?.users ?? [])
      .filter((u) => Boolean(u.email))
      .map((u) => [u.email!.toLowerCase(), u.id])
  );

  const userIdMap = new Map<string, string>();

  for (const profile of seed.profiles) {
    const password = seed.demoCredentials[profile.email] ?? "DemoUser123!";
    let authUserId = existingByEmail.get(profile.email.toLowerCase());
    if (!authUserId) {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: profile.email,
        password,
        email_confirm: true,
        user_metadata: { display_name: profile.displayName },
      });
      if (error || !created.user) {
        console.error(`Failed creating auth user ${profile.email}:`, error?.message);
        continue;
      }
      authUserId = created.user.id;
    }

    userIdMap.set(profile.id, authUserId);

    const { error: profileErr } = await supabase.from("profiles").upsert({
      id: authUserId,
      email: profile.email,
      display_name: profile.displayName,
      bio: profile.bio,
      country_code: profile.countryCode,
      birth_year: profile.birthYear,
      terms_accepted_at: profile.termsAcceptedAt,
      onboarding_completed: profile.onboardingCompleted,
      preferred_categories: profile.preferredCategories,
      is_demo: true,
    });
    if (profileErr) {
      console.error(`Failed upserting profile ${profile.email}:`, profileErr.message);
    }
  }

  for (const roleRow of seed.userRoles) {
    const mappedUser = userIdMap.get(roleRow.userId);
    if (!mappedUser) continue;
    await supabase.from("user_roles").upsert(
      { user_id: mappedUser, role: roleRow.role },
      { onConflict: "user_id,role" }
    );
  }

  const orgIdMap = new Map<string, string>();
  for (const org of seed.organizations) {
    const createdBy = userIdMap.get(org.createdBy);
    if (!createdBy) continue;
    const { data, error: orgErr } = await supabase
      .from("organizations")
      .upsert(
        {
          name: org.name,
          slug: org.slug,
          organization_type: org.organizationType,
          website_url: org.websiteUrl,
          contact_email: org.contactEmail,
          contact_phone: org.contactPhone,
          country_code: org.countryCode,
          verification_status: org.verificationStatus,
          verification_notes: org.verificationNotes,
          is_demo: true,
          created_by: createdBy,
        },
        { onConflict: "slug" }
      )
      .select("id")
      .single();
    if (orgErr) {
      console.error(`Failed upserting organization ${org.slug}:`, orgErr.message);
      continue;
    }
    if (data?.id) {
      orgIdMap.set(org.id, data.id);
    }
  }

  for (const mem of seed.organizationMemberships) {
    const orgId = orgIdMap.get(mem.organizationId);
    const userId = userIdMap.get(mem.userId);
    if (!orgId || !userId) continue;
    await supabase.from("organization_memberships").upsert(
      { organization_id: orgId, user_id: userId, member_role: mem.memberRole },
      { onConflict: "organization_id,user_id" }
    );
  }

  for (const account of seed.socialAccounts) {
    const userId = userIdMap.get(account.userId);
    if (!userId) continue;
    await supabase.from("social_accounts").upsert(
      {
        user_id: userId,
        platform: account.platform,
        handle: account.handle,
        profile_url: account.profileUrl,
        channel_id: account.channelId,
        verification_code: account.verificationCode,
        is_verified: account.isVerified,
        verified_at: account.verifiedAt,
        follower_count: account.followerCount,
      },
      { onConflict: "platform,profile_url" }
    );
  }

  const campIdMap = new Map<string, string>();
  for (const camp of seed.campaigns) {
    const orgId = orgIdMap.get(camp.organizationId);
    const createdBy = userIdMap.get(camp.createdBy);
    if (!orgId || !createdBy) continue;

    const { data, error: campErr } = await supabase
      .from("campaigns")
      .upsert(
        {
          organization_id: orgId,
          slug: camp.slug,
          title: camp.title,
          artist_or_brand_name: camp.artistOrBrandName,
          song_title: camp.songTitle,
          campaign_type: camp.campaignType,
          status: camp.status,
          description: camp.description,
          creative_brief: camp.creativeBrief,
          cover_artwork_url: camp.coverArtworkUrl,
          destination_url: camp.destinationUrl,
          categories: camp.categories,
          supported_platforms: camp.supportedPlatforms,
          reward_rate_per_1k_cents: camp.rewardRatePer1kCents,
          max_reward_per_submission_cents: camp.maxRewardPerSubmissionCents,
          min_eligible_views: camp.minEligibleViews,
          starts_at: camp.startsAt,
          deadline_at: camp.deadlineAt,
          is_featured: camp.isFeatured,
          is_demo: true,
          created_by: createdBy,
        },
        { onConflict: "slug" }
      )
      .select("id")
      .single();

    if (campErr) {
      console.error(`Failed upserting campaign ${camp.slug}:`, campErr.message);
      continue;
    }

    if (data?.id) {
      campIdMap.set(camp.id, data.id);
      const budget = seed.campaignBudgets.find((b) => b.campaignId === camp.id);
      if (budget) {
        await supabase.from("campaign_budgets").upsert(
          {
            campaign_id: data.id,
            total_funding_cents: budget.totalFundingCents,
            platform_fee_bps: budget.platformFeeBps,
            platform_fee_cents: budget.platformFeeCents,
            reward_pool_cents: budget.rewardPoolCents,
            reserved_cents: budget.reservedCents,
            paid_cents: budget.paidCents,
            refunded_cents: budget.refundedCents,
          },
          { onConflict: "campaign_id" }
        );
      }

      const req = seed.campaignRequirements.find((r) => r.campaignId === camp.id);
      if (req) {
        await supabase.from("campaign_requirements").upsert(
          {
            campaign_id: data.id,
            required_caption: req.requiredCaption,
            required_hashtags: req.requiredHashtags,
            disclosure_text: req.disclosureText,
            min_video_duration_seconds: req.minVideoDurationSeconds,
            content_guidelines: req.contentGuidelines,
            prohibited_content: req.prohibitedContent,
            example_submission_urls: req.exampleSubmissionUrls,
            ip_permission_confirmed: req.ipPermissionConfirmed,
          },
          { onConflict: "campaign_id" }
        );
      }

      const assets = seed.campaignAssets.filter((a) => a.campaignId === camp.id);
      if (assets.length > 0) {
        await supabase.from("campaign_assets").delete().eq("campaign_id", data.id);
        await supabase.from("campaign_assets").insert(
          assets.map((a) => ({
            campaign_id: data.id,
            asset_type: a.assetType,
            title: a.title,
            file_url: a.fileUrl,
            storage_path: null,
            mime_type: a.mimeType,
            duration_seconds: a.durationSeconds,
            file_size_bytes: a.fileSizeBytes,
            is_downloadable: a.isDownloadable,
          }))
        );
      }
    }
  }

  for (const part of seed.campaignParticipants) {
    const campaignId = campIdMap.get(part.campaignId);
    const creatorId = userIdMap.get(part.creatorId);
    if (!campaignId || !creatorId) continue;
    await supabase.from("campaign_participants").upsert(
      {
        campaign_id: campaignId,
        creator_id: creatorId,
        status: part.status,
        joined_at: part.joinedAt,
      },
      { onConflict: "campaign_id,creator_id" }
    );
  }

  await supabase.from("platform_settings").upsert({
    id: 1,
    platform_fee_bps: seed.platformSettings.platformFeeBps,
    min_payout_cents: seed.platformSettings.minPayoutCents,
    live_payments_enabled: false,
  });

  console.log(
    `Seeded ${userIdMap.size} profiles, ${orgIdMap.size} organizations, and ${campIdMap.size} campaigns (all marked is_demo = true).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
