# PROJECT_STATUS — actueel projectoverzicht

**Peildatum:** 9 december 2026 · **Basis:** `main` @ `1a9a659` ("P-6: voeg veilige sessievernieuwing toe (#128)") · **CI op main:** run 48315674484, `ci` = success (7m12s).

Dit document geeft alleen de voortgang. Taken en bewijs: [PROJECT_CHECKLIST.md](PROJECT_CHECKLIST.md); volgorde: [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md); bestaande situatie en featuretelling: [PROJECT_AUDIT.md](PROJECT_AUDIT.md). De bestaande [docs/STATUS.md](STATUS.md) blijft de centrale module- en poortstatus.

## Totale voortgang

Percentage = afgeronde taken ÷ totaal aantal taken in de checklist. Controle: `grep -c "^- \[x\]" docs/PROJECT_CHECKLIST.md` en `grep -c "^- \[.\]" docs/PROJECT_CHECKLIST.md`. De afgeronde taken zijn baseline-taken (op `main` geleverd, beperkt tot wat is geleverd); **P-6 is niet afgerond** (F1-15 staat open).

| Totaal | Afgerond | Open (klaar of wachtend) | Goedkeuring nodig | Geblokkeerd | Voortgang |
|---|---|---|---|---|---|
| 145 | 13 | 103 | 15 | 14 | 9.0% |

Uitsplitsing open taken: **21 direct startbaar** (alle afhankelijkheden afgerond, geen poort), **82 wachten** op een afhankelijkheid. "Goedkeuring nodig" = alle afhankelijkheden klaar maar eerst akkoord van KEES nodig; "geblokkeerd" = expliciete poort/besluit ontbreekt.

## Voortgang per fase

| Fase | Naam | Totaal | Afgerond | Open | Goedkeuring nodig | Geblokkeerd | Voortgang |
|---|---|---|---|---|---|---|---|
| 0 | Projectfundament | 11 | 1 | 7 | 3 | 0 | 9.1% |
| 1 | Account en beveiliging | 16 | 2 | 8 | 2 | 4 | 12.5% |
| 2 | Local-first en synchronisatie | 13 | 2 | 9 | 1 | 1 | 15.4% |
| 3 | Zelfstandige applicatiearchitectuur | 14 | 1 | 9 | 0 | 4 | 7.1% |
| 4 | Personal Ecosystem Home | 10 | 1 | 8 | 1 | 0 | 10.0% |
| 5 | Personal Growth | 11 | 1 | 9 | 1 | 0 | 9.1% |
| 6 | Knowledge & Development | 8 | 1 | 7 | 0 | 0 | 12.5% |
| 7 | Finance & Wealth | 11 | 1 | 7 | 2 | 1 | 9.1% |
| 8 | Health & Fitness | 9 | 1 | 6 | 1 | 1 | 11.1% |
| 9 | Career & Business | 9 | 0 | 8 | 1 | 0 | 0.0% |
| 10 | Projects & Experiences | 5 | 0 | 4 | 1 | 0 | 0.0% |
| 11 | Archive | 4 | 0 | 3 | 1 | 0 | 0.0% |
| 12 | Integratie | 5 | 0 | 5 | 0 | 0 | 0.0% |
| 13 | PWA en mobiele optimalisatie | 6 | 0 | 6 | 0 | 0 | 0.0% |
| 14 | Data-import | 6 | 1 | 2 | 1 | 2 | 16.7% |
| 15 | Eindcontrole en productievoorbereiding | 7 | 1 | 5 | 0 | 1 | 14.3% |

## Voortgang per prioriteit

| Prioriteit | Totaal | Afgerond | Open | Goedkeuring nodig | Geblokkeerd |
|---|---|---|---|---|---|
| P0 | 31 | 2 | 15 | 6 | 8 |
| P1 | 41 | 6 | 24 | 7 | 4 |
| P2 | 55 | 5 | 47 | 1 | 2 |
| P3 | 18 | 0 | 17 | 1 | 0 |

## Voortgang per verantwoordelijke

| Verantwoordelijke | Totaal | Afgerond | Open | Goedkeuring nodig | Geblokkeerd |
|---|---|---|---|---|---|
| KEES | 31 | 1 | 17 | 7 | 6 |
| COPILOT | 96 | 12 | 75 | 1 | 8 |
| CHATGPT | 18 | 0 | 11 | 7 | 0 |

## Voortgang per applicatie

| Applicatie | Totaal | Afgerond | Open | Goedkeuring nodig | Geblokkeerd |
|---|---|---|---|---|---|
| Platform | 32 | 3 | 21 | 3 | 5 |
| Account | 16 | 2 | 8 | 2 | 4 |
| Opslag | 13 | 2 | 9 | 1 | 1 |
| Home | 10 | 1 | 8 | 1 | 0 |
| Personal Growth | 11 | 1 | 9 | 1 | 0 |
| Knowledge | 8 | 1 | 7 | 0 | 0 |
| Finance | 11 | 1 | 7 | 2 | 1 |
| Health | 9 | 1 | 6 | 1 | 1 |
| Career | 9 | 0 | 8 | 1 | 0 |
| Projects | 5 | 0 | 4 | 1 | 0 |
| Archive | 4 | 0 | 3 | 1 | 0 |
| Integratie | 5 | 0 | 5 | 0 | 0 |
| PWA | 6 | 0 | 6 | 0 | 0 |
| Import | 6 | 1 | 2 | 1 | 2 |

## Afgeronde taken (baseline)

- F0-00 — Basisdocumentatie: 32 ADR's, STATUS, DATA_OWNERSHIP, DEPLOYMENT, SECURITY aanwezig
- F1-00 — Lokale kluis (testbuild): aanmaken, herstelcode, openen, wachtwoord wijzigen, versleutelde IndexedDB, inactiviteitsvergrendeling, afmeldbarrière
- F1-01 — Bouwstenen gemerged: PeAuth-verifier, PeAccount, PeLogin, SessionAccess, `refreshSession()` (#120, #125, #126, #128) — NIET aangesloten
- F2-00 — Lokale IndexedDB per module + centrale back-up/herstel met controlegetal en herstelvergrendeling
- F2-01 — Versleutelde sync-bouwstenen gemerged: adapter, journal, transports, lokale Supabase-integratietest (#116, #117, #121, #123, #124) — NIET aangesloten
- F3-00 — Zeven installeerbare apps (optie A): eigen manifest-id, naam, kleur, startpad; één origin, één service worker, scope `/`
- F4-00 — Widgetdashboard: module-samenvattingen, aanpasbare volgorde/zichtbaarheid, weekreview, herinneringen, weer, appsnelkoppelingen
- F5-00 — Groei: doelen/subdoelen, acties, gewoontes+checks, vaardigheden, evaluaties, Growth System (1-1-5-3-1-35-30-5-10-10), 10/10-regel; SIDEQUEST-quests en beloningen
- F6-00 — Kennis: bronnen (boek/cursus/podcast/…), highlights+notities, inzichten, acties in Groei, vijfstappenprogramma, logboek, makers, analyse; categorie Voetbal
- F7-00 — Financiën: transacties, categorieën, inkomstenbronnen, budgetten, spaarpotten, rapportage, Money Manual, Investment Plan (planning)
- F8-00 — Lichaam (metingen, slaap, profiel), Voeding (dagboek, producten+barcode, recepten, plannen, afgeleide boodschappenlijst, autoplanner), Sport/Kracht/Duur (incl. FIT/TCX/GPX)
- F14-00 — Notion-importvoorbereiding: importpagina, mappers Groei/Kennis, receptmappers, droogloop, rapport, terugdraaiplan — geen echte import
- F15-00 — CI `verify`: audit, typecheck, vitest, `test:auth`, `test:p5:integration`, `test:p5` (PostgreSQL), builds, `check:dist`, Playwright (Chromium)

## Geblokkeerde taken

- F1-12 (KEES) — P-5 live isolatie aantonen (schema `pe`, API-blootstelling); migratie niet herhalen — _wacht op P-4-besluit en afzonderlijke toestemming voor live test_
- F1-13 (KEES) — Productie-authenticatieproef (PE-Auth, TOTP, synthetisch account) met afzonderlijke goedkeuring — _productieconfiguratie vereist expliciet akkoord (ADR 0032)_
- F1-14 (KEES) — Productieconfiguratie (publishable key, build met kluis, Cloudflare) vrijgeven — _geen productiewijziging zonder expliciete goedkeuring_
- F1-15 (KEES) — P-6 formeel afronden: alle onderdelen + poorten P-2..P-5 + livegang — _P-6 wordt nooit afgerond op basis van alleen de sessievernieuwing_
- F2-12 (COPILOT) — Live sync-proef uitvoeren en vastleggen — _wacht op F2-11_
- F3-05 (COPILOT) — Appschil per applicatie: eigen entrypoint, navigatie, layout en werkruimte volgens ADR — _wacht op F3-04_
- F3-06 (COPILOT) — Manifesten per app: eigen scope, PNG-iconen (maskable + apple-touch), shortcuts, screenshots — _wacht op F3-04_
- F3-07 (COPILOT) — Service-worker-strategie per app (precache, updateprompt, versiebeheer) — _wacht op F3-04_
- F3-08 (COPILOT) — Gedeelde infrastructuur: auth/vault/sync/UI als packages zonder appafhankelijkheden (bestaand: core, storage, ui) — _wacht op F3-04_
- F7-06 (COPILOT) — Wealth-onderdeel implementeren volgens F7-05 — _wacht op ADR F7-05_
- F8-07 (COPILOT) — Groeperen in één Health & Fitness-app (nu Voeding, Sport en Lichaam & Dagboek apart installeerbaar) — _wacht op F3-04/F3-05_
- F14-04 (COPILOT) — Importvrijgavechecklist (P-6 compleet, back-up, mapping akkoord) — _echte import pas na P-6 en alle poorten_
- F14-05 (KEES) — Echte Notion-import (door Kees, in de app, na expliciete toestemming) — _geen echte import voordat P-6 en alle poorten zijn afgerond_
- F15-06 (KEES) — Eindacceptatie per app en productievrijgave — _productievrijgave alleen door Kees_

## Taken die eerst goedkeuring van KEES nodig hebben

- F0-01 (KEES) — Review en akkoord op de PROJECT_*-documenten van deze audit — _Kees beoordeelt de featurebranch; Copilot merget niet_
- F0-03 (KEES) — Voorstel GitHub Project-board beoordelen (zie PROJECT_DEPENDENCIES.md § Project-board) — _aanmaken van een Project vereist akkoord; het gebruikte token had geen projectrechten_
- F0-04 (KEES) — Branch protection op main met verplichte `verify` (aanbeveling in STATUS.md) — _externe GitHub-instelling_
- F0-05 (COPILOT) — STATUS.md actualiseren: testtelling ("stand na #99"), datum module-details, verwijzing naar PROJECT_STATUS.md — _wijzigt bestaand centraal document_
- F0-06 (COPILOT) — DATA_OWNERSHIP.md bijwerken voor ADR 0032 (eigen PE-project) en verouderde Hub-/`hub.*`-/`quest.*`-rijen — _wijzigt bestaand centraal document_
- F0-08 (COPILOT) — Opruimvoorstel voor 117 remote branches naast main (o.a. 52 `kesga44-jpg-patch-*`; squash-merges maken `--merged` onbetrouwbaar); niets verwijderen zonder akkoord — _verwijderen vereist expliciete goedkeuring_
- F0-09 (COPILOT) — Oorzaak Cloudflare-preview-buildfouten op PR-branches onderzoeken (bekend in STATUS, niet onderzocht) — _eventuele Cloudflare-wijziging vereist akkoord_
- F1-10 (KEES) — P-4 beoordelen: toepasbaarheid ISO-17 na eigen project (ADR 0032) en afzonderlijk testplan goedkeuren — _productieproeven vereisen veiligheidsplan en toestemming_
- F1-11 (KEES) — Handmatige hersteltest met eigenaarsleutel (P-2 open) afronden — _handmatig; geen geheimen delen met AI-tools_
- F2-07 (KEES) — Handmatige herstelproef Supabase Storage (P-2 open) — _handmatig, externe omgeving_
- F2-11 (KEES) — Goedkeuring live sync-proef (PE-project, synthetische data) — _externe database/productie_
- F3-04 (KEES) — Architectuurbesluit zelfstandige apps (nieuwe ADR, nummer nader te bepalen) — _wijzigt productiearchitectuur (ADR 0020)_
- F3-12 (CHATGPT) — Lot van legacy-apps `apps/hub`, `apps/sportapp`, `apps/sidequest` (nog in `build:all`; Hub-code wordt door ecosystem gebruikt) — _verwijderen vereist expliciete goedkeuring_
- F4-02 (CHATGPT) — ADR uitgebreide leescontracten: Home toont gewicht, netto-inkomen, spaargeld e.d. (nu alleen aantallen/"is ingevuld", ADR 0020 § 2) — _wijzigt dataminimalisatiebesluit_
- F4-05 (COPILOT) — Widgets Personal Growth, Health & Fitness, Finance & Wealth, Knowledge & Learning met inhoudelijke cijfers — _afhankelijk van F4-02_
- F5-07 (CHATGPT) — Besluit Journal: bestaand Dagboek (eigen module) versus Growth Journal — één eigenaar — _architectuurbesluit Kees_
- F7-04 (CHATGPT) — Besluit Financial Goals: eigenaar Finance versus Growth (K-A: doelen in Groei, via links) — één bron van waarheid — _architectuurbesluit Kees_
- F7-05 (CHATGPT) — Wealth-ADR: "vermogensontwikkeling" zonder portefeuilleadministratie of actuele portefeuillewaarden — _grens K-B / Samen Thuis_
- F8-02 (KEES) — Afbakening Sport: bestaande PE-modules Sport/Kracht/Duur versus ADR 0002 (G-SPORT: Sport & Training blijft in Samen Thuis) — _architectuurbesluit; Samen Thuis niet wijzigen_
- F9-01 (CHATGPT) — ADR en datamodel Career & Business (eigenaarschap versus Finance-inkomen en Groei-vaardigheden; gegevens van anderen: ADR 0028) — _nieuwe app/architectuurbesluit_
- F10-01 (CHATGPT) — ADR Projects & Experiences: eigenaarschap Projects/Challenges/Life Goals t.o.v. Growth-doelen en Career — _nieuwe app/architectuurbesluit_
- F11-01 (CHATGPT) — ADR archiefmodel: archiefvlag per eigenaar-record (geen tweede kopie), herstelregels — _architectuurbesluit_
- F13-01 (KEES) — iOS-installatie en opslaggedrag aantonen (Safari, standalone): IndexedDB-persistentie, opruiming, `navigator.storage.persist()` — _fysiek apparaat; tot nu toe niets bewezen_
- F14-01 (KEES) — Droogloop op de echte Notion-export door Kees (lokaal, buiten AI-tools) en mapping goedkeuren — _echte gegevens niet in AI-tools of repository_
- F15-03 (KEES) — Database-checks live (RLS, isolatie, back-up en herstel) met afzonderlijk akkoord — _externe database_

## Eerstvolgende acties

Direct startbaar (alle afhankelijkheden klaar, geen poort), hoogste prioriteit eerst:

- F1-02 · P0 · COPILOT — PeLogin/PeAccount aansluiten op VaultGate in de vault-build: aanmelden → TOTP (aal2) → kluis openen
- F0-07 · P1 · COPILOT — Flaky test onderzoeken: `apps/ecosystem/src/vault/session.test.ts:33` faalde eenmalig in een lokale run, slaagde bij herhaling
- F2-02 · P1 · COPILOT — Datamodelinventaris per module: welke stores zijn versleuteld/gesynct; ontbrekende stores; schemaversies
- F2-09 · P1 · COPILOT — Generiek IndexedDB-migratieraamwerk met upgrade-fixtures voor nieuwe modules/schema's
- F3-01 · P1 · COPILOT — Spike: per-app `scope` op één origin (bijv. `/groei/`), eigen service-worker-scope, installatiegedrag Chrome/Safari/Android
- F3-02 · P1 · COPILOT — Spike: aparte origins/subdomeinen + gedeelde auth/vault (ADR 0007, 0017): impact op IndexedDB, sessie, kluis, sync
- F5-01 · P1 · CHATGPT — Growth System-regels en 10/10-systematiek letterlijk verifiëren tegen brondocumenten en ADR 0027; behoud ongewijzigd
- F7-08 · P1 · COPILOT — Scheidingsguard Samen Thuis: persoonlijk versus huishoudfinanciën (bestaande `separation.test.ts` uitbreiden)
- F8-06 · P1 · COPILOT — Meal Planner-guard: tijdelijk afgeleid lijstje, geen boodschappenhistorie; weekmenu blijft Samen Thuis
- F14-03 · P1 · COPILOT — Validatie, preview, idempotentie en terugdraaien bevestigen met synthetische testimport
- F3-11 · P2 · COPILOT — Gemeenschappelijke design language (tokens, componenten) in `@ecosystem/ui`
- F4-01 · P2 · CHATGPT — Ontwerpbrief Home afgeleid van designreferentie (niet kopiëren): kaarten, grafieken, hiërarchie, breakpoints
- F5-02 · P2 · COPILOT — Tasks: acties uitbreiden met deadline, prioriteit en herhaling (zonder bestaande functionaliteit te verwijderen)
- F5-06 · P2 · COPILOT — Experiments (hypothese, periode, meting, uitkomst)
- F6-01 · P2 · COPILOT — Gapanalyse t.o.v. visie: Research, References, Courses als eigen onderdeel, Study Notes, globale zoekfunctie
- F6-04 · P2 · COPILOT — Globale zoekfunctie over Kennis (incl. Voetbal-filter)
- F7-01 · P2 · COPILOT — Gapanalyse: terugkerende uitgaven, inkomensontwikkeling, trends, spaarscenario's, Financial Goals
- F8-01 · P2 · COPILOT — Gapanalyse Health & Fitness: micronutriënten, dagdoelen, herstel, prestaties, Health Dashboard
- F13-05 · P2 · COPILOT — WebKit/Firefox-browserchecks aan Playwright toevoegen (nu alleen Chromium)
- F5-09 · P3 · CHATGPT — UX-advies geïnspireerd op Easlo-achtige systemen (alleen inspiratie)
- F7-09 · P3 · KEES — Money Manual-inhoud compleet (belastingen, toeslagen, pensioen, arbeidsvoorwaarden, onderhandelen, vermogensopbouw, beleggen, optimalisatie)

Direct beslismomenten voor KEES (goedkeuring, alle afhankelijkheden klaar):

- F0-01 · P0 — Review en akkoord op de PROJECT_*-documenten van deze audit
- F0-04 · P1 — Branch protection op main met verplichte `verify` (aanbeveling in STATUS.md)
- F0-09 · P3 — Oorzaak Cloudflare-preview-buildfouten op PR-branches onderzoeken (bekend in STATUS, niet onderzocht)
- F1-10 · P0 — P-4 beoordelen: toepasbaarheid ISO-17 na eigen project (ADR 0032) en afzonderlijk testplan goedkeuren
- F1-11 · P0 — Handmatige hersteltest met eigenaarsleutel (P-2 open) afronden
- F2-07 · P0 — Handmatige herstelproef Supabase Storage (P-2 open)
- F4-02 · P1 — ADR uitgebreide leescontracten: Home toont gewicht, netto-inkomen, spaargeld e.d. (nu alleen aantallen/"is ingevuld", ADR 0020 § 2)
- F5-07 · P2 — Besluit Journal: bestaand Dagboek (eigen module) versus Growth Journal — één eigenaar
- F7-04 · P1 — Besluit Financial Goals: eigenaar Finance versus Growth (K-A: doelen in Groei, via links) — één bron van waarheid
- F7-05 · P0 — Wealth-ADR: "vermogensontwikkeling" zonder portefeuilleadministratie of actuele portefeuillewaarden
- F8-02 · P0 — Afbakening Sport: bestaande PE-modules Sport/Kracht/Duur versus ADR 0002 (G-SPORT: Sport & Training blijft in Samen Thuis)
- F9-01 · P1 — ADR en datamodel Career & Business (eigenaarschap versus Finance-inkomen en Groei-vaardigheden; gegevens van anderen: ADR 0028)
- F10-01 · P1 — ADR Projects & Experiences: eigenaarschap Projects/Challenges/Life Goals t.o.v. Growth-doelen en Career
- F11-01 · P1 — ADR archiefmodel: archiefvlag per eigenaar-record (geen tweede kopie), herstelregels
- F14-01 · P1 — Droogloop op de echte Notion-export door Kees (lokaal, buiten AI-tools) en mapping goedkeuren

## Bijwerken

Na iedere afgeronde taak: vink af in de checklist, vul het bewijs in en pas de tellingen hierboven aan. Tellingen zijn controleerbaar met de `grep`-commando's bovenaan; er worden geen schattingen gebruikt.
