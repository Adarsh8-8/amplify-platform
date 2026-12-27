import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { CampaignStatus, SubmissionStatus } from "@/types/domain";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[5px] border px-2 py-0.5 text-[11px] font-medium tracking-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-[#E2E5DF] bg-[#F8F9F6] text-[#6B7069]",
        dark: "border-[#141713] bg-[#141713] text-[#F8F9F6]",
        accent: "border-[#b6df5c] bg-[#eef9d4] text-[#1f3b26]",
        success: "border-[#b7dec7] bg-[#edf7f1] text-[#20864D]",
        warning: "border-[#ead4aa] bg-[#fcf6e8] text-[#B7791F]",
        error: "border-[#efc2c2] bg-[#fdf0f0] text-[#C43D3D]",
        demo: "border-[#d8dcd3] bg-[#F1F3EE] text-[#494E48]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  const map: Record<SubmissionStatus, { label: string; variant: BadgeProps["variant"] }> = {
    submitted: { label: "Submitted", variant: "neutral" },
    under_review: { label: "Under Review", variant: "warning" },
    approved: { label: "Approved", variant: "accent" },
    tracking_performance: { label: "Tracking Performance", variant: "accent" },
    reward_pending: { label: "Reward Pending", variant: "warning" },
    reward_approved: { label: "Reward Approved", variant: "success" },
    paid: { label: "Paid", variant: "success" },
    rejected: { label: "Rejected", variant: "error" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const map: Record<CampaignStatus, { label: string; variant: BadgeProps["variant"] }> = {
    draft: { label: "Draft", variant: "neutral" },
    pending_review: { label: "Pending Review", variant: "warning" },
    active: { label: "Active", variant: "success" },
    paused: { label: "Paused", variant: "warning" },
    completed: { label: "Completed", variant: "dark" },
    rejected: { label: "Rejected", variant: "error" },
    archived: { label: "Archived", variant: "neutral" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
