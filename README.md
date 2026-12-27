# AMPLIFY — Music Promotion & Creator Rewards Marketplace

AMPLIFY is a full-stack music promotion and creator rewards marketplace built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL, Auth, Storage)**, **Recharts**, and **Zod**.

> **Brand Configuration:** Update `src/config/brand.ts` or set `NEXT_PUBLIC_BRAND_NAME` in `.env.local` to rename the platform globally.

---

## Windows Local Installation Instructions

1. **Prerequisites**
   - Node.js `>= 20.x` (tested on Node `v22.23.5`)
   - npm `>= 10.x`

2. **Install Dependencies**
   ```powershell
   npm install
   ```

3. **Environment Setup**
   - Copy `.env.example` to `.env.local`:
     ```powershell
     Copy-Item .env.example .env.local
     ```
   - **Out-of-the-Box Local Demo Mode:** If `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are left blank, the application runs automatically in **Demo Mode** using persistent local JSON storage (`.demo-data/db.json`) and local demo artwork/audio assets (`/public/artwork/`, `/public/audio/`).
   - **Live Supabase Mode:** Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`, apply the SQL migrations in `supabase/migrations/`, and run:
     ```powershell
     npm run seed
     ```

4. **Run Development Server**
   ```powershell
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

5. **Run Automated Tests & Production Build**
   ```powershell
   npm test
   npm run build
   ```

---

## Demo Accounts (Local Demo Mode)

When Supabase is not configured, you can sign in via the quick-access buttons on `/auth/sign-in` or with these credentials:

| Role | Email | Password |
| :--- | :--- | :--- |
| Creator | `creator@amplify.demo` | `DemoCreator123!` |
| Advertiser | `advertiser@amplify.demo` | `DemoAdvertiser123!` |
| Admin | `admin@amplify.demo` | `DemoAdmin123!` |

> **Safeguard:** Demonstration balances are clearly labeled and strictly blocked from withdrawal.

---

## Database Architecture & Migrations

SQL migrations are located in `supabase/migrations/`:
- `0001_initial_schema.sql`: 23 relational tables (`profiles`, `user_roles`, `organizations`, `organization_memberships`, `social_accounts`, `campaigns`, `campaign_assets`, `campaign_requirements`, `campaign_budgets`, `campaign_participants`, `submissions`, `submission_reviews`, `performance_snapshots`, `reward_calculations`, `ledger_entries`, `payment_transactions`, `payout_requests`, `refunds`, `notifications`, `support_tickets`, `audit_logs`, `campaign_report_links`, `platform_settings`) using integer minor currency units (`BIGINT` USD cents).
- `0002_rls_policies.sql`: Strict Supabase Row Level Security policies isolating creator earnings, organization campaigns, and admin operations.
- `0003_functions_and_triggers.sql`: `updated_at` triggers, immutable `audit_logs` trigger, and atomic idempotent `accrue_submission_reward(...)` PostgreSQL RPC function.
- `0004_storage_rpcs_and_hardening.sql`: Storage buckets (`campaign-artwork`, `campaign-assets`) & RLS policies, partial unique submission index allowing post-rejection resubmission, column-protection & settled-payout immutability triggers, `handle_new_auth_user()`, `api_quota_usage`, and atomic RPCs (`create_campaign_atomic`, `moderate_submission_atomic`, `moderate_campaign_atomic`, `process_refund_atomic`, `process_payout_atomic`).
- `0005_security_hardening.sql`: Corrective idempotent hardening migration enforcing `auth.uid()` caller checks across all `SECURITY DEFINER` RPCs, explicit `REVOKE`/`GRANT` privilege boundaries, `SET search_path = public, pg_temp`, safe storage UUID path parsing, and `verify_database_security_state()`.

For click-by-click setup instructions (Supabase project creation, SQL migrations, Storage, Auth, YouTube Data API v3, and staging checks), see [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md).

---

## API Integration Documentation

- **YouTube Data API v3 (`src/lib/platforms/index.ts`, `/api/tracking/sync`)**
  - Requires `YOUTUBE_API_KEY` (Google Cloud Console -> YouTube Data API v3).
  - Batches up to 50 video IDs per request (`part=snippet,statistics,status`), checks video availability, retries transient failures with backoff, respects daily `api_quota_usage` limits, and flags abnormal view velocity.
  - When `YOUTUBE_API_KEY` is omitted, `/api/tracking/sync` explicitly reports `configured: false` and never fabricates live API statistics.
- **Instagram Reels Adapter (`src/lib/platforms/index.ts`)**
  - Accepts and validates Instagram Reels/Post URLs (`/reel/<code>`, `/p/<code>`).
  - Explicitly reports `adapter_unavailable` until official Meta Graph API Business/Creator OAuth approval is configured.
- **Payments & Payouts**
  - Runs strictly in `PAYMENTS_MODE="test"` (`LIVE_PAYMENTS_COMPLIANCE_APPROVED="false"`) until merchant verification, KYC, and legal approvals are completed.

---

## Deployment Instructions

1. Provision a Supabase project and run all four SQL files in `supabase/migrations/` (`0001` through `0004`) via the Supabase SQL Editor or `supabase db push`.
2. Run `npm run verify:db` to verify all tables, Storage buckets, RPCs, and RLS policies.
3. Configure production/staging environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SESSION_SECRET`, `DISABLE_DEMO_MODE="true"`, `YOUTUBE_API_KEY`, `TRACKING_CRON_SECRET`) on Vercel or your Node host.
4. Deploy with `npm run build` and `npm run start` (after verifying `/api/health`).

---

## Completed Features & Remaining Limitations

### Completed
- Configurable brand system (`src/config/brand.ts`) and editorial design system (`#F8F9F6`, `#FFFFFF`, `#141713`, `#244D37`, `#C7F36B`).
- Public Landing Page with split editorial hero, live campaign showcase, 4-step workflow, 20% illustrative fee calculator, Help Center, Contact, Privacy, Terms, and Refund Policy pages.
- Email authentication, role-gated onboarding, age/guardian consent checks, and server-side RBAC (Admin never assignable via public signup).
- Creator Dashboard: Overview with 7d/30d/90d Recharts analytics, Discover marketplace with search/category/platform/rate/status filters & Grid/List toggle, working HTML5 audio preview player, Campaign Details with sticky sidebar & reward estimator, Submission workflow with duplicate protection & 8-stage timeline, Earnings ledger, Withdrawals (demo balance withdrawal blocked), Connected Accounts, Notifications, Settings with account deletion, and Support tickets.
- Advertiser Dashboard: Overview, My Campaigns, 7-step Campaign Creation Wizard, Content Library, Submission Moderation, Campaign Analytics, CSV Export, Billing, Revocable Shareable Report Links (`/reports/[token]`), and Settings.
- Admin Dashboard: Platform Overview, Campaign Approval, Submission & Suspicious Activity Moderation, Organization Verification, User Suspension, Payout & Refund Management, Commission Configuration, Support Ticket Resolution, and Immutable Audit Logs.

### Remaining Limitations (Explicitly Documented)
- **Live Instagram Metrics:** Automated Instagram view polling requires Meta Graph API OAuth approval; Instagram submissions currently rely on manual moderation review.
- **Live Card Processing & Bank Payouts:** Disabled in `test` mode until payment processor merchant onboarding (Stripe Connect / KYC) is completed.
- **Live Postgres Write Path in API Routes:** Local runtime API routes persist to `.demo-data/db.json` when Supabase keys are omitted; live PostgreSQL migrations, RLS policies, atomic RPC functions, and `npm run seed` are provided in `supabase/migrations/` and `scripts/seed-supabase.ts` for production deployment.
