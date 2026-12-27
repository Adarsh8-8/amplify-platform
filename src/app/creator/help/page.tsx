import { SupportTicketForm } from "@/components/public/support-form";

export const dynamic = "force-dynamic";

export default function CreatorHelpPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141713]">Creator Help Center</h1>
        <p className="text-xs text-[#6B7069] mt-0.5">
          Submit a submission dispute, payout inquiry, or technical support request.
        </p>
      </div>
      <SupportTicketForm isAuthenticated defaultCategory="submission_dispute" />
    </div>
  );
}
