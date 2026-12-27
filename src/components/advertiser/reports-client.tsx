"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Download, Link2, Trash2 } from "lucide-react";
import type { CampaignReportLink, CampaignWithDetails } from "@/types/domain";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";

export function AdvertiserReportsClient({
  campaigns,
  reportLinks,
}: {
  campaigns: CampaignWithDetails[];
  reportLinks: CampaignReportLink[];
}) {
  const router = useRouter();
  const [selectedCampaignId, setSelectedCampaignId] = React.useState(campaigns[0]?.id ?? "");
  const [creating, setCreating] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const campMap = Object.fromEntries(campaigns.map((c) => [c.id, c]));

  const handleCreate = async () => {
    if (!selectedCampaignId) return;
    setCreating(true);
    try {
      await fetch(`/api/campaigns/${selectedCampaignId}/report-link`, { method: "POST" });
      router.refresh();
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (campaignId: string, linkId: string) => {
    await fetch(`/api/campaigns/${campaignId}/report-link?linkId=${encodeURIComponent(linkId)}`, {
      method: "DELETE",
    });
    router.refresh();
  };

  const handleCopy = async (token: string, id: string) => {
    const url = `${window.location.origin}/reports/${token}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Generate Shareable Campaign Report Link</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-3">
          <Select
            value={selectedCampaignId}
            onChange={(e) => setSelectedCampaignId(e.target.value)}
            className="flex-1"
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
          <Button
            variant="primaryGreen"
            disabled={!selectedCampaignId || creating}
            onClick={handleCreate}
          >
            <Link2 className="h-3.5 w-3.5" />
            {creating ? "Creating..." : "Create report link"}
          </Button>
          {selectedCampaignId && (
            <Button asChild variant="outline">
              <a href={`/api/campaigns/${selectedCampaignId}/export`}>
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </a>
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active &amp; Revoked Report Links</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[#E2E5DF]">
          {reportLinks.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B7069]">
              No shareable links generated yet.
            </p>
          ) : (
            reportLinks.map((link) => {
              const camp = campMap[link.campaignId];
              return (
                <div
                  key={link.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#141713]">
                        {camp?.title ?? link.campaignId}
                      </span>
                      <Badge variant={link.isRevoked ? "error" : "success"}>
                        {link.isRevoked ? "Revoked" : "Active"}
                      </Badge>
                    </div>
                    <div className="font-mono text-[11px] text-[#6B7069] truncate">
                      /reports/{link.token} · Created {formatDateTime(link.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!link.isRevoked && (
                      <>
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/reports/${link.token}`} target="_blank">
                            Open
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCopy(link.token, link.id)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {copiedId === link.id ? "Copied" : "Copy"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleRevoke(link.campaignId, link.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Revoke
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
