import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { NotificationsClient } from "@/components/shared/notifications-client";

export const dynamic = "force-dynamic";

export default async function CreatorNotificationsPage() {
  const user = (await getSessionUser())!;
  const repo = getRepository();
  const items = await repo.listNotifications(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Notifications</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Moderation updates, reward approvals, and campaign activity alerts.
        </p>
      </div>
      <NotificationsClient items={items} />
    </div>
  );
}
