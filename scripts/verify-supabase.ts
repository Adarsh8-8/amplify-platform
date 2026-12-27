import "node:process";
import { createClient } from "@supabase/supabase-js";
import { loadLocalEnv } from "./load-env";

loadLocalEnv();

const REQUIRED_TABLES = [
  "profiles",
  "user_roles",
  "organizations",
  "organization_memberships",
  "social_accounts",
  "campaigns",
  "campaign_assets",
  "campaign_requirements",
  "campaign_budgets",
  "campaign_participants",
  "submissions",
  "submission_reviews",
  "performance_snapshots",
  "reward_calculations",
  "ledger_entries",
  "payment_transactions",
  "payout_requests",
  "refunds",
  "notifications",
  "support_tickets",
  "audit_logs",
  "campaign_report_links",
  "platform_settings",
  "api_quota_usage",
] as const;

const REQUIRED_INDEXES = [
  "idx_submissions_active_unique",
  "idx_campaigns_status",
  "idx_ledger_user",
] as const;

const REQUIRED_TRIGGERS = [
  "trg_protect_profiles_columns",
  "trg_protect_organizations_columns",
  "trg_protect_campaign_columns",
  "trg_audit_logs_immutable",
  "trg_prevent_settled_payout_mutation",
  "on_auth_user_created",
] as const;

const REQUIRED_CONSTRAINTS = [
  "platform_settings_platform_fee_bps_check",
  "platform_settings_min_payout_cents_check",
] as const;

const SECURITY_DEFINER_FUNCTIONS = [
  "has_role",
  "is_org_member",
  "accrue_submission_reward",
  "protect_sensitive_columns",
  "protect_campaign_columns",
  "handle_new_auth_user",
  "get_public_campaign_stats",
  "create_campaign_atomic",
  "moderate_submission_atomic",
  "moderate_campaign_atomic",
  "process_refund_atomic",
  "process_payout_atomic",
  "consume_api_quota",
  "verify_database_security_state",
] as const;

const RESTRICTED_ADMIN_OR_AUTH_RPCS = [
  "create_campaign_atomic",
  "moderate_submission_atomic",
  "moderate_campaign_atomic",
  "process_refund_atomic",
  "process_payout_atomic",
  "consume_api_quota",
] as const;

const SERVICE_ROLE_ONLY_FUNCTIONS = [
  "accrue_submission_reward",
  "verify_database_security_state",
] as const;

interface SecurityStateReport {
  tables: Array<{ table_name: string; rls_enabled: boolean; rls_forced: boolean }>;
  policies: Array<{ table_name: string; policy_name: string; cmd: string }>;
  indexes: string[];
  triggers: Array<{ trigger_name: string; table_name: string }>;
  constraints: Array<{ constraint_name: string; table_name: string; contype: string }>;
  functions: Array<{
    function_name: string;
    security_definer: boolean;
    has_search_path: boolean;
    anon_execute: boolean;
    authenticated_execute: boolean;
    public_execute: boolean;
  }>;
  buckets: Array<{
    id: string;
    public: boolean;
    file_size_limit: number | null;
    allowed_mime_types: string[] | null;
  }>;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !serviceKey || !anonKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY."
    );
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anon = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let failures = 0;
  const fail = (msg: string) => {
    console.error(`  [FAIL] ${msg}`);
    failures++;
  };
  const ok = (msg: string) => {
    console.log(`  [OK]   ${msg}`);
  };

  console.log("1. Checking required PostgreSQL tables...");
  for (const table of REQUIRED_TABLES) {
    const { error } = await admin.from(table).select("*", { count: "exact", head: true });
    if (error) fail(`table ${table}: ${error.message}`);
    else ok(`table ${table}`);
  }

  console.log("\n2. Auditing RLS, policies, indexes, triggers, constraints & function privileges via verify_database_security_state()...");
  const { data: secStateRaw, error: secErr } = await admin.rpc("verify_database_security_state");
  if (secErr || !secStateRaw) {
    fail(
      `verify_database_security_state RPC missing or failed (apply migration 0005_security_hardening.sql): ${
        secErr?.message ?? "no data"
      }`
    );
  } else {
    const state = secStateRaw as SecurityStateReport;
    const tableMap = new Map(state.tables.map((t) => [t.table_name, t]));
    const policyCountByTable = new Map<string, number>();
    for (const p of state.policies) {
      policyCountByTable.set(p.table_name, (policyCountByTable.get(p.table_name) ?? 0) + 1);
    }

    for (const table of REQUIRED_TABLES) {
      const t = tableMap.get(table);
      if (!t || !t.rls_enabled) {
        fail(`RLS is NOT enabled on public.${table}`);
      } else {
        const count = policyCountByTable.get(table) ?? 0;
        if (count === 0) {
          fail(`public.${table} has RLS enabled but zero policies`);
        } else {
          ok(`RLS enabled on public.${table} (${count} policy/policies)`);
        }
      }
    }

    const indexSet = new Set(state.indexes);
    for (const idx of REQUIRED_INDEXES) {
      if (!indexSet.has(idx)) fail(`missing required index ${idx}`);
      else ok(`index ${idx}`);
    }

    const triggerSet = new Set(state.triggers.map((t) => t.trigger_name));
    for (const trg of REQUIRED_TRIGGERS) {
      if (!triggerSet.has(trg)) fail(`missing required trigger ${trg}`);
      else ok(`trigger ${trg}`);
    }

    const constraintSet = new Set(state.constraints.map((c) => c.constraint_name));
    for (const con of REQUIRED_CONSTRAINTS) {
      if (!constraintSet.has(con)) fail(`missing required constraint ${con}`);
      else ok(`constraint ${con}`);
    }

    const fnMap = new Map(state.functions.map((f) => [f.function_name, f]));
    for (const fnName of SECURITY_DEFINER_FUNCTIONS) {
      const fn = fnMap.get(fnName);
      if (!fn) {
        fail(`missing function public.${fnName}`);
        continue;
      }
      if (!fn.security_definer) fail(`public.${fnName} must be SECURITY DEFINER`);
      if (!fn.has_search_path) fail(`public.${fnName} is missing explicit SET search_path`);
      else ok(`function ${fnName} has SECURITY DEFINER + search_path`);
    }

    for (const fnName of RESTRICTED_ADMIN_OR_AUTH_RPCS) {
      const fn = fnMap.get(fnName);
      if (!fn) continue;
      if (fn.public_execute || fn.anon_execute) {
        fail(
          `public.${fnName} grants EXECUTE to PUBLIC (${fn.public_execute}) or anon (${fn.anon_execute})`
        );
      } else {
        ok(`public.${fnName} revokes PUBLIC and anon execute privileges`);
      }
    }

    for (const fnName of SERVICE_ROLE_ONLY_FUNCTIONS) {
      const fn = fnMap.get(fnName);
      if (!fn) continue;
      if (fn.public_execute || fn.anon_execute || fn.authenticated_execute) {
        fail(
          `service_role-only function public.${fnName} is executable by anon/authenticated/PUBLIC`
        );
      } else {
        ok(`public.${fnName} restricted strictly to service_role`);
      }
    }

    const storagePolicyCount = policyCountByTable.get("objects") ?? 0;
    if (storagePolicyCount < 6) {
      fail(`storage.objects expected >= 6 policies, found ${storagePolicyCount}`);
    } else {
      ok(`storage.objects policies active (${storagePolicyCount})`);
    }
  }

  console.log("\n3. Checking Storage buckets & live unauthenticated upload rejection...");
  const { data: buckets, error: bucketErr } = await admin.storage.listBuckets();
  if (bucketErr) {
    fail(`storage.listBuckets: ${bucketErr.message}`);
  } else {
    const artworkBucket = buckets?.find((b) => b.id === "campaign-artwork");
    const assetsBucket = buckets?.find((b) => b.id === "campaign-assets");

    if (!artworkBucket || artworkBucket.public !== true) {
      fail("bucket 'campaign-artwork' missing or not marked public=true");
    } else {
      ok("bucket campaign-artwork exists with public=true");
    }

    if (!assetsBucket || assetsBucket.public !== false) {
      fail("bucket 'campaign-assets' missing or accidentally exposed as public=true");
    } else {
      ok("bucket campaign-assets exists with public=false");
    }
  }

  const fakeOrgPath = "00000000-0000-0000-0000-000000000000/probe.txt";
  const [{ error: anonArtErr }, { error: anonAssetErr }] = await Promise.all([
    anon.storage.from("campaign-artwork").upload(fakeOrgPath, new Blob(["probe"])),
    anon.storage.from("campaign-assets").upload(fakeOrgPath, new Blob(["probe"])),
  ]);
  if (!anonArtErr || !anonAssetErr) {
    fail("anonymous caller was permitted to upload to Supabase Storage buckets");
  } else {
    ok("anonymous storage uploads blocked for campaign-artwork and campaign-assets");
  }

  console.log("\n4. Executing active PostgREST & RPC abuse checks with anonymous key...");
  const { error: anonStatsErr } = await anon.rpc("get_public_campaign_stats", {
    p_campaign_ids: [],
  });
  if (anonStatsErr) fail(`rpc get_public_campaign_stats: ${anonStatsErr.message}`);
  else ok("rpc get_public_campaign_stats works for public views");

  const { error: anonAccrueErr } = await anon.rpc("accrue_submission_reward", {
    p_submission_id: "00000000-0000-0000-0000-000000000000",
    p_eligible_views: 1000,
    p_idempotency_key: "probe",
  });
  if (!anonAccrueErr) {
    fail("anonymous caller was NOT rejected by accrue_submission_reward!");
  } else {
    ok("anonymous caller rejected by accrue_submission_reward");
  }

  const { error: anonModCampErr } = await anon.rpc("moderate_campaign_atomic", {
    p_campaign_id: "00000000-0000-0000-0000-000000000000",
    p_admin_id: "00000000-0000-0000-0000-000000000000",
    p_decision: "active",
    p_notes: "probe",
  });
  if (!anonModCampErr) {
    fail("anonymous caller was NOT rejected by moderate_campaign_atomic!");
  } else {
    ok("anonymous caller rejected by moderate_campaign_atomic");
  }

  const { error: anonAuditRpcErr } = await anon.rpc("verify_database_security_state");
  if (!anonAuditRpcErr) {
    fail("anonymous caller was NOT rejected by verify_database_security_state!");
  } else {
    ok("anonymous caller rejected by verify_database_security_state");
  }

  const privateTables = [
    "profiles",
    "ledger_entries",
    "payout_requests",
    "audit_logs",
    "api_quota_usage",
  ] as const;
  for (const tbl of privateTables) {
    const { data, error } = await anon.from(tbl).select("id").limit(1);
    if (!error && (data?.length ?? 0) > 0) {
      fail(`anonymous caller read private rows from ${tbl}`);
    } else {
      ok(`anonymous caller blocked from reading ${tbl}`);
    }
  }

  console.log("\n5. Asserting safe platform_settings defaults...");
  const { data: settings, error: settingsErr } = await admin
    .from("platform_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (settingsErr || !settings) {
    fail(`platform_settings row id=1 missing: ${settingsErr?.message ?? "none"}`);
  } else {
    if (settings.live_payments_enabled !== false) {
      fail("platform_settings.live_payments_enabled MUST remain false");
    } else {
      ok("platform_settings.live_payments_enabled = false");
    }
    if (
      typeof settings.platform_fee_bps !== "number" ||
      settings.platform_fee_bps < 0 ||
      settings.platform_fee_bps > 5000
    ) {
      fail(`invalid platform_fee_bps value: ${String(settings.platform_fee_bps)}`);
    } else {
      ok(`platform_settings.platform_fee_bps = ${settings.platform_fee_bps}`);
    }
    if (typeof settings.min_payout_cents !== "number" || settings.min_payout_cents < 100) {
      fail(`invalid min_payout_cents value: ${String(settings.min_payout_cents)}`);
    } else {
      ok(`platform_settings.min_payout_cents = ${settings.min_payout_cents}`);
    }
  }

  if (failures > 0) {
    console.error(`\nVerification completed with ${failures} error(s).`);
    process.exit(1);
  }

  console.log("\nAll Supabase schema, RLS, RPC privilege, trigger, constraint, and Storage assertions passed.");
}

main().catch((err) => {
  console.error("Verification script failed:", err);
  process.exit(1);
});
