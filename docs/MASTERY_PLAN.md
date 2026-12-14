# MASTERY — technical quality and acceptance

Baseline: AUTOPILOT merge 686c7464ca3aeb0ddb4836fb6642c5645ed54d5f; PR CI 49329225117 succeeded. Main CI and production deployment require separate verification.

| Phase | Scope | Evidence required |
|---|---|---|
| MAS-01 | Baseline and acceptance plan | Current source and CI evidence |
| MAS-02 | Dashboard resource lifecycle | Failed open closes every successful handle; synthetic failure tests |
| MAS-03 | Read performance | Measure before/after; preserve summaries and privacy |
| MAS-04 | Navigation and PWA | Route, scope, offline and manifest checks |
| MAS-05 | Accessibility | Keyboard, names, focus, responsive and reduced motion |
| MAS-06 | Storage and recovery | Failure, interrupted writes, invalid timestamps, restore regression |
| MAS-07 | Security and privacy | Read-only audit; no secrets or production mutations |
| MAS-08 | Maintenance | Prove unused code before removal; reconcile documentation |
| MAS-09 | Device acceptance | Owner tests iOS, tablet and desktop; no invented results |
| MAS-10 | Consolidated release | Green CI, explicit remaining risks and owner merge |

## First source finding
dashboard/data.ts opens ten databases with Promise.all before entering try/finally. If an open rejects, successful handles can escape cleanup, including opens completing after rejection. This is a static finding, not a reproduced production incident. Prefer settling all opens and closing successful handles on failure, with tests. Preserve existing all-or-nothing data semantics until a separately reviewed partial-data design exists.

## Guardrails
No new apps, schemas, external services, production writes, real imports or cross-module contracts. No deletion based solely on search results. Preserve existing functionality and user records. Physical device acceptance, live sync and production deployment are separate from CI. Stack branches; consolidate against main; owner merges only after successful CI.
