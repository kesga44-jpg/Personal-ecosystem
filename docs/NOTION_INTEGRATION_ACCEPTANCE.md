# Notion integration — acceptance contract

Extend the existing import, not a parallel system. No private source records, source identifiers, credentials or exports in Git. Existing ADR 0025 and domain validators remain authoritative.

## Six work packages
1. Complete local inventory: select actual data sources, not linked views; distinguish examples, empty templates and active records. Record source counts, fields, relations, unsupported blocks and attachments in encrypted local inventory.
2. Extend existing import targets and preview: goals, skills, habits/checks, actions, evaluations, sources, creators, highlights, insights, study programs, learning logs, recipes/products/ingredients, personal finance plans and transactions, sport, strength exercises/templates/sessions, endurance workouts, quests and journal/body records. Use existing validators and storage ownership; unsupported fields remain visible in preview, never silently dropped. Preserve distinct sets and units, date precision and original relationships. Never infer missing facts.
3. Local commit: backup first; resolve stable source identity and existing records, import dependencies before relations, validate all writes, resumable idempotent batches with encrypted journal and recovery. No destructive overwrite, no automatic deletion. Separate planned and actual finances; retain 75/25 and existing personal pot rules. No household or club records.
4. API adapter: opt-in selected databases, least privilege, incremental pagination, retry/backoff, encrypted mappings and checkpoints. Default inbound only; outbound explicit per field, sensitive data excluded. Three-way conflict review, tombstones, revocation. Run on unlocked trusted client; if API proxy required, no content logging/cache or vault keys on server. Notion is outside PE E2EE boundary. No background decryption.
5. Apply reusable knowledge after checking existing implementations: Home daily/weekly review and actions; Groei goal-skill-habit-action-evaluation and experiments; Kennis five-step study (study, extract three ideas, act, measure, review), linked learning logs; Financiën personal decision rules and review; Voeding normalized ingredient quantities and portions; Sport periodization and test review; Kracht progression and distinct sets; Duur test and zone history; SIDEQUEST challenges linked to existing goals/habits; Lichaam/Dagboek structured reflection. Preserve user control, provenance and explainable suggestions. Do not copy proprietary template text or prescribe unverified health/training rules.
6. QA: synthetic fixtures only in repo; test repeat import, duplicate candidates, conflicting edits, missing relations, partial failure/resume, backup/restore, offline, multi-device sync, account isolation, AAL2, no plaintext persistence, no secret logs, all existing tests/build and mobile browser QA. No production deployment or real import until reviewed.

## Release gates
- Preview reports create/update/skip/conflict/unsupported counts and explicit approval.
- Source records never automatically deleted; imports can be reconciled or rolled back without destroying unrelated edits.
- Existing PE records are compared locally; no vault access required by developer.
- No new Supabase project or Worker unless demonstrated necessary. Existing encrypted storage and Auth remain authoritative.
- Import and permanent sync remain disabled until their respective acceptance tests pass.
- Report actual verified progress by package, not estimated completion based on documentation.
