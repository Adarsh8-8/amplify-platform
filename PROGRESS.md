# AMPLIFY Build & Verification Checklist

- [x] Project directory inspected and Next.js App Router + TypeScript + Tailwind CSS initialized
- [x] Design system tokens, typography (Manrope / Inter / JetBrains Mono), and reusable UI components
- [x] Configurable branding (`src/config/brand.ts`) and demonstration artwork/audio assets
- [x] Database migrations (23 tables, constraints, indexes, atomic RPC functions) and RLS policies
- [x] Seed data (12 music campaigns, 4 clipping campaigns, 3 advertiser orgs, 20 creators, submissions, ledger)
- [x] Authentication, role-based access control, and Creator/Advertiser onboarding
- [x] Public landing page + legal/support pages (Privacy, Terms, Refunds, Help Center, Contact)
- [x] Creator Dashboard (Overview, Discovery, Campaign Details, Submissions, Analytics, Earnings, Withdrawals, Connected Accounts, Notifications, Settings, Help)
- [x] Advertiser Dashboard (Overview, Campaigns, 7-step Creation Wizard, Content Library, Submissions, Analytics, Shareable Reports, Billing, Settings)
- [x] Admin Dashboard (Overview, Users, Advertiser Verification, Campaign Approval, Submission Moderation, Suspicious Activity, Payouts, Refunds, Reconciliation, Tickets/Disputes, Commission Config, Audit Logs)
- [x] YouTube Data API v3 integration + extensible platform adapter architecture
- [x] Automated unit/integration tests (`vitest`), `next build`, and browser verification across all major pages
- [x] Phase 3 Backend Migration: strict `DemoRepository` vs `SupabaseRepository` adapters (no silent demo fallback), Next.js 16 `src/proxy.ts` session refresh & runtime checks, Supabase Auth callback/reset flows, `0004_storage_rpcs_and_hardening.sql` & `0005_security_hardening.sql` (24 tables, hardened `SECURITY DEFINER` RPCs with `auth.uid()` caller verification, Storage buckets/policies, triggers), `scripts/verify-supabase.ts`, live `amplify-staging` migration & verification, live YouTube Data API v3 verification, and full HTTP/restart E2E checks (`DISABLE_DEMO_MODE="true"`, `PAYMENTS_MODE="test"`)
- [x] Task 1 (Backup & Baseline Audit — Dec 27, 2026): Verified `.gitignore` excludes `.env.local`, `.demo-data`, `node_modules`, `.next`; scanned all trackable files for hardcoded secrets (0 leaked secrets found); verified checks and committed initial clean baseline before Task 2 (Flat-Fee Payout Model)
