import type { SocialPlatform } from "@/types/domain";
import { isYouTubeConfigured } from "@/lib/supabase/config";

export interface ParsedVideoUrl {
  platform: SocialPlatform;
  videoId: string;
  normalizedUrl: string;
}

export interface PlatformVideoSnapshot {
  platform: SocialPlatform;
  videoId: string;
  available: boolean;
  title: string | null;
  channelId: string | null;
  channelTitle: string | null;
  publishedAt: string | null;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  source: "youtube_data_api_v3" | "adapter_unavailable";
  message?: string;
}

/**
 * Parses and normalizes official YouTube (watch, shorts, youtu.be) and Instagram (reel, p, tv) URLs.
 */
export function parseSocialVideoUrl(rawUrl: string): ParsedVideoUrl | null {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be") {
    let videoId: string | null = null;
    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] ?? null;
    } else if (url.pathname.startsWith("/shorts/")) {
      videoId = url.pathname.split("/")[2] ?? null;
    } else if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    }

    if (videoId && /^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return {
        platform: "youtube",
        videoId,
        normalizedUrl: `https://www.youtube.com/watch?v=${videoId}`,
      };
    }
    return null;
  }

  if (host === "instagram.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && ["reel", "reels", "p", "tv"].includes(parts[0])) {
      const code = parts[1];
      if (/^[A-Za-z0-9_-]{5,30}$/.test(code)) {
        return {
          platform: "instagram",
          videoId: code,
          normalizedUrl: `https://www.instagram.com/reel/${code}/`,
        };
      }
    }
    return null;
  }

  return null;
}

interface YouTubeApiVideoItem {
  id?: string;
  snippet?: { title?: string; channelId?: string; channelTitle?: string; publishedAt?: string };
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  status?: { privacyStatus?: string; uploadStatus?: string };
}

/**
 * Batch-fetches up to 50 YouTube videos in a single YouTube Data API v3 request (1 quota unit per call)
 * with retry/backoff, availability verification, and explicit missing-credential reporting.
 */
export async function fetchYouTubeVideosBatch(
  videoIds: string[]
): Promise<Map<string, PlatformVideoSnapshot>> {
  const results = new Map<string, PlatformVideoSnapshot>();
  const uniqueIds = Array.from(new Set(videoIds.filter(Boolean))).slice(0, 50);

  if (uniqueIds.length === 0) return results;

  if (!isYouTubeConfigured()) {
    for (const id of uniqueIds) {
      results.set(id, {
        platform: "youtube",
        videoId: id,
        available: false,
        title: null,
        channelId: null,
        channelTitle: null,
        publishedAt: null,
        viewCount: 0,
        likeCount: 0,
        commentCount: 0,
        source: "adapter_unavailable",
        message:
          "YOUTUBE_API_KEY is not configured. Live YouTube Data API v3 stats require a valid Google Cloud YouTube Data API key.",
      });
    }
    return results;
  }

  const apiKey = process.env.YOUTUBE_API_KEY!;
  const endpoint = new URL("https://www.googleapis.com/youtube/v3/videos");
  endpoint.searchParams.set("part", "snippet,statistics,status");
  endpoint.searchParams.set("id", uniqueIds.join(","));
  endpoint.searchParams.set("key", apiKey);

  let lastError = "Unknown YouTube API failure";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(endpoint.toString(), {
        method: "GET",
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timer);

      if (res.status === 429 || res.status >= 500) {
        lastError = `YouTube API temporary status ${res.status}`;
        await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
        continue;
      }

      if (!res.ok) {
        lastError = `YouTube API returned HTTP ${res.status}`;
        break;
      }

      const payload = (await res.json()) as { items?: YouTubeApiVideoItem[] };
      const byId = new Map<string, YouTubeApiVideoItem>();
      for (const item of payload.items ?? []) {
        if (item.id) byId.set(item.id, item);
      }

      for (const id of uniqueIds) {
        const item = byId.get(id);
        if (!item) {
          results.set(id, {
            platform: "youtube",
            videoId: id,
            available: false,
            title: null,
            channelId: null,
            channelTitle: null,
            publishedAt: null,
            viewCount: 0,
            likeCount: 0,
            commentCount: 0,
            source: "youtube_data_api_v3",
            message: "Video not found, deleted, or set to private on YouTube.",
          });
          continue;
        }

        const isPublic = item.status?.privacyStatus === "public";
        results.set(id, {
          platform: "youtube",
          videoId: id,
          available: isPublic,
          title: item.snippet?.title ?? null,
          channelId: item.snippet?.channelId ?? null,
          channelTitle: item.snippet?.channelTitle ?? null,
          publishedAt: item.snippet?.publishedAt ?? null,
          viewCount: Number(item.statistics?.viewCount ?? 0),
          likeCount: Number(item.statistics?.likeCount ?? 0),
          commentCount: Number(item.statistics?.commentCount ?? 0),
          source: "youtube_data_api_v3",
          message: isPublic ? undefined : `Video privacy status is ${item.status?.privacyStatus ?? "restricted"}.`,
        });
      }
      return results;
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Network error contacting YouTube Data API";
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
  }

  for (const id of uniqueIds) {
    results.set(id, {
      platform: "youtube",
      videoId: id,
      available: false,
      title: null,
      channelId: null,
      channelTitle: null,
      publishedAt: null,
      viewCount: 0,
      likeCount: 0,
      commentCount: 0,
      source: "adapter_unavailable",
      message: lastError,
    });
  }
  return results;
}

export async function fetchYouTubeVideoStats(videoId: string): Promise<PlatformVideoSnapshot> {
  const map = await fetchYouTubeVideosBatch([videoId]);
  return (
    map.get(videoId) ?? {
      platform: "youtube",
      videoId,
      available: false,
      title: null,
      channelId: null,
      channelTitle: null,
      publishedAt: null,
      viewCount: 0,
      likeCount: 0,
      commentCount: 0,
      source: "adapter_unavailable",
      message: "No YouTube data returned.",
    }
  );
}

/**
 * Instagram Graph / Reels adapter stub.
 * Explicitly reports adapter unavailability until official Meta Graph OAuth credentials are configured.
 */
export async function fetchInstagramVideoStats(videoId: string): Promise<PlatformVideoSnapshot> {
  return {
    platform: "instagram",
    videoId,
    available: false,
    title: null,
    channelId: null,
    channelTitle: null,
    publishedAt: null,
    viewCount: 0,
    likeCount: 0,
    commentCount: 0,
    source: "adapter_unavailable",
    message:
      "Instagram Insights requires Meta Graph API Business/Creator OAuth approval. Submissions are accepted for manual review while Instagram automated polling is pending approval.",
  };
}

export async function fetchPlatformVideoSnapshot(
  platform: SocialPlatform,
  videoId: string
): Promise<PlatformVideoSnapshot> {
  if (platform === "youtube") {
    return fetchYouTubeVideoStats(videoId);
  }
  return fetchInstagramVideoStats(videoId);
}
