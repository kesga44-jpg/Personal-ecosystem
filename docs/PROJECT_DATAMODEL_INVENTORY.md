# PROJECT_DATAMODEL_INVENTORY — taak F2-02

Datamodelinventaris per module: welke IndexedDB-databases en stores bestaan, welke worden bij versleuteling en sync meegenomen, en wat ontbreekt. Alleen vastgesteld uit code op `main@1a9a659`; geen runtime-meting. Context: [PROJECT_AUDIT.md](PROJECT_AUDIT.md), [PROJECT_ARCHITECTURE_GAPS.md](PROJECT_ARCHITECTURE_GAPS.md) (G-D*, G-S*), [PROJECT_CHECKLIST.md](PROJECT_CHECKLIST.md) (F2-02, F2-03, F2-09).

## 1. IndexedDB-databases en stores

Bron: `databaseConfig` per module, samengebracht in `apps/ecosystem/src/vault/localData.ts` (`PERSONAL_ECOSYSTEM_DATABASE_CONFIGS`, ID's uit `backup.ts` `MODULE_IDS`).

| Module-ID | Database | Schema | Stores | Bron |
|---|---|---|---|---|
| `hub` | `personal-ecosystem-hub` | v1 | launches, shortcuts | `apps/hub/src/App.tsx` (legacy workspace) |
| `sport` | `personal-ecosystem-sport` | v3 | activities, trainings, planning, coach | `apps/sportapp/src/App.tsx` (legacy workspace) |
| `sidequest` | `personal-ecosystem-sidequest` | v3 | goals, habits, habitChecks, quests, settings, rewards | `apps/sidequest/src/App.tsx` (legacy workspace) |
| `lichaam` | `personal-ecosystem-lichaam` | — | days, profile | `modules/lichaam/storage.ts` |
| `dagboek` | `personal-ecosystem-dagboek` | — | entries | `modules/dagboek/storage.ts` |
| `voeding` | `personal-ecosystem-voeding` | v2+ | entries, products, settings, recipes, recipeIngredients, nutritionPlans, plannedMeals, links | `modules/voeding/storage.ts` |
| `kracht` | `personal-ecosystem-kracht` | — | exercises, templates, sessions | `modules/kracht/storage.ts` |
| `duur` | `personal-ecosystem-duur` | — | workouts, tracks, settings | `modules/duur/storage.ts` |
| `groei` (incl. Kennis) | `personal-ecosystem-groei` | v2 | Groei: goals, skills, habits, habitChecks, actions, evaluations, tenTen, settings, links · Kennis: sources, creators, highlights, insights, studyPrograms, learningLog | `modules/groei/storage.ts` |
| `financien` | `personal-ecosystem-financien` | v1 | transactions, categories, incomeSources, budgets, pots, manual, budgetScenarios, investmentPlans, investmentScenarios, planNotes, links | `modules/financien/storage.ts` |
| (sync) | `personal-ecosystem-sync` | — | syncboekhouding (journal) | `vault/syncJournalConfig.ts` |

Alle stores gebruiken `keyPath: 'id'`. Totaal 10 moduledatabases + 1 journaldatabase. Bij de kluis bestaat per database een versleutelde variant (`encryptedDatabaseName()`, `@ecosystem/storage`); `localData.ts` kent beide namen (wissen bij accountverwijdering/herstel).

Opmerkingen:
- Kennis heeft geen eigen database (deelt `-groei`); `modules/kennis/domain.ts` exporteert `KENNIS_STORES`, `modules/groei/storage.ts` herhaalt dezelfde lijst → twee plekken die gelijk moeten blijven (G-D3, F6-06).
- `dagboek`, `lichaam`, `kracht`, `duur` hebben niet-lege schema's maar geen meerversiemigraties in de gelezen regels (schemaversie niet afgeleid; **NEEDS VERIFICATION** per module).
- De drie legacy-modules (`hub`, `sport`, `sidequest`) leven in aparte workspaces en staan nog in de kluis-/back-upset (G-TD2, F3-12).

## 2. Kleine waarden in localStorage

Bron: `SEALABLE_LOCAL_VALUE_KEYS` in `vault/localData.ts`. In de kluisbuild worden deze versleuteld onder prefix `personal-ecosystem.sealed.`:

`hub.preferences`, `backup.last-export`, `reminders.settings`, `kracht.concept`, `dashboard.layout`, `dashboard.weather-location`, `dagboek.concept`, `notion-import.profiles`, plus `FORM_CONCEPT_KEYS` (`formConceptKeys.ts`). Kluisrecord en -instellingen (`vault.record`, `vault.settings`) blijven onversleuteld (bevatten alleen ingepakte sleutels/instellingen).

## 3. Dekking per laag

| Laag | Dekking | Bewijs |
|---|---|---|
| Centrale back-up/herstel | alle 10 modules in `MODULE_IDS` | `backup.ts`, `restore.ts` |
| Versleutelde opslag (kluisbuild) | alle databases uit `PERSONAL_ECOSYSTEM_DATABASE_CONFIGS` | `vault/encryptedModules.ts`, `encryptedStorage.test.ts` |
| Overzetting plaintext → versleuteld | alle configs, per record gecontroleerd | `encryptedModules.ts` (`plaintextRecordCounts`, `exportPlaintextBackup`) |
| Sync-adapter | alle opgegeven configs; elke store van elke config wordt vermeld in `list()`; unieke `appId` en databasenaam verplicht | `vault/encryptedSyncAdapter.ts` — **niet aangesloten op de app** (F2-03) |
| Syncboekhouding | eigen DB `personal-ecosystem-sync` | `vault/syncJournal.ts` — niet aangesloten |
| localStorage-waarden | versleuteld, **buiten** de sync-adapter (commentaar in adapter: kleine browserwaarden vallen er nog buiten) | `encryptedSyncAdapter.ts` |

## 4. Gaten (voor F2-03 en verder)

| ID | Bevinding | Gevolg | Taak |
|---|---|---|---|
| D-01 | Instellingen in localStorage (layout, voorkeuren, herinneringen, concepten, import-profielen) worden niet gesynchroniseerd | Na apparaatwissel ontbreken die instellingen; geen dataverlies van moduledata | F2-03 (besluit nodig: syncen of bewust lokaal) |
| D-02 | Geen generiek migratieraamwerk met upgrade-fixtures voor nieuwe stores/modules | Risico bij Career/Projects/Archive | F2-09 |
| D-03 | Kennis en Groei delen één database; sync-eenheid is de database, niet de module | Conflict-/herstelgranulariteit is Groei+Kennis samen | F6-06 |
| D-04 | `hub`-, `sport`- en `sidequest`-databases horen bij legacy workspaces; ownership t.o.v. nieuwe apps/Sport (ADR 0002) onbesloten | Dubbele sportdata mogelijk | F3-12, F8-02 |
| D-05 | Sync-adapter kent geen schemaversie per record | Oudere client kan nieuwere records niet herkennen | F2-03/F2-05 |
| D-06 | Nieuwe appdata (Career, Projects, Research, Archive, Daily Planner, Experiments) heeft geen store of eigenaar | Zie GAPS G-D1 | F9-01, F10-01, F11-01 |

## 5. Relaties tussen gegevens (leescontracten)

Cross-module lezen verloopt volgens ADR 0020 § 2 alleen via `dashboard/summary.ts` (aantallen, "vandaag ingevuld"). Koppelingen tussen modules gebruiken `links`-stores (`groei`, `voeding`, `financien`; ADR 0024). Verwijzingen zijn id-gebaseerd; een controle op verweesde links na sync/restore bestaat niet (G-I3, F12-03).

## 6. Wat dit document niet bewijst

Geen test of runtime-meting is uitgevoerd; schemaversies en migraties zijn alleen uit de gelezen regels afgeleid. Vooral `lichaam`, `dagboek`, `kracht` en `duur` zijn niet regel voor regel op migraties gecontroleerd.
