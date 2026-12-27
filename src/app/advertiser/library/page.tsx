import Image from "next/image";
import { Download } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { AudioPreviewPlayer } from "@/components/shared/audio-player";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdvertiserLibraryPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const data = await repo.getAdvertiserDashboard(user.id);

  const assetRows = data.campaigns.flatMap((camp) =>
    camp.assets.map((asset) => ({ camp, asset }))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Content Library</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Authorized audio masters, preview stems, and cover artwork attached to your organization&apos;s campaigns.
        </p>
      </div>

      {assetRows.length === 0 ? (
        <Card className="p-10 text-center text-xs text-[#6B7069]">
          No campaign assets available yet.
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {assetRows.map(({ camp, asset }) => (
            <Card key={asset.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Image
                    src={camp.coverArtworkUrl}
                    alt={camp.title}
                    width={48}
                    height={48}
                    className="h-12 w-12 rounded-[6px] border border-[#E2E5DF] object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#141713] truncate">{asset.title}</div>
                    <div className="text-[11px] text-[#6B7069] truncate">
                      {camp.title} · {asset.mimeType}
                    </div>
                  </div>
                </div>
                <Badge variant="neutral">{asset.assetType.replace("_", " ")}</Badge>
              </div>

              {asset.mimeType.startsWith("audio/") ? (
                <AudioPreviewPlayer src={asset.fileUrl} compact />
              ) : null}

              <div className="flex justify-end">
                <Button asChild size="sm" variant="outline">
                  <a href={asset.fileUrl} download>
                    <Download className="h-3.5 w-3.5" />
                    Download asset
                  </a>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
