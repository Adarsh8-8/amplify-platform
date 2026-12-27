import type {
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
  OrganizationMembership,
  PaymentTransaction,
  PayoutRequest,
  PerformanceSnapshot,
  PlatformSettings,
  Profile,
  RefundRecord,
  RewardCalculation,
  SocialAccount,
  SocialPlatform,
  Submission,
  SubmissionReview,
  SubmissionStatus,
  SupportTicket,
  UserRoleRecord,
} from "@/types/domain";
import { calculateCampaignBudgetSplit, calculateEligibleRewardCents } from "@/lib/format";

export interface DemoDatabase {
  profiles: Profile[];
  userRoles: UserRoleRecord[];
  organizations: Organization[];
  organizationMemberships: OrganizationMembership[];
  socialAccounts: SocialAccount[];
  campaigns: Campaign[];
  campaignAssets: CampaignAsset[];
  campaignRequirements: CampaignRequirements[];
  campaignBudgets: CampaignBudget[];
  campaignParticipants: CampaignParticipant[];
  submissions: Submission[];
  submissionReviews: SubmissionReview[];
  performanceSnapshots: PerformanceSnapshot[];
  rewardCalculations: RewardCalculation[];
  ledgerEntries: LedgerEntry[];
  paymentTransactions: PaymentTransaction[];
  payoutRequests: PayoutRequest[];
  refunds: RefundRecord[];
  notifications: NotificationItem[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLog[];
  campaignReportLinks: CampaignReportLink[];
  platformSettings: PlatformSettings;
  // Passwords for demo users stored as simple hash/plain in demo-only environment
  demoCredentials: Record<string, string>;
}

const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000).toISOString();
const daysAhead = (d: number) => new Date(Date.now() + d * 86400_000).toISOString();

const DEMO_CREATORS: Array<{
  id: string;
  name: string;
  email: string;
  categories: ContentCategory[];
  platform: SocialPlatform;
  handle: string;
  followers: number;
}> = [
  { id: "user-creator-01", name: "Devon Mercer", email: "creator@amplify.demo", categories: ["Music", "Anime", "Lifestyle"], platform: "youtube", handle: "@devoncuts", followers: 84200 },
  { id: "user-creator-02", name: "Hana Takahashi", email: "hana.edits@amplify.demo", categories: ["Anime", "Gaming"], platform: "youtube", handle: "@hanamotion", followers: 142000 },
  { id: "user-creator-03", name: "Marcus Vance", email: "marcus.v@amplify.demo", categories: ["Cars", "Sports"], platform: "instagram", handle: "@vanceframes", followers: 63500 },
  { id: "user-creator-04", name: "Clara Lindqvist", email: "clara.l@amplify.demo", categories: ["Lifestyle", "Music"], platform: "youtube", handle: "@claradaily", followers: 51800 },
  { id: "user-creator-05", name: "Jalen Brooks", email: "jalen.b@amplify.demo", categories: ["Sports", "Fitness"], platform: "youtube", handle: "@brooksathletics", followers: 98400 },
  { id: "user-creator-06", name: "Mina Patel", email: "mina.p@amplify.demo", categories: ["Movies", "Original content"], platform: "youtube", handle: "@minacine", followers: 112000 },
  { id: "user-creator-07", name: "Owen Gallagher", email: "owen.g@amplify.demo", categories: ["Memes", "Gaming"], platform: "instagram", handle: "@owencutlab", followers: 44100 },
  { id: "user-creator-08", name: "Sofia Morales", email: "sofia.m@amplify.demo", categories: ["Music", "Original content"], platform: "youtube", handle: "@sofiaaudio", followers: 76300 },
  { id: "user-creator-09", name: "Noah Kim", email: "noah.k@amplify.demo", categories: ["Gaming", "Anime"], platform: "youtube", handle: "@noahkeyframe", followers: 189000 },
  { id: "user-creator-10", name: "Maya Alverez", email: "maya.a@amplify.demo", categories: ["Fitness", "Lifestyle"], platform: "instagram", handle: "@mayamoves", followers: 58200 },
  { id: "user-creator-11", name: "Lucas Weber", email: "lucas.w@amplify.demo", categories: ["Cars", "Movies"], platform: "youtube", handle: "@webercinema", followers: 131000 },
  { id: "user-creator-12", name: "Zoe Bennett", email: "zoe.b@amplify.demo", categories: ["Music", "Lifestyle"], platform: "youtube", handle: "@zoefilmroll", followers: 47600 },
  { id: "user-creator-13", name: "Tariq Hassan", email: "tariq.h@amplify.demo", categories: ["Sports", "Memes"], platform: "instagram", handle: "@tariqreels", followers: 69000 },
  { id: "user-creator-14", name: "Elena Novak", email: "elena.n@amplify.demo", categories: ["Original content", "Movies"], platform: "youtube", handle: "@novakvisuals", followers: 92300 },
  { id: "user-creator-15", name: "Samir Rao", email: "samir.r@amplify.demo", categories: ["Gaming", "Music"], platform: "youtube", handle: "@samiredits", followers: 38900 },
  { id: "user-creator-16", name: "Ava Moreau", email: "ava.m@amplify.demo", categories: ["Lifestyle", "Music"], platform: "instagram", handle: "@avamoreau", followers: 81400 },
  { id: "user-creator-17", name: "Liam O'Connor", email: "liam.o@amplify.demo", categories: ["Cars", "Fitness"], platform: "youtube", handle: "@liamtrackside", followers: 54700 },
  { id: "user-creator-18", name: "Chloe Zhang", email: "chloe.z@amplify.demo", categories: ["Anime", "Original content"], platform: "youtube", handle: "@chloeframes", followers: 165000 },
  { id: "user-creator-19", name: "Rafael Costa", email: "rafael.c@amplify.demo", categories: ["Sports", "Music"], platform: "instagram", handle: "@costamotion", followers: 72100 },
  { id: "user-creator-20", name: "Nadia Volkov", email: "nadia.v@amplify.demo", categories: ["Movies", "Music"], platform: "youtube", handle: "@nadiacuts", followers: 109400 },
];

const MUSIC_CAMPAIGNS_SEED: Array<{
  idx: number;
  orgId: string;
  title: string;
  artist: string;
  song: string;
  rateCents: number;
  fundingCents: number;
  maxSubCents: number;
  categories: ContentCategory[];
  platforms: SocialPlatform[];
  status: Campaign["status"];
  featured?: boolean;
  description: string;
  brief: string;
}> = [
  {
    idx: 1,
    orgId: "org-01",
    title: "Static Horizon — Short-Form Launch",
    artist: "Maren Cole",
    song: "Static Horizon",
    rateCents: 160,
    fundingCents: 1200000,
    maxSubCents: 60000,
    categories: ["Music", "Lifestyle", "Movies"],
    platforms: ["youtube", "instagram"],
    status: "active",
    featured: true,
    description: "Demo campaign for Maren Cole's atmospheric synth-pop single 'Static Horizon'. Ideal for late-night city edits, travel b-roll, and cinematic visual storytelling.",
    brief: "Use the 15s or 30s authorized chorus stem from 0:42. Pair with crisp night-time transit, urban photography, or reflective lifestyle pacing.",
  },
  {
    idx: 2,
    orgId: "org-01",
    title: "Concrete Bloom — Editorial Visual Push",
    artist: "Sora & The Drift",
    song: "Concrete Bloom",
    rateCents: 140,
    fundingCents: 900000,
    maxSubCents: 45000,
    categories: ["Anime", "Original content", "Music"],
    platforms: ["youtube", "instagram"],
    status: "active",
    featured: true,
    description: "Demo indie-electronic release seeking high-precision AMV cuts, motion typography, and architectural transitions synced to the percussion drop.",
    brief: "Cut on the snare transients between 0:18 and 0:48. Keep on-screen text minimal and clean.",
  },
  {
    idx: 3,
    orgId: "org-02",
    title: "Night Transit — Automotive & Night Drive",
    artist: "Kairo Vale",
    song: "Night Transit",
    rateCents: 180,
    fundingCents: 1500000,
    maxSubCents: 75000,
    categories: ["Cars", "Gaming", "Music"],
    platforms: ["youtube", "instagram"],
    status: "active",
    featured: true,
    description: "Demo darkwave/electronic single tailored for motorsport rollers, sim-racing cinematics, and nocturnal street photography reels.",
    brief: "Use the authorized bassline stem. Avoid reckless driving footage; prioritize stationary rollers, track days, or game captures.",
  },
  {
    idx: 4,
    orgId: "org-03",
    title: "Glass Kiln — Indie Acoustic Discovery",
    artist: "Elena Voss",
    song: "Glass Kiln",
    rateCents: 120,
    fundingCents: 650000,
    maxSubCents: 35000,
    categories: ["Lifestyle", "Original content", "Music"],
    platforms: ["youtube", "instagram"],
    status: "active",
    description: "Demo warm indie-folk track designed for studio process videos, ceramics, coffee rituals, and analog film diaries.",
    brief: "Let the vocal intro breathe for at least 4 seconds before caption overlays appear.",
  },
  {
    idx: 5,
    orgId: "org-02",
    title: "Suburban Echo — Post-Punk Sync Wave",
    artist: "Lowline",
    song: "Suburban Echo",
    rateCents: 150,
    fundingCents: 800000,
    maxSubCents: 40000,
    categories: ["Movies", "Gaming", "Music"],
    platforms: ["youtube"],
    status: "active",
    description: "Demo driving post-punk single built for film montages, skate edits, and high-tempo gaming highlight compilations.",
    brief: "YouTube Shorts only for this wave. Include track & artist attribution in the description.",
  },
  {
    idx: 6,
    orgId: "org-01",
    title: "Amber Frequency — Instrumental Study",
    artist: "Nao Tanaka",
    song: "Amber Frequency",
    rateCents: 110,
    fundingCents: 500000,
    maxSubCents: 30000,
    categories: ["Anime", "Lifestyle", "Original content"],
    platforms: ["youtube", "instagram"],
    status: "active",
    description: "Demo lo-fi jazz and Rhodes instrumental suited for desk setups, coding timelapses, illustration reels, and anime scenery loops.",
    brief: "Keep audio levels balanced under ambient SFX. Do not speed up or pitch-shift beyond ±5%.",
  },
  {
    idx: 7,
    orgId: "org-03",
    title: "Northbound — Running & Endurance Mix",
    artist: "Cedar Avenue",
    song: "Northbound",
    rateCents: 170,
    fundingCents: 1000000,
    maxSubCents: 50000,
    categories: ["Fitness", "Sports", "Music"],
    platforms: ["youtube", "instagram"],
    status: "active",
    description: "Demo uplifting melodic house single focused on marathon prep, trail running, and athletic training vlogs.",
    brief: "Feature authentic training sessions or outdoor endurance recaps. Sync pace transitions to the 126 BPM build.",
  },
  {
    idx: 8,
    orgId: "org-02",
    title: "Signal Paper — Comedy & Edit Cuts",
    artist: "Hollis & Rue",
    song: "Signal Paper",
    rateCents: 100,
    fundingCents: 450000,
    maxSubCents: 25000,
    categories: ["Memes", "Gaming", "Music"],
    platforms: ["youtube", "instagram"],
    status: "active",
    description: "Demo quirky alt-pop beat suited for relatable short skits, creator commentary cuts, and fast-paced meme edits.",
    brief: "Use the 12-second loopable hook. Ensure humor stays brand-safe and adheres to disclosure rules.",
  },
  {
    idx: 9,
    orgId: "org-01",
    title: "Dry Season — Cinematic Trailer Cut",
    artist: "Tariq Mansour",
    song: "Dry Season",
    rateCents: 200,
    fundingCents: 1400000,
    maxSubCents: 80000,
    categories: ["Movies", "Sports", "Cars"],
    platforms: ["youtube"],
    status: "active",
    description: "Demo orchestral-percussion hybrid track for high-impact sports documentaries, cinema edits, and motorsport recaps.",
    brief: "Minimum 20 seconds duration. High visual resolution (1080p vertical) strongly preferred.",
  },
  {
    idx: 10,
    orgId: "org-03",
    title: "Tape Study IV — Analog Beat Tape",
    artist: "Juno Park",
    song: "Tape Study IV",
    rateCents: 130,
    fundingCents: 600000,
    maxSubCents: 30000,
    categories: ["Original content", "Music", "Anime"],
    platforms: ["youtube", "instagram"],
    status: "active",
    description: "Demo dusty boom-bap instrumental for photography walkthroughs, beatmaking breakdowns, and frame-by-frame animation.",
    brief: "Showcase creative craft or behind-the-scenes workflows paired with the unedited master loop.",
  },
  {
    idx: 11,
    orgId: "org-02",
    title: "Quiet Engine — Season Finale Wave",
    artist: "Vespera",
    song: "Quiet Engine",
    rateCents: 145,
    fundingCents: 750000,
    maxSubCents: 45000,
    categories: ["Gaming", "Anime", "Movies"],
    platforms: ["youtube", "instagram"],
    status: "completed",
    description: "Completed demo campaign showcasing how full-lifecycle campaign reporting and settled creator rewards appear in the platform.",
    brief: "Completed wave — available for reference and reporting inspection.",
  },
  {
    idx: 12,
    orgId: "org-01",
    title: "Winter Harbor — Q1 Label Showcase",
    artist: "Oslo Field",
    song: "Winter Harbor",
    rateCents: 155,
    fundingCents: 850000,
    maxSubCents: 50000,
    categories: ["Lifestyle", "Movies", "Music"],
    platforms: ["youtube", "instagram"],
    status: "pending_review",
    description: "Demo campaign currently in moderation queue so admins and advertisers can test campaign approval workflows.",
    brief: "Awaiting platform moderation sign-off before opening to creators.",
  },
];

const CLIPPING_CAMPAIGNS_SEED: Array<{
  idx: number;
  orgId: string;
  title: string;
  artist: string;
  rateCents: number;
  fundingCents: number;
  maxSubCents: number;
  categories: ContentCategory[];
  platforms: SocialPlatform[];
  status: Campaign["status"];
  description: string;
  brief: string;
}> = [
  {
    idx: 13,
    orgId: "org-01",
    title: "Session Clips Vol. 1 — Studio Podcast Cuts",
    artist: "Monogram Audio",
    rateCents: 125,
    fundingCents: 700000,
    maxSubCents: 40000,
    categories: ["Music", "Original content", "Memes"],
    platforms: ["youtube", "instagram"],
    status: "active",
    description: "Demo content clipping campaign using authorized studio interview footage with independent producers and mixing engineers.",
    brief: "Select a 25–45s highlight from the provided footage kit, add clean bottom-third subtitles, and avoid misleading clickbait titles.",
  },
  {
    idx: 14,
    orgId: "org-02",
    title: "Studio Breakdown — Modular Synth Walkthroughs",
    artist: "Kinetic Labs",
    rateCents: 150,
    fundingCents: 850000,
    maxSubCents: 45000,
    categories: ["Music", "Gaming", "Original content"],
    platforms: ["youtube"],
    status: "active",
    description: "Demo clipping wave focused on sound-design breakdowns and production tips from Kinetic Labs' live workshop series.",
    brief: "Highlight one distinct production technique per clip. Keep original audio clear without overpowering background music.",
  },
  {
    idx: 15,
    orgId: "org-03",
    title: "Backstage Archive — Tour Documentary Clips",
    artist: "Northern Press",
    rateCents: 135,
    fundingCents: 600000,
    maxSubCents: 35000,
    categories: ["Movies", "Lifestyle", "Music"],
    platforms: ["youtube", "instagram"],
    status: "active",
    description: "Demo tour-documentary clipping campaign offering raw backstage soundcheck reels and venue rehearsal footage.",
    brief: "Edit punchy 20–40s documentary vignettes preserving artist context and accurate tour dates.",
  },
  {
    idx: 16,
    orgId: "org-01",
    title: "Soundcheck Cuts — Live Acoustic Series",
    artist: "Harbor Records",
    rateCents: 140,
    fundingCents: 550000,
    maxSubCents: 30000,
    categories: ["Music", "Lifestyle", "Original content"],
    platforms: ["youtube", "instagram"],
    status: "active",
    description: "Demo live-session clipping campaign featuring multi-cam acoustic performances recorded at Harbor Studio.",
    brief: "Cut between vocal close-ups and wide room angles while keeping the live master audio uninterrupted.",
  },
];

export function createInitialDemoDatabase(): DemoDatabase {
  const profiles: Profile[] = [
    // Primary demo advertiser account
    {
      id: "user-adv-01",
      email: "advertiser@amplify.demo",
      displayName: "Claire Sutton",
      avatarUrl: null,
      bio: "Head of Digital Promotion at Monogram Audio (Demo Account).",
      countryCode: "US",
      birthYear: 1991,
      guardianConsentAt: null,
      termsAcceptedAt: daysAgo(60),
      onboardingCompleted: true,
      preferredCategories: ["Music", "Movies"],
      isSuspended: false,
      isDemo: true,
      createdAt: daysAgo(60),
      updatedAt: daysAgo(2),
    },
    // Secondary advertiser accounts
    {
      id: "user-adv-02",
      email: "label@kineticlabs.demo",
      displayName: "Andre Sterling",
      avatarUrl: null,
      bio: "A&R and Campaign Director at Kinetic Labs.",
      countryCode: "GB",
      birthYear: 1989,
      guardianConsentAt: null,
      termsAcceptedAt: daysAgo(55),
      onboardingCompleted: true,
      preferredCategories: ["Music", "Gaming"],
      isSuspended: false,
      isDemo: true,
      createdAt: daysAgo(55),
      updatedAt: daysAgo(4),
    },
    {
      id: "user-adv-03",
      email: "agency@northernpress.demo",
      displayName: "Hannah Berg",
      avatarUrl: null,
      bio: "Campaign Strategist at Northern Press Collective.",
      countryCode: "CA",
      birthYear: 1993,
      guardianConsentAt: null,
      termsAcceptedAt: daysAgo(45),
      onboardingCompleted: true,
      preferredCategories: ["Lifestyle", "Fitness"],
      isSuspended: false,
      isDemo: true,
      createdAt: daysAgo(45),
      updatedAt: daysAgo(3),
    },
    // Admin account (never assignable from public signup)
    {
      id: "user-admin-01",
      email: "admin@amplify.demo",
      displayName: "Jordan Avery",
      avatarUrl: null,
      bio: "Trust, Safety & Financial Operations Lead.",
      countryCode: "US",
      birthYear: 1988,
      guardianConsentAt: null,
      termsAcceptedAt: daysAgo(90),
      onboardingCompleted: true,
      preferredCategories: [],
      isSuspended: false,
      isDemo: true,
      createdAt: daysAgo(90),
      updatedAt: daysAgo(1),
    },
    // 20 Demo Creators
    ...DEMO_CREATORS.map((c, idx) => ({
      id: c.id,
      email: c.email,
      displayName: c.name,
      avatarUrl: null,
      bio: `Short-form video editor specializing in ${c.categories.join(", ")}.`,
      countryCode: idx % 3 === 0 ? "US" : idx % 3 === 1 ? "CA" : "GB",
      birthYear: 1996 + (idx % 7),
      guardianConsentAt: null,
      termsAcceptedAt: daysAgo(50 - idx),
      onboardingCompleted: true,
      preferredCategories: c.categories,
      isSuspended: false,
      isDemo: true,
      createdAt: daysAgo(50 - idx),
      updatedAt: daysAgo(1),
    })),
  ];

  const userRoles: UserRoleRecord[] = [
    { id: "role-adv-01", userId: "user-adv-01", role: "advertiser", grantedBy: null, createdAt: daysAgo(60) },
    { id: "role-adv-02", userId: "user-adv-02", role: "advertiser", grantedBy: null, createdAt: daysAgo(55) },
    { id: "role-adv-03", userId: "user-adv-03", role: "advertiser", grantedBy: null, createdAt: daysAgo(45) },
    { id: "role-admin-01", userId: "user-admin-01", role: "admin", grantedBy: null, createdAt: daysAgo(90) },
    ...DEMO_CREATORS.map((c) => ({
      id: `role-${c.id}`,
      userId: c.id,
      role: "creator" as const,
      grantedBy: null,
      createdAt: daysAgo(40),
    })),
  ];

  const organizations: Organization[] = [
    {
      id: "org-01",
      name: "Monogram Audio",
      slug: "monogram-audio",
      organizationType: "record_label",
      websiteUrl: "https://monogram-audio.example",
      contactEmail: "campaigns@monogram-audio.example",
      contactPhone: "+1 (212) 555-0140",
      countryCode: "US",
      verificationStatus: "verified",
      verificationNotes: "Verified demo record label organization.",
      isDemo: true,
      createdBy: "user-adv-01",
      createdAt: daysAgo(60),
      updatedAt: daysAgo(5),
    },
    {
      id: "org-02",
      name: "Kinetic Labs Music",
      slug: "kinetic-labs-music",
      organizationType: "marketing_agency",
      websiteUrl: "https://kineticlabs.example",
      contactEmail: "promo@kineticlabs.example",
      contactPhone: "+44 20 7946 0182",
      countryCode: "GB",
      verificationStatus: "verified",
      verificationNotes: "Verified demo music marketing agency.",
      isDemo: true,
      createdBy: "user-adv-02",
      createdAt: daysAgo(55),
      updatedAt: daysAgo(4),
    },
    {
      id: "org-03",
      name: "Northern Press Collective",
      slug: "northern-press-collective",
      organizationType: "independent_artist",
      websiteUrl: "https://northernpress.example",
      contactEmail: "hello@northernpress.example",
      contactPhone: "+1 (416) 555-0193",
      countryCode: "CA",
      verificationStatus: "pending",
      verificationNotes: "Pending secondary domain confirmation (demo).",
      isDemo: true,
      createdBy: "user-adv-03",
      createdAt: daysAgo(45),
      updatedAt: daysAgo(2),
    },
  ];

  const organizationMemberships: OrganizationMembership[] = [
    { id: "mem-01", organizationId: "org-01", userId: "user-adv-01", memberRole: "owner", createdAt: daysAgo(60) },
    { id: "mem-02", organizationId: "org-02", userId: "user-adv-02", memberRole: "owner", createdAt: daysAgo(55) },
    { id: "mem-03", organizationId: "org-03", userId: "user-adv-03", memberRole: "owner", createdAt: daysAgo(45) },
  ];

  const socialAccounts: SocialAccount[] = [
    ...DEMO_CREATORS.map((c, idx) => ({
      id: `soc-${idx + 1}`,
      userId: c.id,
      platform: c.platform,
      handle: c.handle,
      channelId: c.platform === "youtube" ? `UC_DEMO_${1000 + idx}` : `IG_DEMO_${2000 + idx}`,
      profileUrl:
        c.platform === "youtube"
          ? `https://youtube.com/${c.handle}`
          : `https://instagram.com/${c.handle.replace("@", "")}`,
      verificationCode: `AMP-VERIFY-${1000 + idx}`,
      isVerified: idx < 16,
      verifiedAt: idx < 16 ? daysAgo(25) : null,
      followerCount: c.followers,
      createdAt: daysAgo(35),
      updatedAt: daysAgo(2),
    })),
    {
      id: "soc-01-ig",
      userId: "user-creator-01",
      platform: "instagram",
      handle: "@devon.reels",
      channelId: "IG_DEMO_9001",
      profileUrl: "https://instagram.com/devon.reels",
      verificationCode: "AMP-VERIFY-9001",
      isVerified: true,
      verifiedAt: daysAgo(20),
      followerCount: 39400,
      createdAt: daysAgo(28),
      updatedAt: daysAgo(2),
    },
  ];

  const allSeeds = [
    ...MUSIC_CAMPAIGNS_SEED.map((s) => ({ ...s, type: "music_promotion" as const })),
    ...CLIPPING_CAMPAIGNS_SEED.map((s) => ({ ...s, song: null, featured: false, type: "content_clipping" as const })),
  ];

  const campaigns: Campaign[] = [];
  const campaignAssets: CampaignAsset[] = [];
  const campaignRequirements: CampaignRequirements[] = [];
  const campaignBudgets: CampaignBudget[] = [];

  for (const s of allSeeds) {
    const num = String(s.idx).padStart(2, "0");
    const campId = `camp-${num}`;
    const orgOwner =
      s.orgId === "org-01" ? "user-adv-01" : s.orgId === "org-02" ? "user-adv-02" : "user-adv-03";
    const split = calculateCampaignBudgetSplit(s.fundingCents, 2000);

    campaigns.push({
      id: campId,
      organizationId: s.orgId,
      slug: `${campId}-${s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`,
      title: s.title,
      artistOrBrandName: s.artist,
      songTitle: s.song,
      campaignType: s.type,
      status: s.status,
      description: s.description,
      creativeBrief: s.brief,
      coverArtworkUrl: `/artwork/cover-${num}.svg`,
      destinationUrl: `https://amplify-marketplace.example/demo-track/${campId}`,
      categories: s.categories,
      supportedPlatforms: s.platforms,
      rewardRatePer1kCents: s.rateCents,
      maxRewardPerSubmissionCents: s.maxSubCents,
      minEligibleViews: 1000,
      startsAt: daysAgo(28 - (s.idx % 12)),
      deadlineAt: s.status === "completed" ? daysAgo(2) : daysAhead(24 + s.idx * 2),
      isFeatured: Boolean(s.featured),
      isDemo: true,
      moderationNotes:
        s.status === "pending_review"
          ? "Pending initial rights & disclosure review."
          : "Approved for demo marketplace listing.",
      approvedBy: s.status === "pending_review" ? null : "user-admin-01",
      approvedAt: s.status === "pending_review" ? null : daysAgo(20),
      createdBy: orgOwner,
      createdAt: daysAgo(30 - (s.idx % 10)),
      updatedAt: daysAgo(1),
    });

    campaignAssets.push(
      {
        id: `asset-${num}-audio`,
        campaignId: campId,
        assetType: "audio_preview",
        title: s.song ? `${s.song} — Authorized 15s/30s Preview Stem` : `${s.title} — Authorized Clip Audio`,
        fileUrl: `/audio/track-${num}.wav`,
        mimeType: "audio/wav",
        durationSeconds: 12,
        fileSizeBytes: 529244,
        isDownloadable: true,
        createdAt: daysAgo(28),
      },
      {
        id: `asset-${num}-cover`,
        campaignId: campId,
        assetType: "cover_art",
        title: `${s.title} — Official Press Artwork`,
        fileUrl: `/artwork/cover-${num}.svg`,
        mimeType: "image/svg+xml",
        durationSeconds: null,
        fileSizeBytes: 4200,
        isDownloadable: true,
        createdAt: daysAgo(28),
      }
    );

    campaignRequirements.push({
      id: `req-${num}`,
      campaignId: campId,
      requiredCaption: s.song
        ? `Track: ${s.song} by ${s.artist} #ad`
        : `${s.title} — Official Highlight #ad`,
      requiredHashtags: ["#ad", "#musicpromo", `#${s.artist.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()}`],
      disclosureText: "#ad #sponsored",
      minVideoDurationSeconds: s.type === "content_clipping" ? 20 : 15,
      contentGuidelines: [
        "Use only the authorized audio or video kit provided inside this campaign.",
        "Include clear #ad disclosure in the caption or on-screen text.",
        "Maintain clean 9:16 vertical framing (minimum 1080p recommended).",
      ],
      prohibitedContent: [
        "No bot traffic, engagement pods, or incentivized view exchanges.",
        "No misleading claims, hate speech, or unlicensed third-party footage.",
        "Do not re-upload identical clips across multiple accounts.",
      ],
      exampleSubmissionUrls: ["https://www.youtube.com/shorts/dQw4w9WgXcQ"],
      ipPermissionConfirmed: true,
    });

    campaignBudgets.push({
      id: `budget-${num}`,
      campaignId: campId,
      totalFundingCents: split.totalFundingCents,
      platformFeeBps: 2000,
      platformFeeCents: split.platformFeeCents,
      rewardPoolCents: split.rewardPoolCents,
      reservedCents: 0,
      paidCents: 0,
      refundedCents: 0,
      currency: "USD",
      updatedAt: daysAgo(1),
    });
  }

  // Participants & Submissions across ALL 8 statuses
  const campaignParticipants: CampaignParticipant[] = [
    { id: "part-01", campaignId: "camp-01", creatorId: "user-creator-01", joinedAt: daysAgo(20), acceptedTermsAt: daysAgo(20), status: "active" },
    { id: "part-02", campaignId: "camp-02", creatorId: "user-creator-01", joinedAt: daysAgo(16), acceptedTermsAt: daysAgo(16), status: "active" },
    { id: "part-03", campaignId: "camp-03", creatorId: "user-creator-01", joinedAt: daysAgo(12), acceptedTermsAt: daysAgo(12), status: "active" },
    { id: "part-04", campaignId: "camp-13", creatorId: "user-creator-01", joinedAt: daysAgo(9), acceptedTermsAt: daysAgo(9), status: "active" },
    { id: "part-05", campaignId: "camp-01", creatorId: "user-creator-02", joinedAt: daysAgo(19), acceptedTermsAt: daysAgo(19), status: "active" },
    { id: "part-06", campaignId: "camp-03", creatorId: "user-creator-03", joinedAt: daysAgo(15), acceptedTermsAt: daysAgo(15), status: "active" },
    { id: "part-07", campaignId: "camp-04", creatorId: "user-creator-04", joinedAt: daysAgo(14), acceptedTermsAt: daysAgo(14), status: "active" },
    { id: "part-08", campaignId: "camp-07", creatorId: "user-creator-05", joinedAt: daysAgo(11), acceptedTermsAt: daysAgo(11), status: "active" },
    { id: "part-09", campaignId: "camp-09", creatorId: "user-creator-06", joinedAt: daysAgo(10), acceptedTermsAt: daysAgo(10), status: "active" },
    { id: "part-10", campaignId: "camp-11", creatorId: "user-creator-01", joinedAt: daysAgo(27), acceptedTermsAt: daysAgo(27), status: "active" },
  ];

  const submissionConfigs: Array<{
    id: string;
    campaignId: string;
    creatorId: string;
    platform: SocialPlatform;
    videoId: string;
    title: string;
    status: SubmissionStatus;
    views: number;
    daysOld: number;
    suspicious?: boolean;
    suspiciousReason?: string;
    rejectionReason?: string;
    feedback?: string;
  }> = [
    {
      id: "sub-01",
      campaignId: "camp-11",
      creatorId: "user-creator-01",
      platform: "youtube",
      videoId: "demoYT001AA",
      title: "Midnight Subway Edit — Quiet Engine #ad",
      status: "paid",
      views: 148000,
      daysOld: 24,
      feedback: "Approved and settled in demo ledger.",
    },
    {
      id: "sub-02",
      campaignId: "camp-01",
      creatorId: "user-creator-01",
      platform: "youtube",
      videoId: "demoYT002BB",
      title: "Tokyo Rain Transitions | Static Horizon #ad",
      status: "reward_approved",
      views: 92400,
      daysOld: 14,
      feedback: "Verified views confirmed within campaign window.",
    },
    {
      id: "sub-03",
      campaignId: "camp-02",
      creatorId: "user-creator-01",
      platform: "instagram",
      videoId: "demoIG003CC",
      title: "Concrete Bloom Architecture Reel #ad",
      status: "reward_pending",
      views: 54000,
      daysOld: 9,
      feedback: "Views passed initial check; awaiting final settlement cycle.",
    },
    {
      id: "sub-04",
      campaignId: "camp-03",
      creatorId: "user-creator-01",
      platform: "youtube",
      videoId: "demoYT004DD",
      title: "Night Transit — Sim Racing Cinematic #ad",
      status: "tracking_performance",
      views: 31200,
      daysOld: 5,
      feedback: "Active view snapshot tracking enabled.",
    },
    {
      id: "sub-05",
      campaignId: "camp-13",
      creatorId: "user-creator-01",
      platform: "youtube",
      videoId: "demoYT005EE",
      title: "How Monogram Mixes Analog Drums #ad",
      status: "approved",
      views: 8400,
      daysOld: 3,
      feedback: "Content & disclosure approved. Entering view tracking window.",
    },
    {
      id: "sub-06",
      campaignId: "camp-01",
      creatorId: "user-creator-02",
      platform: "youtube",
      videoId: "demoYT006FF",
      title: "Anime Skyline Cut — Static Horizon #ad",
      status: "reward_approved",
      views: 118500,
      daysOld: 13,
      feedback: "Strong retention and clean disclosure.",
    },
    {
      id: "sub-07",
      campaignId: "camp-03",
      creatorId: "user-creator-03",
      platform: "instagram",
      videoId: "demoIG007GG",
      title: "Trackside GT3 Rollers — Night Transit #ad",
      status: "under_review",
      views: 12900,
      daysOld: 2,
      feedback: "Queued for disclosure & asset audio match review.",
    },
    {
      id: "sub-08",
      campaignId: "camp-04",
      creatorId: "user-creator-04",
      platform: "youtube",
      videoId: "demoYT008HH",
      title: "Morning Ceramics Studio — Glass Kiln #ad",
      status: "submitted",
      views: 4200,
      daysOld: 1,
    },
    {
      id: "sub-09",
      campaignId: "camp-07",
      creatorId: "user-creator-05",
      platform: "youtube",
      videoId: "demoYT009II",
      title: "5AM Half Marathon Prep — Northbound #ad",
      status: "tracking_performance",
      views: 67800,
      daysOld: 7,
      suspicious: true,
      suspiciousReason: "Sudden 42,000 view spike within 90 minutes without proportional engagement.",
      feedback: "Paused pending traffic quality inspection.",
    },
    {
      id: "sub-10",
      campaignId: "camp-02",
      creatorId: "user-creator-01",
      platform: "youtube",
      videoId: "demoYT010JJ",
      title: "Draft Cut Concrete Bloom",
      status: "rejected",
      views: 1900,
      daysOld: 11,
      rejectionReason: "Missing required #ad disclosure in caption and video description.",
      feedback: "Please add #ad in the first two lines of the description and resubmit.",
    },
    {
      id: "sub-11",
      campaignId: "camp-09",
      creatorId: "user-creator-06",
      platform: "youtube",
      videoId: "demoYT011KK",
      title: "35mm Cinema Montage — Dry Season #ad",
      status: "paid",
      views: 164000,
      daysOld: 18,
      feedback: "Verified and settled.",
    },
    {
      id: "sub-12",
      campaignId: "camp-14",
      creatorId: "user-creator-08",
      platform: "youtube",
      videoId: "demoYT012LL",
      title: "Modular Patch Breakdown #ad",
      status: "reward_approved",
      views: 46500,
      daysOld: 8,
      feedback: "Eligible views verified.",
    },
  ];

  const submissions: Submission[] = [];
  const submissionReviews: SubmissionReview[] = [];
  const performanceSnapshots: PerformanceSnapshot[] = [];
  const rewardCalculations: RewardCalculation[] = [];
  const ledgerEntries: LedgerEntry[] = [];
  const paymentTransactions: PaymentTransaction[] = [];

  // Record advertiser campaign funding transactions in ledger
  for (const camp of campaigns) {
    const budget = campaignBudgets.find((b) => b.campaignId === camp.id)!;
    const key = `demo-fund-${camp.id}`;
    paymentTransactions.push({
      id: `ptx-${camp.id}`,
      organizationId: camp.organizationId,
      campaignId: camp.id,
      amountCents: budget.totalFundingCents,
      platformFeeCents: budget.platformFeeCents,
      currency: "USD",
      provider: "test_mode",
      providerReference: `TEST-INV-${camp.id.toUpperCase()}`,
      status: "test_mode",
      idempotencyKey: key,
      isDemo: true,
      createdAt: camp.createdAt,
    });

    ledgerEntries.push(
      {
        id: `led-fund-${camp.id}`,
        userId: null,
        organizationId: camp.organizationId,
        campaignId: camp.id,
        submissionId: null,
        entryType: "campaign_funding",
        amountCents: budget.totalFundingCents,
        currency: "USD",
        description: `[DEMO] Campaign budget funded for ${camp.title}`,
        idempotencyKey: `${key}-funding`,
        isDemo: true,
        createdAt: camp.createdAt,
      },
      {
        id: `led-fee-${camp.id}`,
        userId: null,
        organizationId: camp.organizationId,
        campaignId: camp.id,
        submissionId: null,
        entryType: "platform_fee",
        amountCents: -budget.platformFeeCents,
        currency: "USD",
        description: `[DEMO] Platform fee (20%) for ${camp.title}`,
        idempotencyKey: `${key}-fee`,
        isDemo: true,
        createdAt: camp.createdAt,
      }
    );
  }

  for (const sc of submissionConfigs) {
    const camp = campaigns.find((c) => c.id === sc.campaignId)!;
    const budget = campaignBudgets.find((b) => b.campaignId === sc.campaignId)!;
    const social = socialAccounts.find(
      (a) => a.userId === sc.creatorId && a.platform === sc.platform
    );

    const remainingPool =
      budget.rewardPoolCents - (budget.reservedCents + budget.paidCents + budget.refundedCents);

    const calc = calculateEligibleRewardCents({
      eligibleViews: sc.status === "rejected" ? 0 : sc.views,
      ratePer1kCents: camp.rewardRatePer1kCents,
      minEligibleViews: camp.minEligibleViews,
      maxRewardPerSubmissionCents: camp.maxRewardPerSubmissionCents,
      remainingPoolCents: remainingPool,
    });

    const approvedRewardCents =
      sc.status === "reward_approved" || sc.status === "paid" ? calc.payableCents : 0;

    if (sc.status === "reward_approved") {
      budget.reservedCents += approvedRewardCents;
    } else if (sc.status === "paid") {
      budget.paidCents += approvedRewardCents;
    }

    const sub: Submission = {
      id: sc.id,
      campaignId: sc.campaignId,
      creatorId: sc.creatorId,
      socialAccountId: social?.id ?? null,
      platform: sc.platform,
      videoUrl:
        sc.platform === "youtube"
          ? `https://www.youtube.com/shorts/${sc.videoId}`
          : `https://www.instagram.com/reel/${sc.videoId}/`,
      platformVideoId: sc.videoId,
      videoTitle: sc.title,
      captionSnapshot: `${sc.title} — ${camp.artistOrBrandName}`,
      disclosureVerified: sc.status !== "rejected",
      ownershipVerified: Boolean(social?.isVerified),
      status: sc.status,
      baselineViews: 0,
      latestViews: sc.views,
      eligibleViews: sc.status === "rejected" ? 0 : sc.views,
      estimatedRewardCents: sc.status === "rejected" ? 0 : calc.payableCents,
      approvedRewardCents,
      suspiciousFlag: Boolean(sc.suspicious),
      suspiciousReason: sc.suspiciousReason ?? null,
      rejectionReason: sc.rejectionReason ?? null,
      moderatorFeedback: sc.feedback ?? null,
      resubmissionOf: null,
      isDemo: true,
      submittedAt: daysAgo(sc.daysOld),
      updatedAt: daysAgo(Math.max(0, sc.daysOld - 2)),
    };

    submissions.push(sub);

    if (sc.feedback || sc.rejectionReason) {
      submissionReviews.push({
        id: `rev-${sc.id}`,
        submissionId: sc.id,
        reviewerId: "user-admin-01",
        previousStatus: "submitted",
        newStatus: sc.status,
        feedback: sc.feedback ?? null,
        rejectionReason: sc.rejectionReason ?? null,
        createdAt: daysAgo(Math.max(0, sc.daysOld - 1)),
      });
    }

    // Generate continuous daily historical view snapshots up to today so charts show realistic trends
    const points = Math.min(24, Math.max(6, sc.daysOld));
    let prevViews = 0;
    for (let p = 1; p <= points; p++) {
      const progress = p / points;
      const snapViews = Math.round(sc.views * Math.pow(progress, 0.85));
      const delta = Math.max(0, snapViews - prevViews);
      prevViews = snapViews;
      const dayOffset = Math.max(0, Math.round(sc.daysOld * (1 - progress)));
      performanceSnapshots.push({
        id: `snap-${sc.id}-${p}`,
        submissionId: sc.id,
        campaignId: sc.campaignId,
        platform: sc.platform,
        rawViews: snapViews,
        eligibleViewsDelta: delta,
        likeCount: Math.round(snapViews * 0.058),
        commentCount: Math.round(snapViews * 0.004),
        source: sc.platform === "youtube" ? "youtube_data_api_v3_demo" : "instagram_adapter_demo",
        anomalyDetected: Boolean(sc.suspicious && p === points),
        anomalyNote: sc.suspicious && p === points ? sc.suspiciousReason ?? null : null,
        capturedAt: daysAgo(dayOffset),
      });
    }

    if (approvedRewardCents > 0) {
      const idem = `demo-rew-${sc.id}`;
      rewardCalculations.push({
        id: `rcalc-${sc.id}`,
        submissionId: sc.id,
        campaignId: sc.campaignId,
        creatorId: sc.creatorId,
        eligibleViews: sc.views,
        ratePer1kCents: camp.rewardRatePer1kCents,
        grossCalculatedCents: calc.grossCents,
        cappedRewardCents: approvedRewardCents,
        idempotencyKey: idem,
        status: sc.status === "paid" ? "paid" : "approved",
        calculatedAt: daysAgo(Math.max(1, sc.daysOld - 2)),
        approvedAt: daysAgo(Math.max(1, sc.daysOld - 2)),
      });

      ledgerEntries.push({
        id: `led-rew-${sc.id}`,
        userId: sc.creatorId,
        organizationId: null,
        campaignId: sc.campaignId,
        submissionId: sc.id,
        entryType: "reward_accrual",
        amountCents: approvedRewardCents,
        currency: "USD",
        description: `[DEMO] Approved reward for ${sc.title} (${sc.views.toLocaleString()} views)`,
        idempotencyKey: idem,
        isDemo: true,
        createdAt: daysAgo(Math.max(1, sc.daysOld - 2)),
      });
    }
  }

  // Add a demo payout record for creator-01 for sub-01 ($214.60 settled demo payout)
  const settledSub01 = submissions.find((s) => s.id === "sub-01")!;
  const payoutRequests: PayoutRequest[] = [
    {
      id: "pay-demo-01",
      creatorId: "user-creator-01",
      amountCents: settledSub01.approvedRewardCents,
      currency: "USD",
      payoutMethod: "test_bank_transfer",
      destinationSummary: "Demo Checking •••• 4821",
      status: "paid",
      idempotencyKey: "demo-payout-01",
      reviewedBy: "user-admin-01",
      reviewedAt: daysAgo(15),
      rejectionReason: null,
      isDemo: true,
      createdAt: daysAgo(16),
      updatedAt: daysAgo(15),
    },
  ];

  ledgerEntries.push({
    id: "led-payout-demo-01",
    userId: "user-creator-01",
    organizationId: null,
    campaignId: settledSub01.campaignId,
    submissionId: settledSub01.id,
    entryType: "payout_debit",
    amountCents: -settledSub01.approvedRewardCents,
    currency: "USD",
    description: "[DEMO] Settled demonstration payout (non-withdrawable)",
    idempotencyKey: "demo-payout-01-debit",
    isDemo: true,
    createdAt: daysAgo(15),
  });

  const refunds: RefundRecord[] = [
    {
      id: "ref-demo-01",
      organizationId: "org-02",
      campaignId: "camp-11",
      amountCents: 120000,
      reason: "Unused campaign pool after campaign completion window (Demo).",
      status: "processed",
      idempotencyKey: "demo-refund-01",
      processedBy: "user-admin-01",
      processedAt: daysAgo(1),
      createdAt: daysAgo(2),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: "notif-01",
      userId: "user-creator-01",
      title: "Reward approved on Static Horizon",
      body: "92,400 eligible views verified on your YouTube Short. Demo ledger updated.",
      category: "reward",
      actionUrl: "/creator/earnings",
      isRead: false,
      createdAt: daysAgo(1),
    },
    {
      id: "notif-02",
      userId: "user-creator-01",
      title: "Submission feedback on Concrete Bloom",
      body: "Moderator asked you to add #ad in the first two lines on your draft cut.",
      category: "submission",
      actionUrl: "/creator/submissions",
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      id: "notif-03",
      userId: "user-adv-01",
      title: "Winter Harbor campaign awaiting moderation",
      body: "Your demo campaign submission is queued for Trust & Safety sign-off.",
      category: "campaign",
      actionUrl: "/advertiser/campaigns",
      isRead: false,
      createdAt: daysAgo(1),
    },
    {
      id: "notif-04",
      userId: "user-admin-01",
      title: "Traffic anomaly flagged on camp-07",
      body: "Submission sub-09 showed a 42,000 view spike within 90 minutes.",
      category: "moderation",
      actionUrl: "/admin",
      isRead: false,
      createdAt: daysAgo(1),
    },
  ];

  const supportTickets: SupportTicket[] = [
    {
      id: "tkt-01",
      userId: "user-creator-01",
      category: "submission_dispute",
      subject: "Resubmission check after adding #ad disclosure",
      description: "Added #ad to the first line of description on Draft Cut Concrete Bloom. Requesting re-review.",
      relatedCampaignId: "camp-02",
      relatedSubmissionId: "sub-10",
      status: "open",
      assignedTo: "user-admin-01",
      resolutionNote: null,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(1),
    },
    {
      id: "tkt-02",
      userId: "user-adv-03",
      category: "campaign_moderation",
      subject: "Organization domain verification documentation",
      description: "Submitted DNS TXT record for Northern Press Collective verification.",
      relatedCampaignId: null,
      relatedSubmissionId: null,
      status: "in_progress",
      assignedTo: "user-admin-01",
      resolutionNote: "Reviewing organization registration details.",
      createdAt: daysAgo(4),
      updatedAt: daysAgo(1),
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: "aud-01",
      actorId: "user-admin-01",
      actorRole: "admin",
      action: "campaign.approved",
      entityType: "campaign",
      entityId: "camp-01",
      metadata: { title: "Static Horizon — Short-Form Launch", isDemo: true },
      createdAt: daysAgo(20),
    },
    {
      id: "aud-02",
      actorId: "user-admin-01",
      actorRole: "admin",
      action: "submission.reward_approved",
      entityType: "submission",
      entityId: "sub-02",
      metadata: { eligibleViews: 92400, approvedRewardCents: 14784 },
      createdAt: daysAgo(2),
    },
    {
      id: "aud-03",
      actorId: "user-admin-01",
      actorRole: "admin",
      action: "submission.anomaly_flagged",
      entityType: "submission",
      entityId: "sub-09",
      metadata: { reason: "Sudden 42,000 view spike within 90 minutes" },
      createdAt: daysAgo(1),
    },
  ];

  const campaignReportLinks: CampaignReportLink[] = [
    {
      id: "rlink-01",
      campaignId: "camp-01",
      token: "demo-report-static-horizon",
      createdBy: "user-adv-01",
      isRevoked: false,
      expiresAt: daysAhead(30),
      createdAt: daysAgo(3),
    },
  ];

  const demoCredentials: Record<string, string> = {
    "creator@amplify.demo": "DemoCreator123!",
    "advertiser@amplify.demo": "DemoAdvertiser123!",
    "admin@amplify.demo": "DemoAdmin123!",
  };

  return {
    profiles,
    userRoles,
    organizations,
    organizationMemberships,
    socialAccounts,
    campaigns,
    campaignAssets,
    campaignRequirements,
    campaignBudgets,
    campaignParticipants,
    submissions,
    submissionReviews,
    performanceSnapshots,
    rewardCalculations,
    ledgerEntries,
    paymentTransactions,
    payoutRequests,
    refunds,
    notifications,
    supportTickets,
    auditLogs,
    campaignReportLinks,
    platformSettings: {
      platformFeeBps: 2000,
      minPayoutCents: 2500,
      livePaymentsEnabled: false,
      updatedBy: "user-admin-01",
      updatedAt: daysAgo(10),
    },
    demoCredentials,
  };
}
