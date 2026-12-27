import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/repository";
import { isDemoModeAllowed, isSupabaseConfigured, isYouTubeConfigured } from "@/lib/supabase/config";
import { DemoEnvironmentBanner } from "@/components/shared/demo-banner";
import { DashboardShell, type NavItem } from "@/components/shared/dashboard-shell";

const ADMIN_NAV: NavItem[] = [
  { label: "Platform Overview", href: "/admin?tab=overview", icon: "overview" },
  { label: "Campaign Approval", href: "/admin?tab=campaigns", icon: "campaigns" },
  { label: "Submissions & Risk", href: "/admin?tab=submissions", icon: "submissions" },
  { label: "Users & Orgs", href: "/admin?tab=users", icon: "users" },
  { label: "Finance & Payouts", href: "/admin?tab=finance", icon: "earnings" },
  { label: "Tickets & Commission", href: "/admin?tab=settings", icon: "settings" },
  { label: "Audit Logs", href: "/admin?tab=audit", icon: "admin" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/auth/sign-in?next=/admin");
  }
  if (!user.roles.includes("admin")) {
    redirect(user.activeRole === "advertiser" ? "/advertiser" : "/creator");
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
        navItems={ADMIN_NAV}
        workspaceLabel="Admin Operations"
        notifications={notifications}
        demoModeAllowed={isDemoModeAllowed()}
      >
        {children}
      </DashboardShell>
    </div>
  );
}
