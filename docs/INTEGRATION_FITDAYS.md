# ING-05 — Fitdays

Repository assessment: `apps/ecosystem/src/modules/lichaam/domain.ts` defines one BodyDay per date, with weightKg (20–400 kg, one decimal), waistCm, restingHr, blood pressure, sleep and subjective recovery. Body fat, muscle mass, water and visceral fat are not fields. Do not map scale estimates into unrelated fields or change the schema without approval.

Candidate routes: Fitdays export (format and availability not verified), or Fitdays → Apple Health → local Apple Health export (permissions and actual transferred types must be verified on device). No public vendor API or direct sync has been verified. Do not scrape or request credentials. First proposed scope is weight only, shared with ING-03, not a second importer. Preserve source date, validate kg and bounds, flag multiple readings on a date and existing weight conflicts, preserve all other BodyDay fields, no automatic overwrite. No raw export retention, external transfer or dashboard expansion.

Acceptance: obtain an owner-approved redacted header or synthetic equivalent; verify export availability, units, dates and source identity; test duplicate/conflict cases; require explicit approval before actual import. Body composition fields require a separate schema/backup/vault compatibility decision. No actual import, device test or external account connection in this phase.
