# AUTOPILOT

Status: proposed. Extend existing dashboard, reminders, habits and review workflows; preserve module ownership and vault.

| Phase | Scope |
|---|---|
| AUT-01 | Inventory, architecture and automation rules |
| AUT-02 | Daily briefing using existing approved projections |
| AUT-03 | Morning/evening routine views over existing habits |
| AUT-04 | Recurring action feasibility and explicit confirmation |
| AUT-05 | Weekly review preparation |
| AUT-06 | Monthly review preparation |
| AUT-07 | In-app reminders and snooze feasibility |
| AUT-08 | Backup and sync status using existing evidence |
| AUT-09 | User-controlled automation settings |
| AUT-10 | Synthetic tests and consolidated release |

Default to read-only derived views, explicit opt-in and reversible settings. Inventory actual code and ADRs before implementing each phase. Do not duplicate existing widgets or habit records. No background execution guarantees in a PWA, external push, scheduled server jobs, paid services, AI API, new cross-module contracts, schema changes or production mutations without separate approval. No automatic financial transactions, health decisions or journal-content processing. Preserve local dates, distinguish missing data from zero, avoid duplicate occurrences and never silently create or overwrite records. Settings must have explicit persistence and backup semantics before implementation. Test offline, reload, date rollover, disabled state, privacy and existing workflows. Physical-device acceptance remains open.
