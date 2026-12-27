# AMPLIFY — Step-by-Step Supabase, Storage, Auth & YouTube Setup Guide

This guide walks you through connecting **AMPLIFY** to a live **Supabase** project, setting up Storage buckets, configuring Authentication, promoting your initial administrator securely, enabling the **YouTube Data API v3**, and deploying safely to **staging**.

> **Important Security Rules**
> - **Never** share `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SESSION_SECRET`, or `YOUTUBE_API_KEY` publicly or commit `.env.local` to Git.
> - **Never** enable live payments (`PAYMENTS_MODE="live"`) without legal, merchant, and KYC approvals.
> - **Never** expose demo admin login buttons in staging or production (`DISABLE_DEMO_MODE="true"`).

---

## 1. Create a Supabase Project

1. Sign in at [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Click **New project** and choose your organization.
3. Enter:
   - **Name**: `amplify-staging` (or your preferred environment name)
   - **Database Password**: Generate a strong password and store it in your password manager.
   - **Region**: Choose the region closest to your primary users.
4. Click **Create new project** and wait ~2 minutes for provisioning to finish.

---

## 2. Copy Your Supabase API Credentials

1. In the left sidebar of your Supabase Dashboard, click **Project Settings** (gear icon) -> **API** (or **Data API** / **API Keys**).
2. Copy the **Project URL** (looks like `https://abcdefghijklmno.supabase.co`).
3. Copy the **anon / public** key.
4. Copy the **service_role** secret key (keep this strictly on the server — **never** expose it in browser code).
5. In your local project root, create `.env.local` from `.env.example`:
   ```powershell
   Copy-Item .env.example .env.local
   ```
6. Paste those values into `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL="https://YOUR-PROJECT-REF.supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
   SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
   ```
7. Generate a strong random 32+ character `AUTH_SESSION_SECRET`:
   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```
   Paste the output into `.env.local`:
   ```env
   AUTH_SESSION_SECRET="your-64-char-hex-secret"
   ```

---

## 3. Run the 4 Database & Storage Migrations

1. In the Supabase Dashboard left sidebar, click **SQL Editor**.
2. Click **+ New query**.
3. Run each migration file in exact numerical order (**do not skip any file**):
   1. Open `supabase/migrations/0001_initial_schema.sql` from this repository, paste its contents into the SQL Editor, and click **Run**. (Creates 23 relational tables and enums.)
   2. Click **+ New query**, paste `supabase/migrations/0002_rls_policies.sql`, and click **Run**. (Enables Row Level Security isolation.)
   3. Click **+ New query**, paste `supabase/migrations/0003_functions_and_triggers.sql`, and click **Run**. (Adds triggers and reward accrual functions.)
   4. Click **+ New query**, paste `supabase/migrations/0004_storage_rpcs_and_hardening.sql`, and click **Run**. (Creates atomic RPCs for campaign creation/moderation/refunds/payouts, partial unique submission index, `api_quota_usage`, `handle_new_auth_user()`, and both Storage buckets with RLS policies.)
   5. Click **+ New query**, paste `supabase/migrations/0005_security_hardening.sql`, and click **Run**. (Enforces `auth.uid()` caller verification on all privileged RPCs, safe `search_path = public, pg_temp`, strict `REVOKE`/`GRANT` rules, and `verify_database_security_state()` introspection.)

### What Storage Buckets Were Created?
Migration `0004_storage_rpcs_and_hardening.sql` automatically provisions two Storage buckets and their access policies in `storage.buckets` and `storage.objects`:
- **`campaign-artwork`** (Public read, 5 MB file limit, JPEG/PNG/WebP): Album artwork and organization logos scoped to `{organization_id}/{file}`.
- **`campaign-assets`** (Private, 50 MB file limit, MP3/WAV/MPEG/MP4/MOV/PDF): Authorized audio stems, master tracks, video clips, and PDF briefs served via short-lived signed URLs to verified participants.

You can confirm both buckets appear in Supabase Dashboard -> **Storage** -> **Buckets**.

---

## 4. Configure Supabase Authentication

1. In the Supabase Dashboard left sidebar, click **Authentication** -> **URL Configuration**.
2. Set **Site URL** to:
   - Local development: `http://localhost:3000`
   - Staging: `https://your-staging-domain.vercel.app`
3. Under **Redirect URLs**, click **Add URL** and add:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/reset-password`
   - `https://your-staging-domain.vercel.app/auth/callback` (when deploying to staging)
   - `https://your-staging-domain.vercel.app/auth/reset-password`
4. Click **Save changes**.
5. Click **Authentication** -> **Providers** -> **Email**:
   - Keep **Enable Email provider** turned ON.
   - Keep **Confirm email** turned ON for staging and production so unverified email accounts cannot act as advertisers or creators.
6. *(Optional)* To enable **Google Sign-In**:
   - In **Authentication** -> **Providers** -> **Google**, enable Google and paste your Google Cloud OAuth Client ID and Client Secret (authorized redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`).
   - Set `NEXT_PUBLIC_ENABLE_GOOGLE_AUTH="true"` in `.env.local`.

---

## 5. Verify Your Database Schema, Storage & RLS

Run the included database verification script from your project folder:

```powershell
npm run verify:db
```

This checks:
- All 24 PostgreSQL tables (`0001`–`0004`) exist.
- Storage buckets `campaign-artwork` and `campaign-assets` exist with expected public/private flags.
- Public RPC `get_public_campaign_stats` executes cleanly.
- Anonymous callers are blocked from reading private `profiles` and `ledger_entries` rows via RLS.
- `platform_settings` row `id=1` has `live_payments_enabled = false` and expected default commission (`2000` bps) and minimum payout (`2500` cents).

### Optional: Seed Demonstration Data in a Local/Sandbox Supabase Project
Only for non-production development or QA testing (`DISABLE_DEMO_MODE` must not be `true`):
```powershell
npm run seed
```
This seeds the demo creators, organizations, and 16 demo campaigns all tagged with `is_demo = true`.

---

## 6. Create Your First Production Administrator Securely

Public sign-up **cannot** assign admin permissions. To promote your own account after registering and verifying your email:

1. Register a normal account at `/auth/sign-up` and confirm your email address.
2. Open Supabase Dashboard -> **SQL Editor** -> **+ New query**.
3. Run the following SQL (replace with your verified email address):
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'admin'::public.app_role
   FROM public.profiles
   WHERE lower(email) = lower('founder@yourdomain.com')
   ON CONFLICT (user_id, role) DO NOTHING;

   UPDATE public.profiles
   SET onboarding_completed = TRUE
   WHERE lower(email) = lower('founder@yourdomain.com');
   ```
4. Sign out and sign back in — you will now have access to `/admin`.

---

## 7. Configure the Official YouTube Data API v3

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. Open **APIs & Services** -> **Library**, search for **YouTube Data API v3**, and click **Enable**.
4. Open **APIs & Services** -> **Credentials** -> **+ Create Credentials** -> **API key**.
5. Restrict the API key:
   - **API restrictions** -> Restrict key -> select **YouTube Data API v3**.
   - Keep it server-side only (never prefix it with `NEXT_PUBLIC_`).
6. Copy the key into `.env.local`:
   ```env
   YOUTUBE_API_KEY="your-youtube-api-key"
   TRACKING_CRON_SECRET="your-random-cron-bearer-secret"
   ```
7. Synchronize eligible YouTube submissions manually (as an admin in `/admin`) or via a scheduled `POST /api/tracking/sync` call with header `Authorization: Bearer <TRACKING_CRON_SECRET>` or `x-tracking-secret: <TRACKING_CRON_SECRET>`.
8. **YouTube Policy & Compensation Model Guidance:** YouTube's Fake Engagement Policy and API Services Terms of Service prohibit incentivized view-inflation mechanisms and API clients that facilitate metric manipulation (which can lead to key revocation). Official YouTube view counts do not guarantee authentic organic views. Keep rewards simulated until legal review is complete, and consider transitioning live payouts to compliant compensation structures such as **fixed-fee approved creative deliverables**, **retainers**, or **moderator-approved campaign sponsorships** rather than raw public view-count payouts. Instagram Reels remain explicitly marked unavailable until official Meta Graph API integration is approved.

---

## 8. GitHub (`amplify-platform`) & Staging Deployment Checklist

### Commercial-Use Hosting Restriction
- **Vercel Hobby Plan**: Strictly limited to personal, non-commercial use. Because AMPLIFY is a commercial/business marketplace product, staging or operating commercially on Vercel requires a **Vercel Pro** plan (or an alternative commercial-friendly host). Do not enable public commercial traffic on a non-commercial Hobby tier.

### Preparing the Private GitHub Repository (`amplify-platform`)
1. Confirm `.gitignore` excludes `.env*` (while keeping `.env.example`), `.demo-data/`, `node_modules/`, `.next/`, logs, and test artifacts.
2. Create an empty **private** repository named `amplify-platform` on GitHub (`https://github.com/new`) without initializing a duplicate README if pushing the existing local `main` branch:
   ```powershell
   git remote add origin https://github.com/<your-username>/amplify-platform.git
   git push -u origin main
   ```

### Staging Deployment Checklist (Private Preview Only — No Public Launch Without Approval)
1. Set these environment variables in your hosting provider (never commit secrets):
   - `NEXT_PUBLIC_BRAND_NAME="AMPLIFY"`
   - `NEXT_PUBLIC_APP_URL="https://your-staging-domain.vercel.app"`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (Server-only / Encrypted)
   - `AUTH_SESSION_SECRET` (Unique 32+ character random string)
   - `YOUTUBE_API_KEY` (Server-only)
   - `TRACKING_CRON_SECRET` (Server-only)
   - `DISABLE_DEMO_MODE="true"`
   - `PAYMENTS_MODE="test"`
   - `LIVE_PAYMENTS_COMPLIANCE_APPROVED="false"`
2. Confirm `/api/health` returns `"mode": "supabase"` and `"livePaymentsEnabled": false`.
3. Confirm `/auth/sign-in` does **not** render demo quick-sign-in buttons in staging (`DISABLE_DEMO_MODE="true"`).
4. Add your staging URL (`https://your-staging-domain.vercel.app/auth/callback` and `/auth/reset-password`) to Supabase **Authentication -> URL Configuration**.
5. Confirm no test accounts have `admin` access unless explicitly promoted via SQL.
6. Configure a scheduled job to hit `POST /api/tracking/sync` with `Authorization: Bearer $TRACKING_CRON_SECRET` within your YouTube Data API daily quota (`api_quota_usage` enforces a daily ceiling of `9,500` units).
