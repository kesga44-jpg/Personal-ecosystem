# POL-04 — Authenticatie en synchronisatie: acceptatie
Baseline 999f424df37afb275ead89ed5529dfdcf620ded5. CI 49151833502 was still running during review.

## Existing automated coverage
tools/p5-integration/run.mjs creates an isolated temporary Supabase stack and runs apps/ecosystem/src/vault/local-supabase.integration.test.ts. Existing tests cover TOTP, AAL1 rejection, account isolation, stale sessions, encrypted records, simulated laptop/phone, optimistic version conflicts, deletion and interrupted write acknowledgement recovery. Do not duplicate these tests or weaken MFA.

## Physical device acceptance (not executed)
Use a separately approved isolated environment with synthetic data only. Do not import real records or create test accounts in production.
Record build SHA, OS/browser versions, result and evidence without passwords, recovery codes, tokens or private content.

| Scenario | Expected | Result |
| --- | --- | --- |
| Sign in on laptop and iPhone | MFA required; same approved test account | Pending |
| Create synthetic Groei item on laptop, sync, open on phone | Exact item appears once | Pending |
| Edit item offline on phone, reconnect and sync | Edit preserved, no duplicates | Pending |
| Edit same item independently on both devices | Conflict presented, neither version silently lost | Pending |
| Interrupt connection during sync, reopen and retry | Recovery preserves records | Pending |
| Delete synthetic item and sync | Deletion reflected without resurrection | Pending |
| Lock and reopen each device | Vault locked until correct unlock | Pending |
| Sign out after successful sync | Local cleanup follows existing safety gates | Pending |
| Recover on fresh isolated device | Correct recovery code restores synthetic data | Pending |
| Different synthetic account | Cannot access first account's vault or items | Pending |

Stop on any data loss, isolation failure or unclear sync state. Do not clear browser storage or reset a real vault. Production acceptance and real imports remain gated on owner approval and P-6 acceptance.

No runtime changes or live database writes in this PR.
