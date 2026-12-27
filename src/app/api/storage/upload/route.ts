import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ARTWORK_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]);
const ASSET_MIME_TYPES = new Set([
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "video/mp4",
  "video/quicktime",
  "application/pdf",
]);

const MAX_ARTWORK_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_ASSET_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!user.roles.includes("advertiser") && !user.roles.includes("admin")) {
    return NextResponse.json(
      { error: "Only advertiser accounts can upload campaign files." },
      { status: 403 }
    );
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Expected multipart/form-data upload" }, { status: 400 });
  }

  const file = formData.get("file");
  const kind = String(formData.get("kind") ?? "artwork");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const isArtwork = kind === "artwork" || kind === "logo";
  const allowedMimes = isArtwork ? ARTWORK_MIME_TYPES : ASSET_MIME_TYPES;
  const maxSize = isArtwork ? MAX_ARTWORK_BYTES : MAX_ASSET_BYTES;

  if (!allowedMimes.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported file type (${file.type}). Allowed: ${Array.from(allowedMimes).join(", ")}` },
      { status: 400 }
    );
  }
  if (file.size > maxSize) {
    return NextResponse.json(
      { error: `File exceeds maximum size (${Math.round(maxSize / 1024 / 1024)} MB).` },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase Storage is not configured in local Demo Mode. Choose a bundled preset asset or configure Supabase Storage credentials.",
      },
      { status: 503 }
    );
  }

  const repo = getRepository();
  const org = await repo.getOrganizationForUser(user.id);
  if (!org) {
    return NextResponse.json(
      { error: "Complete advertiser organization onboarding before uploading files." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase client unavailable" }, { status: 503 });
  }

  const safeExt = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
  const bucket = isArtwork ? "campaign-artwork" : "campaign-assets";
  const storagePath = `${org.id}/${crypto.randomUUID()}.${safeExt}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage.from(bucket).upload(storagePath, buffer, {
    contentType: file.type,
    upsert: false,
  });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  if (isArtwork) {
    const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    return NextResponse.json({
      bucket,
      storagePath,
      url: data.publicUrl,
      mimeType: file.type,
      sizeBytes: file.size,
    });
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from(bucket)
    .createSignedUrl(storagePath, 3600);
  if (signErr || !signed?.signedUrl) {
    return NextResponse.json({ error: "Uploaded asset but failed generating signed URL" }, { status: 500 });
  }

  return NextResponse.json({
    bucket,
    storagePath,
    url: signed.signedUrl,
    mimeType: file.type,
    sizeBytes: file.size,
  });
}
