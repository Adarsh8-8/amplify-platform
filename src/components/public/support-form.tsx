"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";

export function SupportTicketForm({
  isAuthenticated,
  defaultCategory = "general",
}: {
  isAuthenticated: boolean;
  defaultCategory?: "general" | "payout" | "submission_dispute" | "campaign_moderation" | "account_privacy";
}) {
  const [category, setCategory] = React.useState(defaultCategory);
  const [subject, setSubject] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, subject, description }),
      });
      const data = (await res.json()) as { error?: string; ticket?: { id: string } };
      if (!res.ok) {
        setError(data.error || "Unable to submit ticket.");
      } else {
        setSuccess(`Ticket ${data.ticket?.id ?? ""} created. Our operations team will review it shortly.`);
        setSubject("");
        setDescription("");
      }
    } catch {
      setError("Network error submitting support request.");
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="rounded-[10px] border border-[#E2E5DF] bg-white p-5 space-y-3 text-xs text-[#494E48]">
        <p className="font-semibold text-[#141713] text-sm">Submit a Support Request</p>
        <p>
          Sign in to attach your ticket directly to your Creator or Advertiser account for faster resolution and status tracking.
        </p>
        <Button asChild size="sm" variant="primaryGreen">
          <a href="/auth/sign-in?next=/contact">Sign in to open a ticket</a>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-[10px] border border-[#E2E5DF] bg-white p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[#141713]">Open a Support Ticket</h3>
        <p className="text-xs text-[#6B7069]">Tickets are routed directly to the admin operations queue.</p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="tkt-cat" className="text-xs font-medium text-[#141713]">
          Category
        </label>
        <Select
          id="tkt-cat"
          value={category}
          onChange={(e) => setCategory(e.target.value as typeof category)}
        >
          <option value="general">General inquiry</option>
          <option value="submission_dispute">Submission review dispute</option>
          <option value="payout">Payout / ledger inquiry</option>
          <option value="campaign_moderation">Campaign moderation</option>
          <option value="account_privacy">Privacy &amp; data request</option>
        </Select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="tkt-sub" className="text-xs font-medium text-[#141713]">
          Subject
        </label>
        <Input
          id="tkt-sub"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Concise summary of your issue"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="tkt-desc" className="text-xs font-medium text-[#141713]">
          Details
        </label>
        <Textarea
          id="tkt-desc"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Include relevant campaign IDs, submission URLs, or timestamps..."
        />
      </div>

      {error && (
        <div className="rounded-[6px] border border-[#efc2c2] bg-[#fdf0f0] px-3 py-2 text-xs text-[#C43D3D]">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-[6px] border border-[#b7dec7] bg-[#edf7f1] px-3 py-2 text-xs text-[#20864D]">
          {success}
        </div>
      )}

      <Button type="submit" variant="primaryGreen" disabled={loading}>
        {loading ? "Submitting..." : "Submit ticket"}
      </Button>
    </form>
  );
}
