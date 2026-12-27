"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, ShieldCheck, X } from "lucide-react";
import type {
  AppRole,
  AuditLog,
  CampaignWithDetails,
  LedgerEntry,
  Organization,
  PaymentTransaction,
  PayoutRequest,
  PlatformSettings,
  Profile,
  RefundRecord,
  Submission,
  SupportTicket,
  UserRoleRecord,
} from "@/types/domain";
import { formatCents, formatDate, formatDateTime, formatInteger } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge, CampaignStatusBadge, SubmissionStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";

type AdminTab = "overview" | "campaigns" | "submissions" | "users" | "finance" | "settings" | "audit";

export function AdminConsoleClient({
  initialTab,
  data,
}: {
  initialTab: AdminTab;
  data: {
    profiles: Profile[];
    userRoles: UserRoleRecord[];
    organizations: Organization[];
    campaigns: CampaignWithDetails[];
    submissions: Submission[];
    payoutRequests: PayoutRequest[];
    refunds: RefundRecord[];
    paymentTransactions: PaymentTransaction[];
    ledgerEntries: LedgerEntry[];
    supportTickets: SupportTicket[];
    auditLogs: AuditLog[];
    platformSettings: PlatformSettings;
    summary: {
      totalUsers: number;
      pendingCampaigns: number;
      pendingSubmissions: number;
      suspiciousSubmissions: number;
      pendingOrgs: number;
      openTickets: number;
      totalFundedCents: number;
      totalFeesCents: number;
      totalReservedAndPaidCents: number;
    };
  };
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<AdminTab>(initialTab);
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const pageSize = 8;

  // Confirmation modal state for sensitive financial or destructive actions
  const [confirmState, setConfirmState] = React.useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Commission form state
  const [feePct, setFeePct] = React.useState((data.platformSettings.platformFeeBps / 100).toString());
  const [minPayoutDollars, setMinPayoutDollars] = React.useState(
    (data.platformSettings.minPayoutCents / 100).toString()
  );

  // Refund form state
  const [refundCampaignId, setRefundCampaignId] = React.useState(data.campaigns[0]?.id ?? "");
  const [refundDollars, setRefundDollars] = React.useState("100");
  const [refundReason, setRefundReason] = React.useState("");

  const roleMap = React.useMemo(() => {
    const map = new Map<string, AppRole[]>();
    for (const r of data.userRoles) {
      const existing = map.get(r.userId) ?? [];
      existing.push(r.role);
      map.set(r.userId, existing);
    }
    return map;
  }, [data.userRoles]);

  const runAdminAction = async (payload: Record<string, unknown>, successText: string) => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error || "Action failed");
      } else {
        setStatusMessage(successText);
        router.refresh();
      }
    } finally {
      setBusy(false);
      setConfirmState(null);
    }
  };

  const handleReviewSubmission = async (
    subId: string,
    status: "approved" | "rejected" | "reward_approved",
    flagSuspicious = false
  ) => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/submissions/${subId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          flagSuspicious,
          rejectionReason: status === "rejected" ? "Flagged or rejected by Admin moderation." : undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error || "Review failed");
      } else {
        setStatusMessage(`Submission ${subId} updated to ${status.replace("_", " ")}.`);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; count?: number }> = [
    { id: "overview", label: "Overview" },
    { id: "campaigns", label: "Campaign Approval", count: data.summary.pendingCampaigns },
    { id: "submissions", label: "Submissions & Risk", count: data.summary.suspiciousSubmissions },
    { id: "users", label: "Users & Orgs", count: data.summary.pendingOrgs },
    { id: "finance", label: "Finance & Refunds" },
    { id: "settings", label: "Tickets & Commission", count: data.summary.openTickets },
    { id: "audit", label: "Audit Logs" },
  ];

  const filteredUsers = data.profiles.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return p.displayName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
  });

  const pagedUsers = filteredUsers.slice((page - 1) * pageSize, page * pageSize);
  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E2E5DF] pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setPage(1);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244D37]",
              tab === t.id
                ? "border-[#141713] bg-[#141713] text-[#F8F9F6]"
                : "border-[#E2E5DF] bg-white text-[#494E48] hover:bg-[#F1F3EE]"
            )}
          >
            <span>{t.label}</span>
            {typeof t.count === "number" && t.count > 0 && (
              <span
                className={cn(
                  "rounded-[4px] px-1.5 py-0.2 font-mono text-[10px] font-bold",
                  tab === t.id ? "bg-[#C7F36B] text-[#141713]" : "bg-[#F1F3EE] text-[#141713]"
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {statusMessage && (
        <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-4 py-2.5 text-xs text-[#20864D]">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-4 py-2.5 text-xs text-[#C43D3D]">
          {errorMessage}
        </div>
      )}

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="text-xs text-[#6B7069]">Total Accounts</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {data.summary.totalUsers}
              </div>
              <div className="text-[11px] text-[#6B7069]">{data.organizations.length} organizations</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-[#6B7069]">Pending Campaign Approvals</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#B7791F]">
                {data.summary.pendingCampaigns}
              </div>
              <div className="text-[11px] text-[#6B7069]">Moderation queue</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-[#6B7069]">Suspicious Traffic Flags</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#C43D3D]">
                {data.summary.suspiciousSubmissions}
              </div>
              <div className="text-[11px] text-[#6B7069]">{data.summary.pendingSubmissions} pending reviews</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-[#6B7069]">Platform Commission Pool</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#244D37]">
                {formatCents(data.summary.totalFeesCents)}
              </div>
              <div className="text-[11px] text-[#6B7069]">
                Of {formatCents(data.summary.totalFundedCents)} total funded (demo)
              </div>
            </Card>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Pending Actions Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-3">
                  <span>Campaigns awaiting moderation</span>
                  <Button size="sm" variant="outline" onClick={() => setTab("campaigns")}>
                    Review ({data.summary.pendingCampaigns})
                  </Button>
                </div>
                <div className="flex items-center justify-between rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-3">
                  <span>Organizations pending verification</span>
                  <Button size="sm" variant="outline" onClick={() => setTab("users")}>
                    Inspect ({data.summary.pendingOrgs})
                  </Button>
                </div>
                <div className="flex items-center justify-between rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-3">
                  <span>Flagged submission velocity alerts</span>
                  <Button size="sm" variant="outline" onClick={() => setTab("submissions")}>
                    Inspect ({data.summary.suspiciousSubmissions})
                  </Button>
                </div>
                <div className="flex items-center justify-between rounded-[6px] border border-[#E2E5DF] bg-[#F8F9F6] p-3">
                  <span>Open support &amp; dispute tickets</span>
                  <Button size="sm" variant="outline" onClick={() => setTab("settings")}>
                    Manage ({data.summary.openTickets})
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Immutable Audit Events</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-[#E2E5DF] text-xs">
                {data.auditLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-[#141713]">{log.action}</span>
                      <div className="text-[11px] text-[#6B7069]">
                        {log.entityType} · {log.entityId}
                      </div>
                    </div>
                    <span className="text-[11px] text-[#6B7069] shrink-0">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === "campaigns" && (
        <Card>
          <CardHeader>
            <CardTitle>Campaign Approval &amp; Moderation Queue</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Campaign</th>
                  <th className="py-2 pr-4 font-medium">Organization</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium text-right">Funded</th>
                  <th className="py-2 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DF]">
                {data.campaigns.map((camp) => (
                  <tr key={camp.id}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-[#141713]">{camp.title}</div>
                      <div className="text-[11px] text-[#6B7069]">
                        {camp.artistOrBrandName} · {formatCents(camp.rewardRatePer1kCents)}/1K
                      </div>
                    </td>
                    <td className="py-3 pr-4">{camp.organization?.name ?? camp.organizationId}</td>
                    <td className="py-3 pr-4">
                      <CampaignStatusBadge status={camp.status} />
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {formatCents(camp.budget.totalFundingCents)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {camp.status !== "active" && (
                          <Button
                            size="sm"
                            variant="primaryGreen"
                            disabled={busy}
                            onClick={() =>
                              setConfirmState({
                                title: "Approve Campaign",
                                description: `Make "${camp.title}" publicly active in the creator marketplace?`,
                                onConfirm: () =>
                                  runAdminAction(
                                    {
                                      action: "moderate_campaign",
                                      campaignId: camp.id,
                                      decision: "active",
                                      notes: "Approved by Admin moderation.",
                                    },
                                    `Campaign "${camp.title}" approved and published.`
                                  ),
                              })
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                        )}
                        {camp.status === "active" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              setConfirmState({
                                title: "Pause Campaign",
                                description: `Temporarily pause "${camp.title}" from accepting new submissions?`,
                                onConfirm: () =>
                                  runAdminAction(
                                    {
                                      action: "moderate_campaign",
                                      campaignId: camp.id,
                                      decision: "paused",
                                      notes: "Paused by Admin.",
                                    },
                                    `Campaign "${camp.title}" paused.`
                                  ),
                              })
                            }
                          >
                            Pause
                          </Button>
                        )}
                        {camp.status !== "rejected" && (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busy}
                            onClick={() =>
                              setConfirmState({
                                title: "Reject Campaign",
                                description: `Reject "${camp.title}" and exclude it from the marketplace?`,
                                onConfirm: () =>
                                  runAdminAction(
                                    {
                                      action: "moderate_campaign",
                                      campaignId: camp.id,
                                      decision: "rejected",
                                      notes: "Rejected during moderation review.",
                                    },
                                    `Campaign "${camp.title}" rejected.`
                                  ),
                              })
                            }
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === "submissions" && (
        <Card>
          <CardHeader>
            <CardTitle>Submission Moderation &amp; Suspicious Activity Review</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Submission</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Risk Signal</th>
                  <th className="py-2 pr-4 font-medium text-right">Eligible Views</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DF]">
                {data.submissions.map((sub) => (
                  <tr key={sub.id} className={sub.suspiciousFlag ? "bg-[#fdf0f0]/50" : ""}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-[#141713]">
                        {sub.videoTitle || sub.platformVideoId}
                      </div>
                      <div className="text-[11px] text-[#6B7069]">
                        {sub.platform} · {sub.videoUrl}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <SubmissionStatusBadge status={sub.status} />
                    </td>
                    <td className="py-3 pr-4 max-w-xs">
                      {sub.suspiciousFlag ? (
                        <div className="flex items-start gap-1.5 text-[#C43D3D]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>{sub.suspiciousReason || "Velocity anomaly flagged"}</span>
                        </div>
                      ) : (
                        <span className="text-[#6B7069]">Normal</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {formatInteger(sub.eligibleViews)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => handleReviewSubmission(sub.id, "approved", false)}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="primaryGreen"
                          disabled={busy}
                          onClick={() => handleReviewSubmission(sub.id, "reward_approved", false)}
                        >
                          Lock Reward
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => handleReviewSubmission(sub.id, "rejected", true)}
                        >
                          Reject
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === "users" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Advertiser Organization Verification</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Organization</th>
                    <th className="py-2 pr-4 font-medium">Type</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E5DF]">
                  {data.organizations.map((org) => (
                    <tr key={org.id}>
                      <td className="py-2.5 pr-4">
                        <div className="font-semibold text-[#141713]">{org.name}</div>
                        <div className="text-[11px] text-[#6B7069]">{org.contactEmail}</div>
                      </td>
                      <td className="py-2.5 pr-4 capitalize">
                        {org.organizationType.replace("_", " ")}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant={
                            org.verificationStatus === "verified"
                              ? "success"
                              : org.verificationStatus === "rejected"
                                ? "error"
                                : "warning"
                          }
                        >
                          {org.verificationStatus}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right space-x-1.5">
                        {org.verificationStatus !== "verified" && (
                          <Button
                            size="sm"
                            variant="primaryGreen"
                            disabled={busy}
                            onClick={() =>
                              runAdminAction(
                                {
                                  action: "verify_organization",
                                  organizationId: org.id,
                                  status: "verified",
                                },
                                `Organization "${org.name}" verified.`
                              )
                            }
                          >
                            Verify
                          </Button>
                        )}
                        {org.verificationStatus !== "rejected" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              runAdminAction(
                                {
                                  action: "verify_organization",
                                  organizationId: org.id,
                                  status: "rejected",
                                },
                                `Organization "${org.name}" rejected.`
                              )
                            }
                          >
                            Reject
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle>User Management ({filteredUsers.length})</CardTitle>
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search user name or email..."
                className="w-64"
              />
            </CardHeader>
            <CardContent className="space-y-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                  <tr>
                    <th className="py-2 pr-4 font-medium">User</th>
                    <th className="py-2 pr-4 font-medium">Roles</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E5DF]">
                  {pagedUsers.map((u) => {
                    const roles = roleMap.get(u.id) ?? [];
                    return (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-4">
                          <div className="font-semibold text-[#141713]">{u.displayName}</div>
                          <div className="text-[11px] text-[#6B7069]">{u.email}</div>
                        </td>
                        <td className="py-2.5 pr-4 space-x-1">
                          {roles.map((r) => (
                            <Badge key={r} variant="neutral" className="capitalize">
                              {r}
                            </Badge>
                          ))}
                        </td>
                        <td className="py-2.5 pr-4">
                          {u.isSuspended ? (
                            <Badge variant="error">Suspended</Badge>
                          ) : (
                            <Badge variant="success">Active</Badge>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          {!roles.includes("admin") && (
                            <Button
                              size="sm"
                              variant={u.isSuspended ? "outline" : "destructive"}
                              disabled={busy}
                              onClick={() =>
                                setConfirmState({
                                  title: u.isSuspended ? "Reinstate User" : "Suspend User",
                                  description: `${u.isSuspended ? "Restore" : "Suspend"} access for ${u.displayName} (${u.email})?`,
                                  onConfirm: () =>
                                    runAdminAction(
                                      {
                                        action: "toggle_user_suspension",
                                        userId: u.id,
                                        suspended: !u.isSuspended,
                                      },
                                      `${u.displayName} ${!u.isSuspended ? "suspended" : "reinstated"}.`
                                    ),
                                })
                              }
                            >
                              {u.isSuspended ? "Reinstate" : "Suspend"}
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="flex items-center justify-between text-xs text-[#6B7069]">
                <span>
                  Page {page} of {totalUserPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= totalUserPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "finance" && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Issue Campaign Pool Refund</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="ref-camp" className="text-xs font-medium">
                    Campaign
                  </label>
                  <Select
                    id="ref-camp"
                    value={refundCampaignId}
                    onChange={(e) => setRefundCampaignId(e.target.value)}
                  >
                    {data.campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ref-amt" className="text-xs font-medium">
                    Refund Amount (USD)
                  </label>
                  <Input
                    id="ref-amt"
                    type="number"
                    min={1}
                    value={refundDollars}
                    onChange={(e) => setRefundDollars(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ref-reason" className="text-xs font-medium">
                    Audit Reason
                  </label>
                  <Input
                    id="ref-reason"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Unused pool returned post-campaign"
                  />
                </div>
                <Button
                  variant="primaryGreen"
                  disabled={busy || !refundReason.trim()}
                  onClick={() =>
                    setConfirmState({
                      title: "Confirm Financial Refund",
                      description: `Process refund of $${Number(refundDollars).toFixed(2)} from campaign ${refundCampaignId}? This creates an immutable ledger entry.`,
                      onConfirm: () =>
                        runAdminAction(
                          {
                            action: "issue_refund",
                            campaignId: refundCampaignId,
                            amountCents: Math.round(Number(refundDollars) * 100),
                            reason: refundReason,
                          },
                          "Refund processed and recorded in ledger."
                        ),
                    })
                  }
                >
                  Process refund
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Payout Queue &amp; Refund Ledger</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Payout ID</th>
                      <th className="py-2 pr-4 font-medium">Destination</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 pr-4 font-medium text-right">Amount</th>
                      <th className="py-2 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E5DF]">
                    {data.payoutRequests.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-4 font-mono">{p.id}</td>
                        <td className="py-2.5 pr-4">{p.destinationSummary}</td>
                        <td className="py-2.5 pr-4">
                          <Badge variant={p.status === "paid" ? "success" : "warning"}>
                            {p.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                          {formatCents(p.amountCents)}
                        </td>
                        <td className="py-2.5 text-right space-x-1">
                          {p.status === "requested" && (
                            <>
                              <Button
                                size="sm"
                                variant="primaryGreen"
                                onClick={() =>
                                  setConfirmState({
                                    title: "Approve & Settle Payout",
                                    description: `Mark payout ${p.id} (${formatCents(p.amountCents)}) as paid?`,
                                    onConfirm: () =>
                                      runAdminAction(
                                        { action: "process_payout", payoutId: p.id, decision: "paid" },
                                        `Payout ${p.id} marked paid.`
                                      ),
                                  })
                                }
                              >
                                Mark Paid
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() =>
                                  setConfirmState({
                                    title: "Reject Payout",
                                    description: `Reject payout ${p.id} and reverse debit back to creator ledger?`,
                                    onConfirm: () =>
                                      runAdminAction(
                                        {
                                          action: "process_payout",
                                          payoutId: p.id,
                                          decision: "rejected",
                                          reason: "Compliance verification incomplete",
                                        },
                                        `Payout ${p.id} rejected and reversed.`
                                      ),
                                  })
                                }
                              >
                                Reject
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="pt-3 border-t border-[#E2E5DF]">
                  <div className="text-xs font-semibold mb-2">Recent Transaction Reconciliation</div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                    {data.ledgerEntries.slice(0, 8).map((l) => (
                      <div key={l.id} className="flex items-center justify-between rounded-[5px] bg-[#F8F9F6] px-2.5 py-1.5">
                        <span className="truncate pr-3">{l.description}</span>
                        <span className="font-mono tabular-nums font-semibold shrink-0">
                          {formatCents(l.amountCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#244D37]" />
                Platform Commission Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="adm-fee" className="text-xs font-medium">
                  Platform Commission Fee (%)
                </label>
                <Input
                  id="adm-fee"
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  value={feePct}
                  onChange={(e) => setFeePct(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="adm-minpay" className="text-xs font-medium">
                  Minimum Creator Payout Threshold (USD)
                </label>
                <Input
                  id="adm-minpay"
                  type="number"
                  min={5}
                  step={1}
                  value={minPayoutDollars}
                  onChange={(e) => setMinPayoutDollars(e.target.value)}
                />
              </div>
              <Button
                variant="primaryGreen"
                disabled={busy}
                onClick={() =>
                  setConfirmState({
                    title: "Update Platform Commission",
                    description: `Set platform commission to ${feePct}% and minimum payout to $${Number(minPayoutDollars).toFixed(2)} for all new campaigns?`,
                    onConfirm: () =>
                      runAdminAction(
                        {
                          action: "update_commission",
                          platformFeeBps: Math.round(Number(feePct) * 100),
                          minPayoutCents: Math.round(Number(minPayoutDollars) * 100),
                        },
                        "Platform commission settings updated."
                      ),
                  })
                }
              >
                Save commission settings
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Support Tickets &amp; Disputes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.supportTickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className="rounded-[8px] border border-[#E2E5DF] bg-[#F8F9F6] p-3.5 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#141713]">{tkt.subject}</span>
                    <Badge variant={tkt.status === "resolved" ? "success" : "warning"}>
                      {tkt.status}
                    </Badge>
                  </div>
                  <p className="text-[#494E48]">{tkt.description}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#6B7069]">
                      {tkt.category.replace("_", " ")} · {formatDate(tkt.createdAt)}
                    </span>
                    {tkt.status !== "resolved" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          runAdminAction(
                            {
                              action: "resolve_ticket",
                              ticketId: tkt.id,
                              status: "resolved",
                              resolutionNote: "Reviewed and resolved by Admin Operations.",
                            },
                            `Ticket ${tkt.id} resolved.`
                          )
                        }
                      >
                        Mark Resolved
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "audit" && (
        <Card>
          <CardHeader>
            <CardTitle>Immutable Audit Logs</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E5DF] text-[#6B7069]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Timestamp</th>
                  <th className="py-2 pr-4 font-medium">Actor</th>
                  <th className="py-2 pr-4 font-medium">Action</th>
                  <th className="py-2 pr-4 font-medium">Entity</th>
                  <th className="py-2 font-medium">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DF]">
                {data.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-[#6B7069]">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{log.actorId || "system"}</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-[#141713]">{log.action}</td>
                    <td className="py-2.5 pr-4">
                      {log.entityType}:{log.entityId}
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-[#6B7069] max-w-xs truncate">
                      {JSON.stringify(log.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Confirmation Dialog for sensitive actions */}
      <Dialog open={Boolean(confirmState)} onOpenChange={(o) => !o && setConfirmState(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirmState?.title}</DialogTitle>
            <DialogDescription>{confirmState?.description}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setConfirmState(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              variant="primaryGreen"
              disabled={busy}
              onClick={() => confirmState?.onConfirm()}
            >
              {busy ? "Processing..." : "Confirm action"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
