# MAS-07 — Security and privacy source review

Scope: apps/ecosystem/worker/index.ts and wrangler.jsonc on MAS-06. Static review only; no live account inspection or penetration test.

## Observed controls
- Food and strength API handlers accept GET only; unknown API routes return 404.
- Barcode and exercise identifiers are constrained; search terms normalized and bounded (strength explicitly 60 characters; food uses cleanQuery, implementation not reviewed here).
- Upstream hosts are fixed in source; requests construct URLs using validated identifiers or URLSearchParams. Only User-Agent and Accept headers are explicitly sent, not incoming cookies or authorization.
- Upstream timeout is eight seconds per request; food fallback can add another request.
- JSON responses set nosniff and no-referrer; error responses use no-store.
- Successful public product/catalog results use shared caches. Food search cache keys include normalized search terms: these terms are not private storage and should never contain personal information.
- Production configuration disables preview URLs; this is source configuration, not evidence of live settings.

## Remaining checks
- Verify live deployment headers, dependency audit and account isolation separately. No claim of full security.
- Public proxy abuse/rate limiting and cache failure behavior require review; no new paid service or limits introduced.
- Static assets bypass the Worker by configuration, so API headers do not establish document-level CSP or referrer policy.
- Plaintext JSON exports remain sensitive; do not share unprotected. Encrypted export is separate work.
- Preserve existing module privacy contracts, no new data flows. No production changes or real user records used.

Acceptance: review findings, run existing CI, and verify physical-device and live security evidence separately.
