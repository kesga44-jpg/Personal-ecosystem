# PROJECT_AUDIT — actuele stand van Personal Ecosystem

**Peildatum:** 9 december 2026 · **Onderzocht:** `kesga44-jpg/Personal-ecosystem`, `main` @ `1a9a659` (P-6: voeg veilige sessievernieuwing toe, #128).
Dit document beschrijft uitsluitend aantoonbare informatie. Wat niet vanuit GitHub of een lokale, veilige run kon worden vastgesteld, staat als **NEEDS VERIFICATION**. Het plan staat in [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md), de gaps in [PROJECT_ARCHITECTURE_GAPS.md](PROJECT_ARCHITECTURE_GAPS.md), de voortgang in [PROJECT_STATUS.md](PROJECT_STATUS.md).

## 1. Werkwijze en bewijsniveaus

Onderzocht: Git-status en historie, open PR's en issues, GitHub Actions, `docs/STATUS.md`, `CHANGELOG.md`, `DATA_OWNERSHIP.md`, `DEVELOPMENT_ROADMAP.md`, `docs/accounts/P-6_IMPLEMENTATIE.md`, ADR 0020/0030/0031/0032 (volledig of kernpassages; ADR 0001–0029 niet allemaal regel voor regel gelezen), `package.json`, CI-workflow, bronstructuur van `apps/ecosystem`, `packages/*`, `db/pe`, `tools/*` en de E2E-specs.

Per bevinding wordt onderscheid gemaakt tussen: **code aanwezig** · **werkt** · **getest** (lokaal/CI) · **geaccepteerd** (door Kees) · **productievrijgave**. Een aanwezig bestand of groene build is geen bewijs van een compleet product.

Lokaal uitgevoerd (geen externe diensten, geen echte data): `npm ci`, `npx tsc --noEmit` (geslaagd), `npx vitest run` (64 testbestanden; 581 geslaagd, 4 overgeslagen, 0 mislukt in de herhaalrun). In een eerste, gelijktijdig met `npm ci`-nasleep gestarte run faalde eenmalig `apps/ecosystem/src/vault/session.test.ts:33`; de herhaling slaagde → mogelijk flaky (taak F0-07). De 4 overgeslagen tests zijn `it.skipIf(!url || !key)` in `vault/local-supabase.integration.test.ts` en draaien via `npm run test:p5:integration` in CI. Playwright-E2E en PostgreSQL-tests zijn lokaal **niet** gedraaid; hiervoor is de CI-uitkomst gebruikt.

## 2. Git, PR's en Actions

| Onderwerp | Bevinding | Bewijs |
|---|---|---|
| Werkmap | Schone kloon van `main`; geen lokale wijzigingen om te behouden | `git status -sb` |
| Laatste commit | `1a9a659` "P-6: voeg veilige sessievernieuwing toe (#128)" | `git log` |
| Open PR's | 0 | `gh pr list --state open` |
| Open issues | 0 | `gh issue list` |
| Remote branches | 117 naast `main` (o.a. 52 `kesga44-jpg-patch-*`, veel `feat/*`, `feature/p6-*`); alleen 4 zijn aantoonbaar via `--merged` opgenomen, de rest is waarschijnlijk squash-merged (NEEDS VERIFICATION) | `git branch -r` |
| CI op main | Workflow `ci` (job `verify`) success voor #128, #127 en #126; `pages build and deployment` success | `gh run list --branch main` (run 48315674484) |
| Branch protection | NEEDS VERIFICATION: API gaf 403 met het beschikbare token; STATUS.md beveelt verplichte `verify` aan | `gh api …/protection` |
| GitHub Projects | NEEDS VERIFICATION: geen projecten zichtbaar met het beschikbare token | `gh project list` |

CI (`.github/workflows/ci.yml`, Node 24): `npm ci` → runtime-audit (blokkerend) → volledige audit (waarschuwing) → `typecheck` → `npm test` → `test:auth` → `test:p5:integration` → PostgreSQL-simulatie `test:p5` → `build:all` → `check:dist` → Playwright (alleen Chromium) → `test:e2e`.

## 3. Huidige architectuur

- **Eén app, één origin (ADR 0020, B-17):** `apps/ecosystem` (React 19, strict TypeScript, Vite 7, vite-plugin-pwa) bevat modules Dashboard, Groei, Kennis, Financiën, Sport, Kracht, Duur, SIDEQUEST, Lichaam, Voeding, Dagboek en Back-up (`apps/ecosystem/src/modules.ts`). Routing met `react-router`; modules per pad.
- **Zeven installeerbare "apps" (optie A):** één manifest per app (`installableApps.ts`, `vite.config.ts`): Personal Ecosystem, Groei & Kennis, Financiën, Voeding, Sport, SIDEQUEST, Lichaam & Dagboek. Alle manifesten hebben `scope: '/'`, één service worker (`registerType: 'prompt'`, `navigateFallback: '/index.html'`), iconen alleen als SVG. Dit is **geen** zelfstandige PWA-architectuur zoals de productvisie vraagt (zie G-A1).
- **Opslag:** local-first, IndexedDB per module (`personal-ecosystem-<module>`; Kennis deelt `personal-ecosystem-groei`), `packages/storage` voor transacties, herstel en synchronisatievergrendeling. Centrale back-up met controlegetal en herstelcoördinator.
- **Cloudflare Worker `pe-hub`** (`apps/ecosystem/wrangler.jsonc`): statische assets, Worker alleen voor `/api/*` (Open Food Facts-doorgeefroute). `preview_urls: false`. Live deployment niet gecontroleerd (NEEDS VERIFICATION).
- **Supabase:** eigen PE-project en eigen PE-account (ADR 0032, 2026-12-08). Schema `pe` in `db/pe/001_pe_schema.sql` met PostgreSQL-tests `db/pe/test`; `supabase/config.toml` voor lokale tests. Live isolatie niet bewezen (P-5).
- **Beveiliging (alleen in testbuild `build:vault`, `VITE_PE_VAULT=1`):** kluis (wachtwoord + verplichte herstelcode), versleutelde IndexedDB, inactiviteitsvergrendeling (15 min, 5–60), afmeldbarrière, concept-invoer bewaren bij vergrendelen. De productiebuild bevat **geen** kluiscode (`main.tsx`, `vite.config.ts`).
- **Legacy workspaces:** `apps/hub`, `apps/sportapp`, `apps/sidequest` bestaan nog en worden gebouwd in `build:all`; `apps/ecosystem` importeert Hub-code (`modules/dashboard.tsx`).
- **Samen Thuis, Coach, K-B:** niet in deze repository aangeraakt; eigenaarschap volgens `DATA_OWNERSHIP.md`, ADR 0002, 0026, K-A/K-B/K-C.

## 4. P-6 en de beveiligingsketen

P-6 is **niet afgerond**. Bewezen in de repository:

| Onderdeel | Status | Bewijs |
|---|---|---|
| Lokale kluis (testbuild) | PARTIAL | `vault/*`, `tests/e2e/vault-*.spec.ts`, CI |
| `SessionAccess` (in-memory, exact aal2-token, klokbeveiliging) | DISCONNECTED | `vault/sessionAccess.ts` — geen importeur buiten `peAccount.ts`/`peAuth.ts` |
| `PeAccount` (aanmelden, aanmaken, TOTP, `refreshSession()`) | PARTIAL | `vault/peAccount.ts` — sinds #133 aangesloten via `AccountGate`/`VaultEntry` (opt-in); `refreshSession()` nog niet gebruikt (F1-03) |
| `PeLogin` scherm | PARTIAL | `vault/PeLogin.tsx` — sinds #133 gebruikt door `AccountGate.tsx` in de vault-build, alleen bij ingestelde `VITE_PE_AUTH_URL`/`VITE_PE_AUTH_KEY` |
| Sync-transport, vault-transport, versleutelde sync-adapter, sync-journal | DISCONNECTED | `peSyncTransport.ts`, `peVaultTransport.ts`, `encryptedSyncAdapter.ts`, `syncJournal.ts`: geen importeurs buiten tests; `vault/sync.ts` zegt "Niet aangesloten op de app" |
| Sessievernieuwing in de app | DISCONNECTED | `P-6_IMPLEMENTATIE.md`: "dit is nog niet aangesloten"; `refreshSession()` wordt nergens in de UI aangeroepen |
| Automatische vergrendeling bij sessiefout | NOT STARTED | `P-6_IMPLEMENTATIE.md`: "Automatische kluisvergrendeling en UI-aansluiting ontbreken nog" |
| Afmelden | BLOCKED | staat uit tot sync wijzigingen kan bevestigen (STATUS.md) |
| Productie-authenticatie, live sync, iOS-opslag | NEEDS VERIFICATION → niet bewezen | STATUS.md, ADR 0032 |
| Lokale Auth/TOTP- en sync-integratietests | CI getest (lokale Supabase, synthetisch) | `tools/p6-auth`, `tools/p5-integration`, CI `test:auth`, `test:p5:integration` |

Poorten (STATUS.md, ADR 0021/0032): P-1 goedgekeurd; P-2 gedeeltelijk (handmatige hersteltest en Storage open); P-3 uitgevoerd; P-4 heroverwegen na ADR 0032; P-5 schema bestaat, live isolatie niet bewezen; P-6 open.

## 5. Statusclassificatie per functionaliteit

Statusdefinities volgens de opdracht. **COMPLETE** betekent hier: geïmplementeerd en aantoonbaar getest (unit en/of E2E in CI) **binnen de bestaande lokale applicatie**; het betekent niet dat Kees het accepteerde voor de visie of dat het productievrij is. Verwijzingen: `M/` = `apps/ecosystem/src/modules/`, `E2E` = `tests/e2e/ecosystem.spec.ts`.

### 5.1 Home

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-001 | A. Welcome Dashboard (begroeting, datum, reflectie, prioriteit) | PARTIAL | `dashboard/WidgetDashboard.tsx`, widget `today`; begroeting/reflectie/prioriteit niet aangetroffen |
| FM-002 | B. Daily Focus (taken, gewoontes, afspraken, trainingen, studie) | PARTIAL | widgets `today`, `habits-heatmap`, `streaks`; geen taken/afspraken/studiemomenten |
| FM-003 | C. Personal Growth-blok | PARTIAL | widget `groei`; alleen tellers (ADR 0020 § 2) |
| FM-004 | D. Health & Fitness-blok | PARTIAL | widgets `lichaam`, `kracht`, `duur`; alleen "vandaag ingevuld"/tellers; geen gewicht/slaap-waarden |
| FM-005 | E. Finance & Wealth-blok | PARTIAL | widget `financien`; geen netto-inkomen/vermogen |
| FM-006 | F. Knowledge & Learning-blok | PARTIAL | widget `kennis`; tellers |
| FM-007 | G. Quick Actions | NOT STARTED | geen quick actions in `dashboard/` of `apps/hub` gevonden |
| FM-008 | H. Applications-overzicht | PARTIAL | widget `apps`; E2E "dashboardwidget opent Sport…"; sluit nog niet aan op 7 vision-apps |
| FM-009 | Widgets aanpassen (volgorde/zichtbaarheid) | COMPLETE | `dashboard/widgets.ts`, E2E "widgets aanpassen" |
| FM-010 | Weekreview, herinneringen, weer | COMPLETE | `dashboard/review.ts`, `reminders/*`, `weather.ts`; unit + E2E |
| FM-011 | Design conform referentie (dashboard-v63), responsive | NEEDS VERIFICATION | redesign in #127; referentie niet te vergelijken zonder visuele review |

### 5.2 Personal Growth

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-101 | Goals (doelen, subdoelen) | COMPLETE | `M/groei/domain.ts` (+test), E2E "Groei: doel met subdoel…" |
| FM-102 | Habits (gewoontes, checks) | COMPLETE | idem |
| FM-103 | Daily Planner | NOT STARTED | geen route/domein |
| FM-104 | Tasks | PARTIAL | "Acties" (`/acties`) zonder deadline/prioriteit/herhaling |
| FM-105 | Projects | NOT STARTED | — |
| FM-106 | Challenges (persoonlijk) | PARTIAL | SIDEQUEST-quests (`modules/quest.tsx`); huishoud-challenges blijven Samen Thuis (ADR 0003) |
| FM-107 | Journal | PARTIAL | bestaat als eigen module Dagboek (eigenaar nog te bepalen, F5-07) |
| FM-108 | Experiments | NOT STARTED | — |
| FM-109 | Progress (consistentie, bijsturen) | PARTIAL | overzicht en evaluaties; zes visievragen niet volledig gedekt |
| FM-110 | Growth System 1-1-5-3-1-35-30-5-10-10 en 10/10-regel | COMPLETE | `M/groei/domain.ts` en `domain.test.ts`; letterlijke controle tegen brondocument nog open (F5-01) |
| FM-111 | Vijfstappenstudiemethode | COMPLETE | `M/kennis` (studieprogramma), E2E "Kennis: … studieprogramma" |

### 5.3 Health & Fitness

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-201 | Health Dashboard | PARTIAL | Lichaam-overzicht + dashboardblokken; geen geïntegreerd gezondheidsdashboard |
| FM-202 | Body Tracking | COMPLETE | `M/lichaam/*`, E2E "Lichaam: meting invoeren…" |
| FM-203 | Nutrition | PARTIAL | eetdagboek met productzoeker en barcode; micronutriënten niet aangetroffen |
| FM-204 | Meal Planner (+ tijdelijk afgeleid boodschappenlijstje) | COMPLETE | `M/voeding/mealplan.ts`, `autoplan.ts`; E2E; geen boodschappenhistorie |
| FM-205 | Recipes | COMPLETE | `M/voeding/recipes.ts`; E2E |
| FM-206 | Training (kracht) | COMPLETE | `M/kracht/*`; E2E |
| FM-207 | Cardio / hardlopen / FIT-TCX-GPX | COMPLETE | `M/duur/*`; E2E "Duur: FIT, TCX en GPX importeren" |
| FM-208 | Performance (prestaties, belasting) | PARTIAL | records in Kracht; geen belastingsregistratie/prestatiemodel |
| FM-209 | Recovery | PARTIAL | slaap/herstelvelden in Lichaam; geen herstelmodel |
| FM-210 | Progress | PARTIAL | trends per module |
| FM-211 | Sport-coach (regelgebaseerd) | COMPLETE | `docs/COACH.md`, E2E "Sport-coach…" |

### 5.4 Finance & Wealth

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-301 | Financial Dashboard | PARTIAL | `Overzicht` + rapportage; trends beperkt |
| FM-302 | Income | PARTIAL | `IncomeSource`/`IncomeType`; inkomensontwikkeling niet aangetroffen |
| FM-303 | Expenses | PARTIAL | transacties, categorieën, rapportage; terugkerende uitgaven niet aangetroffen |
| FM-304 | Budget | COMPLETE | `M/financien`; E2E |
| FM-305 | Savings | PARTIAL | spaarpotten gekoppeld aan Groei-doelen (E2E); deadlines/scenario's NEEDS VERIFICATION |
| FM-306 | Wealth (vermogensontwikkeling) | BLOCKED | scope-ADR nodig: geen portefeuilleadministratie in PE (K-B; F7-05) |
| FM-307 | Investment Plan (strategie, allocatie, risico, inleg, scenario's, notities) | COMPLETE | `InvestmentPlan`, `AllocationItem`, `InvestmentScenario`, `PlanNote`; E2E; uitsluitend planning |
| FM-308 | Financial Goals | PARTIAL | koppeling aan Groei-doelen; eigenaarschap Finance vs Growth nog te besluiten (F7-04) |
| FM-309 | Scenarios | PARTIAL | `BudgetScenario`, `InvestmentScenario`; spaarscenario's NEEDS VERIFICATION |
| FM-310 | Money Manual | PARTIAL | structuur en secties aanwezig; inhoud door Kees |
| FM-311 | Portefeuilleadministratie (posities, transacties, waarden, rendement) in PE | RESTRICTED | blijft Samen Thuis (K-B, `DATA_OWNERSHIP.md`) |
| FM-312 | Gezamenlijke huishoudfinanciën, weekmenu, boodschappenhistorie, huishoud-challenges | RESTRICTED | blijven Samen Thuis |

### 5.5 Career & Business

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-401 | Career Goals | NOT STARTED | geen career-module (`grep` op career/carrière/salaris/solliciteren: geen module) |
| FM-402 | Salary Development | NOT STARTED | — |
| FM-403 | Employment Conditions | NOT STARTED | alleen als kennis in Money Manual |
| FM-404 | Negotiations | NOT STARTED | alleen als kennis in Money Manual |
| FM-405 | Skills | PARTIAL | `Skill` in Groei; eigenaar bij Career te bepalen (F9-05) |
| FM-406 | Competencies | NOT STARTED | — |
| FM-407 | Education | NOT STARTED | — |
| FM-408 | Applications | NOT STARTED | — |
| FM-409 | Network | NOT STARTED | persoonsgegevens van anderen: ADR 0028 |
| FM-410 | Side Income | NOT STARTED | — |
| FM-411 | Entrepreneurship | NOT STARTED | — |
| FM-412 | Business Projects | NOT STARTED | — |
| FM-413 | Opportunity-beoordeling (netto-opbrengst per uur) | NOT STARTED | — |

### 5.6 Knowledge & Development

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-501 | Knowledge Base (bibliotheek, inzichten) | COMPLETE | `M/kennis/*`; E2E |
| FM-502 | Books | COMPLETE | bron-type; E2E |
| FM-503 | Courses | PARTIAL | bron-type "cursus"; geen cursusstructuur |
| FM-504 | Study Notes (highlights, notities) | COMPLETE | E2E "Kennis: notities bij bron en highlight" |
| FM-505 | Research | NOT STARTED | — |
| FM-506 | Podcasts | COMPLETE | bron-type |
| FM-507 | Insights | COMPLETE | E2E |
| FM-508 | References | NOT STARTED | — |
| FM-509 | Football Knowledge (categorie/filter, geen eigen app) | COMPLETE | categorie Voetbal (STATUS.md, `domain.ts`) |
| FM-510 | Koppeling aan doelen | COMPLETE | E2E "bron met doel" |
| FM-511 | Koppeling aan projecten/andere apps | NOT STARTED | afhankelijk van Projects |
| FM-512 | Zoeken | PARTIAL | zoeken per scherm; geen globale kennis-zoek |

### 5.7 Projects & Experiences

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-601 | Personal Projects | NOT STARTED | — |
| FM-602 | Experiences | NOT STARTED | — |
| FM-603 | Life Goals | NOT STARTED | gewone doelen bestaan in Groei |
| FM-604 | Challenges | PARTIAL | zie FM-106 |
| FM-605 | Milestones | NOT STARTED | — |
| FM-606 | Project Planning | NOT STARTED | — |
| FM-607 | Evaluations | PARTIAL | evaluaties in Groei |
| FM-608 | Reflections | PARTIAL | Dagboek |

### 5.8 Archive

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-701 | Completed Projects | NOT STARTED | — |
| FM-702 | Historical Goals | NEEDS VERIFICATION | goalstatus aanwezig; archiefweergave niet gevonden |
| FM-703 | Archived Notes | NOT STARTED | geen archiefvlag in `domain.ts` |
| FM-704 | Completed Experiments | NOT STARTED | — |
| FM-705 | Historical Information / zoeken | NOT STARTED | — |

### 5.9 Platform, PWA en beveiliging

| ID | Functionaliteit | Status | Bewijs en kanttekening |
|---|---|---|---|
| FM-801 | Zelfstandige app-identiteit (manifest/naam/kleur) | PARTIAL | 7 manifesten, geen eigen scope; PNG-iconen ontbreken |
| FM-802 | Eigen werkruimte en navigatie per app | PARTIAL | modules met eigen navigatie op één origin; tabisolatie E2E |
| FM-803 | Data-isolatie tussen apps | PARTIAL | eigen IndexedDB per module; Kennis deelt Groei-DB |
| FM-804 | Offline werking | PARTIAL | E2E "start offline na het eerste bezoek"; alleen Chromium; niet per app |
| FM-805 | Installatie (desktop/Android/iOS) | NEEDS VERIFICATION | manifesttests; iOS/Android niet bewezen |
| FM-806 | Cross-app navigatie | PARTIAL | modulewisselaar, widgetlinks |
| FM-807 | Centrale back-up/herstel | COMPLETE | `backup.ts`, `restore.ts`, E2E |
| FM-808 | Account verplicht (ADR 0030) | DOCUMENTED | in productiebuild niet afgedwongen |
| FM-809 | Supabase Auth-aanmelding (PeLogin/PeAccount) | PARTIAL | opt-in poort sinds #133; zie § 4 |
| FM-810 | TOTP/MFA verplicht | DISCONNECTED | flow en lokale tests bestaan; niet in app |
| FM-811 | Sessiebeheer en sessievernieuwing | DISCONNECTED | zie § 4 |
| FM-812 | Lokale kluis (wachtwoord + herstelcode) | PARTIAL | alleen testbuild; getest in CI |
| FM-813 | Automatische vergrendeling | PARTIAL | inactiviteit ja; sessie-gebonden nee |
| FM-814 | Lokale versleuteling | PARTIAL | alleen testbuild |
| FM-815 | Synchronisatie (transport, adapter, journal) | DISCONNECTED | zie § 4 |
| FM-816 | Conflictbehandeling in de UI | NOT STARTED | adapterregels (#113/#114) aanwezig; geen UI |
| FM-817 | Accountverwijdering/export/herstelcode (ADR 0019/0029) | NEEDS VERIFICATION | branches `feature/p6-account-removal`, `feature/p6-export-snapshot` bestaan; status in `main` niet vastgesteld |
| FM-818 | Cloudflare Worker `pe-hub` (productie) | NEEDS VERIFICATION | config aanwezig, `index.test.ts`; live niet gecontroleerd |
| FM-819 | Supabase-schema `pe` | PARTIAL | `db/pe/001_pe_schema.sql`, `test:p5` in CI; live isolatie niet bewezen |
| FM-820 | Productie-authenticatie en live synchronisatie | BLOCKED | geen productietoestemming; ADR 0032 |
| FM-821 | P-4 isolatie na eigen project | BLOCKED | beoordeling door Kees nodig |
| FM-822 | Sport & Training overdracht (G-SPORT) | RESTRICTED | blijft in Samen Thuis tot afzonderlijke goedkeuring |
| FM-823 | Club-/team-/spelersgegevens in PE | RESTRICTED | Coach is eigenaar |
| FM-824 | Notion-importvoorbereiding (importpagina, mappers, droogloop) | PARTIAL | `import/notion/*`; mappers Groei/Kennis/recepten/Sport/Kracht |
| FM-825 | Echte Notion-import | BLOCKED | pas na P-6 en alle poorten |

### 5.10 Telling

De telling is controleerbaar met het commando `grep -E "^\| FM-" docs/PROJECT_AUDIT.md | awk -F'|' '{gsub(/^ +| +$/,"",$4); print $4}' | sort | uniq -c`.

| Status | Aantal |
|---|---|
| COMPLETE | 22 |
| PARTIAL | 40 |
| DISCONNECTED | 3 |
| DOCUMENTED | 1 |
| NOT STARTED | 29 |
| BLOCKED | 4 |
| RESTRICTED | 4 |
| NEEDS VERIFICATION | 5 |
| **Totaal** | **108** |

Toelichting: aantallen betreffen de in dit document geïnventariseerde functionaliteiten (visie-items plus platform-/beveiligingsonderdelen), niet alle denkbare deelfuncties. Dit is een inventaris met één regel per visie-onderdeel; "COMPLETE" is hier de lokale, geteste implementatie, niet productievrijgave.

## 6. Modulematrix (backend, frontend, opslag, offline, sync, tests)

| Module | Frontend | Backend/Cloud | Opslag | Offline | Sync | Unit-testbestanden | E2E | Bekende bugs |
|---|---|---|---|---|---|---|---|---|
| Dashboard | ja | nee (Open-Meteo extern; Worker alleen `/api/*`) | localStorage + IndexedDB (lezen) | ja (SW) | nee | 6 | ja | geen vastgelegd |
| Groei | ja | nee | IndexedDB | ja | niet aangesloten | 2 | ja | geen vastgelegd |
| Kennis | ja | nee | IndexedDB (gedeeld met Groei) | ja | niet aangesloten | 1 | ja | geen vastgelegd |
| Financiën | ja | nee | IndexedDB | ja | niet aangesloten | 1 | ja | geen vastgelegd |
| Voeding | ja | Worker-proxy Open Food Facts | IndexedDB | gedeeltelijk (zoeken online) | niet aangesloten | 5 | ja | geen vastgelegd |
| Sport/Kracht/Duur | ja | wger/OSM-tegels extern | IndexedDB | gedeeltelijk | niet aangesloten | 5 | ja | geen vastgelegd |
| SIDEQUEST | ja | nee | IndexedDB | ja | niet aangesloten | in sidequest-/integratietests | ja | geen vastgelegd |
| Lichaam/Dagboek | ja | nee | IndexedDB | ja | niet aangesloten | 2 | ja | geen vastgelegd |
| Back-up/herstel | ja | nee | bestand | n.v.t. | n.v.t. | 2 | ja | zie bekende beperkingen STATUS.md (herstelmarkering in ander tabblad) |
| Kluis/account | PeLogin niet gebruikt | Supabase (lokaal getest) | versleutelde IndexedDB | n.v.t. | niet aangesloten | 13 | ja (testbuild) | mogelijk flaky `session.test.ts:33` |

Bekende beperkingen volgens `docs/STATUS.md`: tab-herstelmarkering, Cloudflare-previewbuilds falen op PR-branches, `test:p5:integration` bewijst geen productie-isolatie.

## 7. Tests en acceptatie-bewijs

| Niveau | Bewijs | Status |
|---|---|---|
| Lokaal getest | `tsc --noEmit` geslaagd; vitest 581 geslaagd/4 overgeslagen (9 dec 2026) | aantoonbaar, eigen run |
| CI getest | `ci` success op main (run 48315674484), omvat unit, `test:auth`, `test:p5:integration`, `test:p5`, builds, `check:dist`, Playwright | aantoonbaar via `gh run list` |
| Browser getest | Playwright, alleen Chromium; WebKit/Firefox niet | beperkt |
| Database getest | PostgreSQL-simulatie en lokale Supabase in CI; geen live database | beperkt |
| Productie getest | geen | niet bewezen |
| Gebruikersacceptatie | per PR door Kees gemerged; geen formele acceptatie per visie-onderdeel | NEEDS VERIFICATION |

E2E-telling: ca. 86 `test(`-aanroepen in `tests/e2e/*.spec.ts`; STATUS.md meldt 144 E2E-tests na #99. De verschillen (geparametriseerde of gegenereerde tests) zijn niet gereconcilieerd → NEEDS VERIFICATION (taak F0-05).

## 8. Risico's

| ID | Risico | Impact | Bron |
|---|---|---|---|
| R-01 | Productievisie (zelfstandige apps) conflicteert met ADR 0020 (één app, één origin) | Herbouw van routing, SW, opslag en auth; besluit nodig | ADR 0020 vs. productvisie |
| R-02 | P-6-bouwstenen zijn niet aangesloten; verkeerd aansluiten kan sessie/kluis/data schaden | Beveiligings- of dataverlies | `P-6_IMPLEMENTATIE.md` |
| R-03 | Geen bewijs van iOS-installatie en opslagpersistentie; Safari kan lokale data opruimen | Dataverlies zonder sync | STATUS.md; geen `storage.persist()` in code |
| R-04 | Lokaal-first zonder sync in productie: gegevens bestaan alleen op één apparaat | Dataverlies bij apparaatverlies | `docs/STATUS.md` |
| R-05 | Home-eisen (gewicht, inkomen e.d.) botsen met dataminimalisatie in ADR 0020 § 2 | Ontwerpbesluit nodig | ADR 0020, productvisie § 4 |
| R-06 | Wealth/vermogen en Financial Goals kunnen een tweede bron van waarheid of portefeuilleadministratie worden | Architectuurconflict met K-B/Samen Thuis | `DATA_OWNERSHIP.md` |
| R-07 | Sport-modules in PE naast "Sport & Training blijft in Samen Thuis" (ADR 0002) | Dubbele sportdata, G-SPORT-conflict | ADR 0002 |
| R-08 | Branch protection niet geverifieerd; veel oude branches | Onbedoelde merge zonder groene CI | §2 |
| R-09 | Alleen Chromium in E2E | Safari/Firefox-regressies onopgemerkt | `playwright.config.ts` |
| R-10 | Mogelijk flaky test in kluislaag | Valse CI-fouten of verborgen race | §1 |

## 9. Technische schulden

- Verouderde documentatie: `docs/STATUS.md` (testtelling "na #99", modulestand 30 nov), `DATA_OWNERSHIP.md` (Hub/`hub.*`, "project A"), `docs/implementation-audit.md` (historisch, gemarkeerd).
- Legacy workspaces `apps/hub`, `apps/sportapp`, `apps/sidequest` blijven in `build:all`.
- Kennis en Groei delen één IndexedDB.
- Iconen alleen SVG (iOS vraagt PNG `apple-touch-icon`).
- Geen `navigator.storage.persist()`.
- Geen globale zoekfunctie, geen archiefmodel, geen generiek migratieraamwerk dat nieuwe modules afdwingt.
- 117 remote branches, waarvan 52 `kesga44-jpg-patch-*`.

## 10. NEEDS VERIFICATION (volledig)

1. Branch protection op `main` (403).
2. GitHub Projects en eventuele projectrechten van het token.
3. Live deployment van `pe-hub` en de PE-Supabase-projecten (niet gecontroleerd; geen productieacties).
4. Status van `feature/p6-account-removal`, `feature/p6-export-snapshot` e.a. in `main` (ADR 0019/0029).
5. Letterlijke Growth System-regel (brondocument niet in repository gecontroleerd).
6. E2E-testtelling en lokale Playwright-run.
7. iOS/Android-installatie en opslag; Home-visuele conformiteit met referentie.
8. Formele acceptatie door Kees per visie-onderdeel.
9. Micronutriënten, spaarscenario's en archiefweergave van afgeronde doelen.
10. Of de 117 remote branches onverwerkte wijzigingen bevatten.

## 11. Bronverwijzingen

`docs/STATUS.md` · `docs/accounts/P-6_IMPLEMENTATIE.md` · `docs/adr/0020`, `0030`, `0031`, `0032` · `DATA_OWNERSHIP.md` · `DEVELOPMENT_ROADMAP.md` · `.github/workflows/ci.yml` · `apps/ecosystem/src/{main.tsx,modules.ts,installableApps.ts,vault/*,dashboard/*,modules/*}` · `apps/ecosystem/vite.config.ts`, `wrangler.jsonc` · `db/pe/*` · `tools/{p5-integration,p6-auth}` · `tests/e2e/*.spec.ts` · GitHub Actions run 48315674484.
