# POL-01 — Security review (2026-12-13)
Read-only live catalog inspection. No user rows queried.

- Both pe.vaults and pe.items have RLS enabled. Ownership policies use auth.uid(); restrictive require_aal2 policies on both use (SELECT auth.jwt() ->> 'aal') = 'aal2' for USING and WITH CHECK. The performance advisor's initplan warnings therefore require reconciliation, not a blind rewrite.
- public.rls_auto_enable() returns event_trigger, is SECURITY DEFINER, has search_path pg_catalog and is attached to enabled ensure_rls event trigger. It enables RLS on new public tables. PostgreSQL event trigger functions cannot normally be invoked as ordinary SQL functions; advisor warnings alone do not establish an exploitable RPC.
- ACL explicitly grants EXECUTE to PUBLIC, anon, authenticated and service_role, besides owner postgres. Proposed least-privilege change for separate owner approval: REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated; preserve owner and service_role grants and event trigger. Verify in isolated database that new public tables still receive RLS and effective privileges are false for both client roles. Re-run advisors. Do not remove trigger or change SECURITY DEFINER blindly.
- Migration history reported empty in GEN-18 despite live tables. Reconcile repository migrations and live catalog before baselining or applying migrations. Do not replay initial schema or fabricate history.
- Remaining: effective table grants, exposed schemas, RPC authorization, synthetic two-user/AAL1/AAL2 tests, auth configuration and migration provenance. Catalog evidence is not end-to-end authorization proof.
- No production change authorized or performed. No Cloudflare change needed for this review.
