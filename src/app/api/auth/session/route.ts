import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { isSupabaseConfigured, isYouTubeConfigured } from "@/lib/supabase/config";

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({
    user,
    capabilities: {
      supabaseConfigured: isSupabaseConfigured(),
      youtubeConfigured: isYouTubeConfigured(),
    },
  });
}
