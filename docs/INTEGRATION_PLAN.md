# INTEGRATION

Status: proposed, not accepted. Preserve existing PWA architecture and encrypted vault.

| Phase | Scope |
|---|---|
| ING-01 | Inventory and consent gates |
| ING-02 | Existing import formats and validation audit |
| ING-03 | Apple Health feasibility (PWA versus native, manual export) |
| ING-04 | Polar Flow feasibility and existing FIT/TCX import |
| ING-05 | Fitdays export feasibility |
| ING-06 | Calendar import/export feasibility |
| ING-07 | Notion import mapping and dry-run audit |
| ING-08 | Import preview, provenance and duplicate handling |
| ING-09 | Synthetic fixtures and regression tests |
| ING-10 | Consolidated release and acceptance |

No external account connection, credential collection, real personal data import, new paid service, new data flow or production mutation without explicit approval. Do not assume browser access to HealthKit or vendor APIs. Verify official platform documentation and actual repository capabilities before choosing an implementation. Keep body and journal isolated; do not export their data. Preserve existing manual entry, backups and record ownership. Prefer local parsing and explicit preview; reject unsupported formats and never silently overwrite. All phases require evidence; physical-device acceptance remains open. Initial scope is feasibility, not a promise of live synchronization.
