"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink } from "lucide-react";
import type { SocialAccount, SocialPlatform } from "@/types/domain";
import { formatCompactNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

export function ConnectedAccountsClient({ accounts }: { accounts: SocialAccount[] }) {
  const router = useRouter();
  const [platform, setPlatform] = React.useState<SocialPlatform>("youtube");
  const [handle, setHandle] = React.useState("");
  const [profileUrl, setProfileUrl] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/social-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, handle, profileUrl }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not connect channel");
      } else {
        setHandle("");
        setProfileUrl("");
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (accountId: string) => {
    await fetch("/api/social-accounts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId }),
    });
    router.refresh();
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle>Connect a Social Channel</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleConnect} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="soc-plat" className="text-xs font-medium">
                Platform
              </label>
              <Select
                id="soc-plat"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
              >
                <option value="youtube">YouTube</option>
                <option value="instagram">Instagram</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="soc-handle" className="text-xs font-medium">
                Handle
              </label>
              <Input
                id="soc-handle"
                required
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@channelhandle"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="soc-url" className="text-xs font-medium">
                Channel / Profile URL
              </label>
              <Input
                id="soc-url"
                type="url"
                required
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://youtube.com/@channelhandle"
              />
            </div>

            {error && (
              <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
                {error}
              </div>
            )}

            <Button type="submit" variant="primaryGreen" className="w-full" disabled={loading}>
              {loading ? "Connecting..." : "Add channel"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-7 space-y-3">
        {accounts.length === 0 ? (
          <Card className="p-8 text-center text-xs text-[#6B7069]">
            No social accounts connected yet. Add your YouTube or Instagram channel to verify ownership.
          </Card>
        ) : (
          accounts.map((acc) => (
            <Card key={acc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#244D37]">
                    {acc.platform}
                  </span>
                  <span className="text-sm font-semibold text-[#141713]">{acc.handle}</span>
                  {acc.isVerified ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </Badge>
                  ) : (
                    <Badge variant="warning">Pending Verification</Badge>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-[#6B7069]">
                  <a
                    href={acc.profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#141713]"
                  >
                    {acc.profileUrl} <ExternalLink className="h-3 w-3" />
                  </a>
                  {acc.followerCount > 0 && (
                    <span>· {formatCompactNumber(acc.followerCount)} followers</span>
                  )}
                </div>
                {!acc.isVerified && acc.verificationCode && (
                  <div className="text-[11px] text-[#494E48]">
                    Place code <code className="font-mono font-semibold">{acc.verificationCode}</code> in your channel bio, then verify.
                  </div>
                )}
              </div>

              {!acc.isVerified && (
                <Button size="sm" variant="outline" onClick={() => handleVerify(acc.id)}>
                  Confirm bio code
                </Button>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
