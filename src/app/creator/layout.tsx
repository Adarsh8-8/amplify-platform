import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { isDemoModeAllowed, isSupabaseConfigured, isYouTubeConfigured } from "@/lib/supabase/config";
import { DemoEnvironmentBanner } from "@/components/shared/demo-banner";
import { DashboardShell, type NavItem } from "@/components/shared/dashboard-shell";

const CREATOR_NAV: NavItem[] = [
  { label: "Overview", href: "/creator", icon: "overview" },
  { label: "Discover Campaigns", href: "/creator/discover", icon: "discover" },
  { label: "My Campaigns", href: "/creator/campaigns", icon: "campaigns" },
  { label: "Submissions", href: "/creator/submissions", icon: "submissions" },
  { label: "Analytics", href: "/creator/analytics", icon: "analytics" },
  { label: "Earnings", href: "/creator/earnings", icon: "earnings" },
  { label: "Withdrawals", href: "/creator/withdrawals", icon: "withdrawals" },
  { label: "Connected Accounts", href: "/creator/accounts", icon: "accounts" },
  { label: "Notifications", href: "/creator/notifications", icon: "notifications" },
  { label: "Settings", href: "/creator/settings", icon: "settings" },
  { label: "Help Center", href: "/creator/help", icon: "help" },
];

export default async function CreatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/auth/sign-in?next=/creator");
  }
  if (!user.roles.includes("creator") && !user.roles.includes("admin")) {
    redirect(user.activeRole === "advertiser" ? "/advertiser" : "/");
  }

  const repo = getRepository();
  const notifications = await repo.listNotifications(user.id);

  return (
    <div className="min-h-screen flex flex-col">
      <DemoEnvironmentBanner
        supabaseConfigured={isSupabaseConfigured()}
        youtubeConfigured={isYouTubeConfigured()}
      />
      <DashboardShell
        user={user}
        navItems={CREATOR_NAV}
        workspaceLabel="Creator Studio"
        notifications={notifications}
        demoModeAllowed={isDemoModeAllowed()}
      >
        {children}
      </DashboardShell>
    </div>
  );
}
