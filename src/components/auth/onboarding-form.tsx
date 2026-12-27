"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CONTENT_CATEGORIES, type OrgType, type SessionUser } from "@/types/domain";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function OnboardingForm({ user }: { user: SessionUser }) {
  const router = useRouter();
  const isAdvertiser = user.activeRole === "advertiser";

  const [displayName, setDisplayName] = React.useState(user.displayName);
  const [countryCode, setCountryCode] = React.useState("US");

  // Creator fields
  const [bio, setBio] = React.useState("");
  const [selectedCategories, setSelectedCategories] = React.useState<string[]>(["Music"]);
  const [socialPlatform, setSocialPlatform] = React.useState<"youtube" | "instagram">("youtube");
  const [socialHandle, setSocialHandle] = React.useState("");
  const [socialProfileUrl, setSocialProfileUrl] = React.useState("");

  // Advertiser fields
  const [organizationName, setOrganizationName] = React.useState("");
  const [organizationType, setOrganizationType] = React.useState<OrgType>("independent_artist");
  const [websiteUrl, setWebsiteUrl] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState(user.email);
  const [contactPhone, setContactPhone] = React.useState("");

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat].slice(0, 6)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const payload = isAdvertiser
      ? {
          displayName,
          organizationName,
          organizationType,
          websiteUrl,
          contactEmail,
          contactPhone,
          countryCode,
        }
      : {
          displayName,
          bio,
          countryCode,
          preferredCategories: selectedCategories,
          socialPlatform,
          socialHandle,
          socialProfileUrl,
        };

    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error || "Failed to save onboarding profile");
      } else {
        router.push(data.redirectTo || (isAdvertiser ? "/advertiser" : "/creator"));
        router.refresh();
      }
    } catch {
      setError("Network error saving profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="onb-name" className="text-xs font-medium text-[#141713]">
            Display Name
          </label>
          <Input
            id="onb-name"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="onb-country" className="text-xs font-medium text-[#141713]">
            Country
          </label>
          <Select
            id="onb-country"
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
          >
            <option value="US">United States (US)</option>
            <option value="GB">United Kingdom (GB)</option>
            <option value="CA">Canada (CA)</option>
            <option value="DE">Germany (DE)</option>
            <option value="AU">Australia (AU)</option>
            <option value="IN">India (IN)</option>
          </Select>
        </div>
      </div>

      {isAdvertiser ? (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="onb-org-name" className="text-xs font-medium text-[#141713]">
                Artist, Label, or Agency Name
              </label>
              <Input
                id="onb-org-name"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Monogram Audio"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="onb-org-type" className="text-xs font-medium text-[#141713]">
                Organization Type
              </label>
              <Select
                id="onb-org-type"
                value={organizationType}
                onChange={(e) => setOrganizationType(e.target.value as OrgType)}
              >
                <option value="independent_artist">Independent Artist</option>
                <option value="record_label">Record Label</option>
                <option value="marketing_agency">Music Marketing Agency</option>
                <option value="brand">Brand / Advertiser</option>
              </Select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="onb-contact-email" className="text-xs font-medium text-[#141713]">
                Business Contact Email
              </label>
              <Input
                id="onb-contact-email"
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="onb-phone" className="text-xs font-medium text-[#141713]">
                Business Phone (optional)
              </label>
              <Input
                id="onb-phone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+1 (212) 555-0140"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="onb-website" className="text-xs font-medium text-[#141713]">
              Official Website (optional)
            </label>
            <Input
              id="onb-website"
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://yourlabel.com"
            />
          </div>
        </>
      ) : (
        <>
          <div className="space-y-1.5">
            <label htmlFor="onb-bio" className="text-xs font-medium text-[#141713]">
              Editing Focus &amp; Bio
            </label>
            <Textarea
              id="onb-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Describe your editing style, pacing, and typical short-form format..."
            />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#141713]">
              Content Categories (select up to 6)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CONTENT_CATEGORIES.map((cat) => {
                const active = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={cn(
                      "rounded-[5px] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-[#244D37] bg-[#244D37] text-[#C7F36B]"
                        : "border-[#E2E5DF] bg-white text-[#494E48] hover:bg-[#F1F3EE]"
                    )}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-4 space-y-3">
            <div className="text-xs font-semibold text-[#141713]">Primary Social Channel</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="onb-plat" className="text-[11px] font-medium text-[#494E48]">
                  Platform
                </label>
                <Select
                  id="onb-plat"
                  value={socialPlatform}
                  onChange={(e) => setSocialPlatform(e.target.value as "youtube" | "instagram")}
                >
                  <option value="youtube">YouTube Shorts</option>
                  <option value="instagram">Instagram Reels</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label htmlFor="onb-handle" className="text-[11px] font-medium text-[#494E48]">
                  Channel Handle
                </label>
                <Input
                  id="onb-handle"
                  required
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  placeholder="@yourhandle"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="onb-url" className="text-[11px] font-medium text-[#494E48]">
                Profile URL
              </label>
              <Input
                id="onb-url"
                type="url"
                required
                value={socialProfileUrl}
                onChange={(e) => setSocialProfileUrl(e.target.value)}
                placeholder="https://youtube.com/@yourhandle"
              />
            </div>
          </div>
        </>
      )}

      {error && (
        <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
          {error}
        </div>
      )}

      <Button type="submit" variant="accent" className="w-full" disabled={loading}>
        {loading ? "Saving..." : "Complete onboarding"}
      </Button>
    </form>
  );
}
