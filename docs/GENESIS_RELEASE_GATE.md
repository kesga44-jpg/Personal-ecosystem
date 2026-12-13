# GEN-18 — Release gate (2026-12-13)

Baseline: 27126fae0a5ff5fd5514d5dc39fb164267ba1ae4, merged PR #213. Decision: **not yet release-verified**.

## Observed evidence
- GitHub Actions run 49149768617: npm ci, runtime audit, full audit step, typecheck and unit-test steps succeeded. Full audit is warning-only; step success is not proof of zero vulnerabilities. Auth, integration, PostgreSQL, build, dist and browser checks not yet confirmed.
- Cloudflare pe-hub: latest main build 5f86ea3f-4cd2-4f5f-b55d-4204b66a4dd2 queued; preceding seven builds stopped/skipped. Deployment of baseline not confirmed. GEN-03 preview issue not revalidated or repaired.
- Supabase security advisor: public.rls_auto_enable() SECURITY DEFINER executable by anon and authenticated (two warnings). Investigate actual function, grants, trigger dependencies and intended use before proposing a narrowly scoped migration. Do not change production grants blindly.
- Supabase performance advisor: require_aal2 policies on pe.vaults and pe.items re-evaluate auth expressions; items_user_seq unused-index informational finding. Preserve MFA semantics and index until evidence supports change.
- Supabase migration list empty. Reconcile live schema metadata with repository migrations before applying anything; absence of history is not proof of missing schema.

## Required before release sign-off
1. Confirm complete CI and inspect failures; verify new tests with populated synthetic records, not just empty states.
2. Confirm Cloudflare production build and deployed version match approved commit; isolate previews from production auth/data. No new public preview or production configuration change without approval.
3. Review security advisor findings, RLS/grants and migration provenance; test fixes in isolation.
4. Verify physical iOS PWA installation, offline, navigation, update and vault lock; test Safari/Edge and responsive accessibility.
5. Verify synthetic backup/restore, recovery and multi-device conflict handling; preserve existing records.
6. Reconcile feature matrix and status docs with observed results; owner approves release. No real imports until P-6 acceptance.

## Scope
Read-only infrastructure inspection. No production changes, merges, deployment actions or user-record reads. GEN-01–17 merged does not imply acceptance. GEN-18 records evidence and outstanding work, not a completed full audit. Main merges can trigger Cloudflare production builds.
