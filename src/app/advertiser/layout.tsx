import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { isDemoModeAllowed, isSupabaseConfigured, isYouTubeConfigured } from "@/lib/supabase/config";
import { DemoEnvironmentBanner } from "@/components/shared/demo-banner";
import { DashboardShell, type NavItem } from "@/components/shared/dashboard-shell";

const ADVERTISER_NAV: NavItem[] = [
  { label: "Overview", href: "/advertiser", icon: "overview" },
  { label: "My Campaigns", href: "/advertiser/campaigns", icon: "campaigns" },
  { label: "Create Campaign", href: "/advertiser/campaigns/new", icon: "create" },
  { label: "Content Library", href: "/advertiser/library", icon: "library" },
  { label: "Submissions", href: "/advertiser/submissions", icon: "submissions" },
  { label: "Campaign Analytics", href: "/advertiser/analytics", icon: "analytics" },
  { label: "Billing", href: "/advertiser/billing", icon: "billing" },
  { label: "Reports", href: "/advertiser/reports", icon: "reports" },
  { label: "Settings", href: "/advertiser/settings", icon: "settings" },
];

export default async function AdvertiserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/auth/sign-in?next=/advertiser");
  }
  if (!user.roles.includes("advertiser") && !user.roles.includes("admin")) {
    redirect(user.activeRole === "creator" ? "/creator" : "/");
  }

  const repo = getRepository();
  const [org, notifications] = await Promise.all([
    repo.getOrganizationForUser(user.id),
    repo.listNotifications(user.id),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <DemoEnvironmentBanner
        supabaseConfigured={isSupabaseConfigured()}
        youtubeConfigured={isYouTubeConfigured()}
      />
      <DashboardShell
        user={user}
        navItems={ADVERTISER_NAV}
        workspaceLabel={org?.name || "Advertiser Console"}
        notifications={notifications}
        demoModeAllowed={isDemoModeAllowed()}
      >
        {children}
      </DashboardShell>
    </div>
  );
}
