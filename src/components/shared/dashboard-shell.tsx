"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Briefcase,
  ChevronRight,
  Compass,
  CreditCard,
  FileCheck,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusSquare,
  Search,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { AppRole, NotificationItem, SessionUser } from "@/types/domain";
import { BrandMark } from "./brand-mark";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export interface NavItem {
  label: string;
  href: string;
  icon:
    | "overview"
    | "discover"
    | "campaigns"
    | "submissions"
    | "analytics"
    | "earnings"
    | "withdrawals"
    | "accounts"
    | "notifications"
    | "settings"
    | "help"
    | "create"
    | "library"
    | "billing"
    | "reports"
    | "admin"
    | "users";
}

const ICONS = {
  overview: LayoutDashboard,
  discover: Compass,
  campaigns: Briefcase,
  submissions: FileCheck,
  analytics: BarChart3,
  earnings: Wallet,
  withdrawals: CreditCard,
  accounts: Link2,
  notifications: Bell,
  settings: Settings,
  help: HelpCircle,
  create: PlusSquare,
  library: FolderKanban,
  billing: CreditCard,
  reports: BarChart3,
  admin: ShieldCheck,
  users: Users,
};

export function DashboardShell({
  user,
  navItems,
  workspaceLabel,
  notifications = [],
  demoModeAllowed = false,
  children,
}: {
  user: SessionUser;
  navItems: NavItem[];
  workspaceLabel: string;
  notifications?: NotificationItem[];
  demoModeAllowed?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(
    notifications.filter((n) => !n.isRead).length
  );

  const segments = pathname.split("/").filter(Boolean);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (user.activeRole === "creator") {
      router.push(`/creator/discover?q=${encodeURIComponent(q)}`);
    } else if (user.activeRole === "advertiser") {
      router.push(`/advertiser/campaigns?q=${encodeURIComponent(q)}`);
    } else {
      router.push(`/admin?q=${encodeURIComponent(q)}`);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/sign-in");
    router.refresh();
  };

  const handleSwitchDemoRole = async (role: AppRole) => {
    await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demoPreset: role }),
    });
    router.push(role === "creator" ? "/creator" : role === "advertiser" ? "/advertiser" : "/admin");
    router.refresh();
  };

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setUnreadCount(0);
    router.refresh();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E2E5DF]">
      <div>
        <div className="flex h-14 items-center justify-between px-4 border-b border-[#E2E5DF]">
          <BrandMark href="/" compact={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#6B7069] hover:bg-[#F1F3EE] hover:text-[#141713] cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#6B7069] hover:bg-[#F1F3EE]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!collapsed && (
          <div className="px-4 py-3 border-b border-[#E2E5DF] bg-[#F8F9F6]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6B7069]">
              Workspace
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#141713] truncate">{workspaceLabel}</span>
              {user.isDemo && <Badge variant="demo">Demo</Badge>}
            </div>
          </div>
        )}

        <nav aria-label="Dashboard navigation" className="p-2.5 space-y-0.5">
          {navItems.map((item) => {
            const Icon = ICONS[item.icon];
            const hasExactNavMatch = navItems.some(
              (other) => other.href.split("?")[0] === pathname
            );
            const itemPath = item.href.split("?")[0];
            const isActive = hasExactNavMatch
              ? itemPath === pathname &&
                (!item.href.includes("?") ||
                  (typeof window === "undefined" ? false : false))
              : itemPath === `/${segments[0]}`
                ? pathname === itemPath
                : pathname === itemPath || pathname.startsWith(`${itemPath}/`);
            const activeFinal =
              navItems.some((other) => other.href === pathname)
                ? item.href === pathname
                : isActive;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[13px] font-medium transition-colors duration-150",
                  activeFinal
                    ? "bg-[#141713] text-[#F8F9F6]"
                    : "text-[#494E48] hover:bg-[#F1F3EE] hover:text-[#141713]"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    activeFinal ? "text-[#C7F36B]" : "text-[#6B7069]"
                  )}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E2E5DF] p-3 space-y-2">
        {!collapsed && user.mode === "demo" && demoModeAllowed && (
          <div className="rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7069] mb-1.5">
              Demo Role Switcher
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(["creator", "advertiser", "admin"] as AppRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleSwitchDemoRole(role)}
                  className={cn(
                    "rounded-[4px] px-1.5 py-1 text-[11px] font-medium capitalize transition-colors cursor-pointer",
                    user.activeRole === role
                      ? "bg-[#244D37] text-[#C7F36B]"
                      : "bg-white border border-[#E2E5DF] text-[#494E48] hover:bg-[#F1F3EE]"
                  )}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[#141713]">{user.displayName}</div>
              <div className="truncate text-[11px] text-[#6B7069]">{user.email}</div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E2E5DF] bg-white text-[#6B7069] hover:bg-[#F1F3EE] hover:text-[#141713] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9F6] text-[#141713] overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200",
          collapsed ? "w-[68px]" : "w-[248px]"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#101410]/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E2E5DF] bg-white/95 backdrop-blur-sm px-4 lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E2E5DF] bg-white text-[#141713]"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#6B7069] truncate">
              <Link href="/" className="hover:text-[#141713]">
                Home
              </Link>
              {segments.map((seg, idx) => (
                <React.Fragment key={`${seg}-${idx}`}>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9CA199]" />
                  <span
                    className={cn(
                      "capitalize truncate",
                      idx === segments.length - 1 ? "font-semibold text-[#141713]" : ""
                    )}
                  >
                    {seg.replace(/-/g, " ")}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <form onSubmit={handleSearchSubmit} className="hidden sm:flex items-center relative">
              <Search className="h-3.5 w-3.5 text-[#6B7069] absolute left-2.5 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campaigns..."
                className="h-8 w-48 md:w-64 rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] pl-8 pr-3 text-xs text-[#141713] placeholder:text-[#8E938B] focus:outline-none focus:ring-2 focus:ring-[#244D37]"
              />
            </form>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E2E5DF] bg-white text-[#494E48] hover:bg-[#F1F3EE] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#244D37] px-1 text-[10px] font-bold text-[#C7F36B]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-[10px] border border-[#E2E5DF] bg-white shadow-lg p-3 z-40">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E2E5DF]">
                    <span className="text-xs font-semibold text-[#141713]">Notifications</span>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-medium text-[#244D37] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#6B7069]">No notifications yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.slice(0, 6).map((n) => (
                        <Link
                          key={n.id}
                          href={n.actionUrl || "#"}
                          onClick={() => setNotifOpen(false)}
                          className={cn(
                            "block rounded-[6px] border p-2 text-xs transition-colors",
                            n.isRead
                              ? "border-transparent bg-[#F8F9F6] text-[#6B7069]"
                              : "border-[#E2E5DF] bg-white text-[#141713]"
                          )}
                        >
                          <div className="font-medium">{n.title}</div>
                          <div className="text-[11px] text-[#6B7069] mt-0.5 line-clamp-2">{n.body}</div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              href={
                user.activeRole === "creator"
                  ? "/creator/settings"
                  : user.activeRole === "advertiser"
                    ? "/advertiser/settings"
                    : "/admin"
              }
              className="inline-flex items-center gap-2 rounded-[6px] border border-[#E2E5DF] bg-white px-2.5 py-1 text-xs font-medium text-[#141713] hover:bg-[#F1F3EE]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-[4px] bg-[#244D37] text-[10px] font-bold text-[#C7F36B]">
                {user.displayName.slice(0, 2).toUpperCase()}
              </span>
              <span className="hidden md:inline max-w-[110px] truncate">{user.displayName}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
