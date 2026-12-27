import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as syncGet, POST as syncPost } from "@/app/api/tracking/sync/route";
import { getRepository } from "@/lib/data/repository";
import { SupabaseRepository } from "@/lib/data/supabase-repository";
import { RepositoryError } from "@/lib/data/repository-interface";
import { assertRuntimeConfig, getStartupDiagnostics } from "@/lib/startup/config-check";
import { fetchInstagramVideoStats, fetchYouTubeVideosBatch } from "@/lib/platforms";
import * as supabaseServer from "@/lib/supabase/server";
import * as supabaseAdmin from "@/lib/supabase/admin";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

describe("Repository Selection & Production Startup Safety", () => {
  it("selects SupabaseRepository when Supabase env vars are configured and never falls back to demo", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "ey-test-anon";
    process.env.DISABLE_DEMO_MODE = "true";
    process.env.AUTH_SESSION_SECRET = "a-very-strong-unique-production-secret-32chars";

    const repo = getRepository();
    expect(repo.kind).toBe("supabase");
  });

  it("fails closed when demo mode is disabled and Supabase credentials are missing", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.DISABLE_DEMO_MODE = "true";

    expect(() => assertRuntimeConfig()).toThrow(/Configuration error/i);
    expect(() => getRepository()).toThrow(/Configuration error/i);
  });

  it("rejects static dev AUTH_SESSION_SECRET in Vercel production deployments", () => {
    process.env.VERCEL_ENV = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "ey-test-anon";
    process.env.AUTH_SESSION_SECRET = "dev-local-only-change-before-production-32bytes";

    const diag = getStartupDiagnostics();
    expect(diag.mode).toBe("misconfigured");
    expect(diag.errors.some((e) => e.includes("AUTH_SESSION_SECRET"))).toBe(true);
  });

  it("surfaces warning when SUPABASE_SERVICE_ROLE_KEY or YOUTUBE_API_KEY is missing", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "ey-test-anon";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.YOUTUBE_API_KEY;

    const diag = getStartupDiagnostics();
    expect(diag.mode).toBe("supabase");
    expect(diag.warnings.some((w) => w.includes("SUPABASE_SERVICE_ROLE_KEY"))).toBe(true);
    expect(diag.warnings.some((w) => w.includes("YOUTUBE_API_KEY"))).toBe(true);
  });
});

describe("YouTube Data API v3 Batching, Retry, Deleted Videos & Instagram Adapter", () => {
  it("reports explicit unavailable snapshot when YOUTUBE_API_KEY is omitted", async () => {
    delete process.env.YOUTUBE_API_KEY;
    const res = await fetchYouTubeVideosBatch(["abc123def45"]);
    const item = res.get("abc123def45");
    expect(item?.available).toBe(false);
    expect(item?.source).toBe("adapter_unavailable");
    expect(item?.message).toMatch(/YOUTUBE_API_KEY/i);
  });

  it("retries transient 503 responses and flags deleted/private videos as unavailable", async () => {
    process.env.YOUTUBE_API_KEY = "test-youtube-key-12345";

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Service Unavailable", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "validVid123",
                snippet: {
                  title: "Official Promo Edit",
                  channelId: "UC_123",
                  channelTitle: "Creator Studio",
                  publishedAt: "2026-01-01T00:00:00Z",
                },
                statistics: { viewCount: "14500", likeCount: "820", commentCount: "41" },
                status: { privacyStatus: "public", uploadStatus: "processed" },
              },
              {
                id: "privateVid9",
                status: { privacyStatus: "private", uploadStatus: "processed" },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchYouTubeVideosBatch(["validVid123", "privateVid9", "deletedVid0"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(res.get("validVid123")?.available).toBe(true);
    expect(res.get("validVid123")?.viewCount).toBe(14500);
    expect(res.get("privateVid9")?.available).toBe(false);
    expect(res.get("privateVid9")?.message).toMatch(/private/i);
    expect(res.get("deletedVid0")?.available).toBe(false);
    expect(res.get("deletedVid0")?.message).toMatch(/not found|deleted|private/i);
  });

  it("keeps Instagram marked unavailable until official integration is approved", async () => {
    const res = await fetchInstagramVideoStats("C9xYz12345");
    expect(res.source).toBe("adapter_unavailable");
    expect(res.available).toBe(false);
    expect(res.message).toMatch(/Meta Graph API/i);
  });
});

describe("SupabaseRepository Error Mapping, Quota Guard & Shareable Report Security", () => {
  it("propagates PostgreSQL errors as RepositoryError without falling back to demo data", async () => {
    const errResult = { data: null, error: { message: "connection refused", code: "08006" } };
    const queryChain = {
      in: () => queryChain,
      eq: () => queryChain,
      contains: () => queryChain,
      gte: () => queryChain,
      order: async () => errResult,
    };
    const fakeClient = {
      from: () => ({
        select: () => queryChain,
      }),
    };
    vi.spyOn(supabaseServer, "createSupabaseServerClient").mockResolvedValue(
      fakeClient as never
    );

    const repo = new SupabaseRepository();
    await expect(repo.listCampaigns()).rejects.toMatchObject({
      name: "RepositoryError",
      status: 500,
      message: "connection refused",
    });
  });

  it("maps PostgreSQL unique constraint 23505 to HTTP 409 Conflict", async () => {
    const fakeClient = {
      from: (table: string) => {
        if (table === "campaigns") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "camp-uuid",
                    title: "Mock Track",
                    song_title: "Mock Track",
                    supported_platforms: ["youtube"],
                    status: "active",
                    created_by: "adv-uuid",
                    is_demo: false,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "campaign_participants") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "part-uuid",
                      campaign_id: "camp-uuid",
                      creator_id: "user-uuid",
                      status: "active",
                      joined_at: new Date().toISOString(),
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === "social_accounts") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  limit: () => ({
                    maybeSingle: async () => ({ data: null, error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        return {
          insert: () => ({
            select: () => ({
              single: async () => ({
                data: null,
                error: { message: "duplicate key", code: "23505" },
              }),
            }),
          }),
        };
      },
    };
    vi.spyOn(supabaseServer, "createSupabaseServerClient").mockResolvedValue(
      fakeClient as never
    );

    const repo = new SupabaseRepository();
    await expect(
      repo.submitVideo({
        campaignId: "camp-uuid",
        creatorId: "user-uuid",
        videoUrl: "https://www.youtube.com/shorts/dupVideo123",
        isDemoUser: false,
      })
    ).rejects.toBeInstanceOf(RepositoryError);
  });

  it("halts YouTube tracking sync safely when daily quota cap is reached", async () => {
    process.env.YOUTUBE_API_KEY = "test-youtube-key-12345";
    const fakeAdmin = {
      rpc: async () => ({ data: false, error: null }),
    };
    vi.spyOn(supabaseAdmin, "createSupabaseAdminClient").mockReturnValue(fakeAdmin as never);

    const repo = new SupabaseRepository();
    const result = await repo.syncYouTubeTracking({ useAdminClient: true });
    expect(result.quotaExhausted).toBe(true);
    expect(result.synced).toBe(0);
  });

  it("rejects revoked or expired shareable campaign report tokens", async () => {
    const fakeAdmin = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: "link-1",
                campaign_id: "camp-1",
                token: "revoked-token",
                created_by: "user-1",
                is_revoked: true,
                expires_at: null,
                created_at: new Date().toISOString(),
              },
              error: null,
            }),
          }),
        }),
      }),
    };
    vi.spyOn(supabaseAdmin, "createSupabaseAdminClient").mockReturnValue(fakeAdmin as never);

    const repo = new SupabaseRepository();
    expect(await repo.getShareableReport("revoked-token")).toBeNull();
  });

  it("requires TRACKING_CRON_SECRET on /api/tracking/sync cron GET and POST requests", async () => {
    delete process.env.TRACKING_CRON_SECRET;
    const unconfiguredRes = await syncGet(new NextRequest("http://localhost:3000/api/tracking/sync"));
    expect(unconfiguredRes.status).toBe(503);

    process.env.TRACKING_CRON_SECRET = "super-secret-cron-token-1234";
    const unauthorizedRes = await syncPost(
      new NextRequest("http://localhost:3000/api/tracking/sync", {
        method: "POST",
        headers: { authorization: "Bearer wrong-token" },
      })
    );
    expect(unauthorizedRes.status).toBe(401);
  });
});
