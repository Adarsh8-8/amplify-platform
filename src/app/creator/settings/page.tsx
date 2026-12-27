import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { AccountSettingsClient } from "@/components/shared/settings-client";

export const dynamic = "force-dynamic";

export default async function CreatorSettingsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const profile = await repo.getProfile(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Settings</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Manage your creator profile, preferred categories, and privacy controls.
        </p>
      </div>
      {profile ? (
        <AccountSettingsClient profile={profile} showCategories />
      ) : (
        <p className="text-xs text-[#6B7069]">Profile record not found.</p>
      )}
    </div>
  );
}
