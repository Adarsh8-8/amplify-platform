"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CONTENT_CATEGORIES, type Profile } from "@/types/domain";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";

export function AccountSettingsClient({
  profile,
  showCategories = false,
}: {
  profile: Profile;
  showCategories?: boolean;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = React.useState(profile.displayName);
  const [bio, setBio] = React.useState(profile.bio ?? "");
  const [categories, setCategories] = React.useState<string[]>(profile.preferredCategories);
  const [saving, setSaving] = React.useState(false);
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const toggleCat = (cat: string) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          bio,
          preferredCategories: showCategories ? categories : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not update profile");
      } else {
        setSavedMsg("Profile settings saved.");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    const res = await fetch("/api/account", { method: "DELETE" });
    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
          <CardDescription>Update your public creator or organization contact details.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="set-name" className="text-xs font-medium">
                Display Name
              </label>
              <Input
                id="set-name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-bio" className="text-xs font-medium">
                Bio
              </label>
              <Textarea id="set-bio" value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>

            {showCategories && (
              <div className="space-y-2">
                <span className="text-xs font-medium">Preferred Content Categories</span>
                <div className="flex flex-wrap gap-1.5">
                  {CONTENT_CATEGORIES.map((cat) => {
                    const active = categories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCat(cat)}
                        className={cn(
                          "rounded-[5px] border px-2.5 py-1 text-xs font-medium cursor-pointer",
                          active
                            ? "border-[#244D37] bg-[#244D37] text-[#C7F36B]"
                            : "border-[#E2E5DF] bg-white text-[#494E48]"
                        )}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
                {error}
              </div>
            )}
            {savedMsg && (
              <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs text-[#20864D]">
                {savedMsg}
              </div>
            )}

            <Button type="submit" variant="primaryGreen" disabled={saving}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-[#efc2c2]">
        <CardHeader>
          <CardTitle className="text-[#C43D3D]">Privacy &amp; Account Deletion</CardTitle>
          <CardDescription>
            Deactivate your profile and redact personal information while preserving required financial ledger audit trails.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!confirmDelete ? (
            <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
              Delete my account
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#912828]">
                Are you sure? This action immediately redacts your profile and signs you out.
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={deleting}
                  onClick={handleDeleteAccount}
                >
                  {deleting ? "Deleting..." : "Confirm permanent deletion"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
