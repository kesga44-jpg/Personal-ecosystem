# PROJECT_ROADMAP — uitvoeringsplan Personal Ecosystem

Centraal uitvoeringsdocument: fases, taken, prioriteiten, afhankelijkheden, verantwoordelijken, complexiteit en volgorde. Taakdetails (acceptatie, tests, bewijs) staan uitsluitend in [PROJECT_CHECKLIST.md](PROJECT_CHECKLIST.md). Voortgang: [PROJECT_STATUS.md](PROJECT_STATUS.md). Bestaande situatie: [PROJECT_AUDIT.md](PROJECT_AUDIT.md). Gaps: [PROJECT_ARCHITECTURE_GAPS.md](PROJECT_ARCHITECTURE_GAPS.md). Poorten: [PROJECT_DEPENDENCIES.md](PROJECT_DEPENDENCIES.md).

## Uitgangspunten

- Geen grote implementatie zonder goedgekeurde roadmap (F0-01). Daarna per taak een afzonderlijke featurebranch en PR, alleen met instemming van KEES; alleen KEES merget; na iedere merge wordt de CI op `main` gecontroleerd.
- Bestaande ADR's blijven leidend. Waar de productvisie ervan afwijkt (o.a. ADR 0020 "één app op één origin"), is dat een expliciete besluittaak voor KEES (F3-04), geen aanname.
- Geen echte Notion-import vóór P-6 en alle poorten (F14-05). Alleen synthetische testdata. Samen Thuis, Coach en K-B worden niet gewijzigd.
- Prioriteiten: P0 kritiek (beveiliging, dataverlies, blokkades, verplichte poorten); P1 hoog (fundament, auth, opslag, sync, app-architectuur); P2 normaal (appfuncties, integraties, UX); P3 later.
- Complexiteit: S (< 1 PR, enkele bestanden), M (1 PR), L (meerdere PR's), XL (grote reeks PR's). Dit is relatieve grootte, géén tijdsschatting en niet gebruikt voor percentages.
- De volgorde volgt echte afhankelijkheden (wave = langste afhankelijkheidsketen tot de taak). Taken in dezelfde wave kunnen parallel lopen.

## Fases

| Fase | Naam | Inhoud | Taken |
|---|---|---|---|
| 0 | Projectfundament | Architectuurcontrole, documentatie, releasepoorten, projectstructuur | 11 |
| 1 | Account en beveiliging | Auth, TOTP, sessie, kluis, recovery, vergrendeling, P-6 afronden | 16 |
| 2 | Local-first en synchronisatie | IndexedDB, datamodel, sync, conflicten, back-up, herstel | 13 |
| 3 | Zelfstandige applicatiearchitectuur | App-routing, identiteit, navigatie, manifesten, service workers, isolatie | 14 |
| 4 | Personal Ecosystem Home | Dashboard, widgets, Daily Focus, Quick Actions, applicatieoverzicht | 10 |
| 5 | Personal Growth | Goals, habits, tasks, planner, journal, challenges, experiments, Growth System | 11 |
| 6 | Knowledge & Development | Knowledge base, books, courses, research, study notes, podcasts, football | 8 |
| 7 | Finance & Wealth | Dashboard, income, expenses, budget, savings, wealth, investment plan, money manual | 11 |
| 8 | Health & Fitness | Health dashboard, body, nutrition, meal planner, recipes, training, cardio, recovery | 9 |
| 9 | Career & Business | Career goals, salary, negotiations, skills, applications, side income, entrepreneurship | 9 |
| 10 | Projects & Experiences | Projects, experiences, milestones, life goals, evaluations | 5 |
| 11 | Archive | Archivering, historische gegevens, herstel, zoeken | 4 |
| 12 | Integratie | Gedeelde gegevens, homepage-integratie, cross-app relaties, consistentie | 5 |
| 13 | PWA en mobiele optimalisatie | iOS, Android, desktop, installatie, offline, opslag, navigatie | 6 |
| 14 | Data-import | Importarchitectuur, mapping, validatie, preview, testimport, vrijgavepoorten | 6 |
| 15 | Eindcontrole en productievoorbereiding | Regressie, security, browsers, database, PWA, performance, acceptatie, productievrijgave | 7 |

## Volgorde van uitvoering (waves)

Wave 0 bevat alle taken zonder afhankelijkheid; iedere volgende wave wacht op de vorige. Afgeronde baseline-taken (DONE) zijn weggelaten.

| Wave | Taken (parallel uitvoerbaar) |
|---|---|
| 0 | F0-01, F0-04, F0-07, F0-09, F1-10, F1-11, F2-02, F2-07, F2-09, F3-01, F3-02, F3-11, F4-01, F4-02, F5-01, F5-02, F5-06, F5-07, F5-09, F6-01, F6-04, F7-01, F7-04, F7-05, F7-08, F7-09, F8-01, F8-02, F8-06, F9-01, F10-01, F11-01, F13-05, F14-01 |
| 1 | F0-02, F0-03, F0-05, F0-06, F0-08, F0-10, F1-02, F1-12, F3-03, F4-05, F4-08, F5-03, F5-04, F5-05, F5-08, F6-02, F6-03, F7-02, F7-03, F7-06, F7-07, F8-03, F8-04, F8-05, F9-03, F9-05, F9-06, F10-03, F11-02, F12-01, F14-02, F14-03 |
| 2 | F1-03, F1-07, F1-08, F2-03, F3-04, F4-03, F4-04, F5-10, F7-10, F9-04 |
| 3 | F1-04, F1-05, F1-06, F1-13, F2-04, F2-05, F2-06, F2-08, F3-05, F3-06, F3-07, F3-08, F3-12, F6-06 |
| 4 | F1-09, F2-10, F2-11, F3-09, F3-10, F4-07, F8-07, F9-02, F10-02, F11-03, F13-01, F13-02, F13-03, F13-04, F13-06, F15-04 |
| 5 | F2-12, F3-13, F4-06, F6-05, F8-08, F9-07, F10-04, F11-04, F12-02, F15-05 |
| 6 | F1-14, F4-09, F6-07, F9-08, F10-05, F12-03, F12-04, F15-03 |
| 7 | F1-15, F9-09, F12-05 |
| 8 | F14-04, F15-02 |
| 9 | F14-05 |
| 10 | F15-01 |
| 11 | F15-06 |

## Kritiek pad

Langste afhankelijkheidsketen tot productievrijgave (F15-06): F1-01 → F1-02 → F2-03 → F2-05 → F2-11 → F2-12 → F1-14 → F1-15 → F14-04 → F14-05 → F15-01 → F15-06. Lengte: 12 taken.

## Taken per fase

### Fase 0 — Projectfundament

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F0-00 | Basisdocumentatie: 32 ADR's, STATUS, DATA_OWNERSHIP, DEPLOYMENT, SECURITY aanwezig | P1 | KEES | S | 0 | — | DONE |
| F0-01 | Review en akkoord op de PROJECT_*-documenten van deze audit | P0 | KEES | S | 0 | — | akkoord nodig |
| F0-02 | Architectuurbeoordeling van roadmap, gaps (G-xx) en geopende ADR-conflicten | P0 | CHATGPT | M | 1 | F0-01 |  |
| F0-03 | Voorstel GitHub Project-board beoordelen (zie PROJECT_DEPENDENCIES.md § Project-board) | P2 | KEES | S | 1 | F0-01 | akkoord nodig |
| F0-04 | Branch protection op main met verplichte `verify` (aanbeveling in STATUS.md) | P1 | KEES | S | 0 | — | akkoord nodig |
| F0-05 | STATUS.md actualiseren: testtelling ("stand na #99"), datum module-details, verwijzing naar PROJECT_STATUS.md | P2 | COPILOT | S | 1 | F0-01 | akkoord nodig |
| F0-06 | DATA_OWNERSHIP.md bijwerken voor ADR 0032 (eigen PE-project) en verouderde Hub-/`hub.*`-/`quest.*`-rijen | P2 | COPILOT | S | 1 | F0-01 | akkoord nodig |
| F0-07 | Flaky test onderzoeken: `apps/ecosystem/src/vault/session.test.ts:33` faalde eenmalig in een lokale run, slaagde bij herhaling | P1 | COPILOT | S | 0 | — | DONE |
| F0-08 | Opruimvoorstel voor 117 remote branches naast main (o.a. 52 `kesga44-jpg-patch-*`; squash-merges maken `--merged` onbetrouwbaar); niets verwijderen zonder akkoord | P3 | COPILOT | S | 1 | F0-01 | akkoord nodig |
| F0-09 | Oorzaak Cloudflare-preview-buildfouten op PR-branches onderzoeken (bekend in STATUS, niet onderzocht) | P3 | COPILOT | S | 0 | — | akkoord nodig |
| F0-10 | Releasepoortenregister (P-1..P-6, G-SPORT, A10, livegang) onderhouden in PROJECT_DEPENDENCIES.md | P0 | COPILOT | S | 1 | F0-01 |  |

### Fase 1 — Account en beveiliging

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F1-00 | Lokale kluis (testbuild): aanmaken, herstelcode, openen, wachtwoord wijzigen, versleutelde IndexedDB, inactiviteitsvergrendeling, afmeldbarrière | P0 | COPILOT | L | 0 | — | DONE |
| F1-01 | Bouwstenen gemerged: PeAuth-verifier, PeAccount, PeLogin, SessionAccess, `refreshSession()` (#120, #125, #126, #128) — NIET aangesloten | P0 | COPILOT | M | 0 | — | DONE |
| F1-02 | PeLogin/PeAccount aansluiten op VaultGate in de vault-build: aanmelden → TOTP (aal2) → kluis openen | P0 | COPILOT | L | 1 | F1-01 |  |
| F1-03 | Sessievernieuwing aansluiten: `refreshSession()` vóór tokenverloop; bij weigering kluis sluiten en sign-out doorgeven | P0 | COPILOT | M | 2 | F1-02 |  |
| F1-04 | Automatische vergrendeling koppelen aan sessie-/tokenstatus naast inactiviteit (ADR 0031 § 3, ADR 0030 § 2) | P0 | COPILOT | M | 3 | F1-03 |  |
| F1-05 | Offlinegedrag: koude start offline toont "Geen verbinding. Inloggen vraagt een verbinding."; tijdelijk offline binnen geldige sessie | P1 | COPILOT | M | 3 | F1-03 |  |
| F1-06 | Afmelden inschakelen zodra sync wijzigingen kan bevestigen (afmeldbarrière bestaat; afmelden staat nu uit) | P1 | COPILOT | M | 3 | F1-02, F2-03 |  |
| F1-07 | Accountverwijdering/export/herstelcode (ADR 0019, 0029) verifiëren en ontbrekende delen bouwen | P1 | COPILOT | L | 2 | F1-02 |  |
| F1-08 | E2E-keten login → TOTP → kluis → vergrendelen → heropenen tegen lokale Supabase met synthetische accounts | P0 | COPILOT | M | 2 | F1-02 |  |
| F1-09 | Beveiligingsreview P-6-aansluiting (sleutelbeheer, geheugen, tokenopslag, CSP/headers in `_headers`) | P0 | CHATGPT | M | 4 | F1-04 |  |
| F1-10 | P-4 beoordelen: toepasbaarheid ISO-17 na eigen project (ADR 0032) en afzonderlijk testplan goedkeuren | P0 | KEES | M | 0 | — | akkoord nodig |
| F1-11 | Handmatige hersteltest met eigenaarsleutel (P-2 open) afronden | P0 | KEES | S | 0 | — | akkoord nodig |
| F1-12 | P-5 live isolatie aantonen (schema `pe`, API-blootstelling); migratie niet herhalen | P0 | KEES | M | 1 | F1-10 | geblokkeerd |
| F1-13 | Productie-authenticatieproef (PE-Auth, TOTP, synthetisch account) met afzonderlijke goedkeuring | P0 | KEES | M | 3 | F1-03, F1-10, F1-12 | geblokkeerd |
| F1-14 | Productieconfiguratie (publishable key, build met kluis, Cloudflare) vrijgeven | P0 | KEES | M | 6 | F1-13, F2-12, F13-03 | geblokkeerd |
| F1-15 | P-6 formeel afronden: alle onderdelen + poorten P-2..P-5 + livegang | P0 | KEES | S | 7 | F1-02, F1-03, F1-04, F1-05, F1-06, F1-07, F1-08, F1-09, F1-11, F1-14, F2-12 | geblokkeerd |

### Fase 2 — Local-first en synchronisatie

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F2-00 | Lokale IndexedDB per module + centrale back-up/herstel met controlegetal en herstelvergrendeling | P1 | COPILOT | L | 0 | — | DONE |
| F2-01 | Versleutelde sync-bouwstenen gemerged: adapter, journal, transports, lokale Supabase-integratietest (#116, #117, #121, #123, #124) — NIET aangesloten | P1 | COPILOT | L | 0 | — | DONE |
| F2-02 | Datamodelinventaris per module: welke stores zijn versleuteld/gesynct; ontbrekende stores; schemaversies | P1 | COPILOT | M | 0 | — | DONE |
| F2-03 | Sync-adapter, journal en transport aansluiten op de app (vault-build, lokale Supabase) | P1 | COPILOT | XL | 2 | F1-02, F2-02 |  |
| F2-04 | Zichtbare sync-status en foutafhandeling in UI (wachtend, mislukt, conflict) | P1 | COPILOT | M | 3 | F2-03 |  |
| F2-05 | Conflictbehandeling met gebruikerskeuze (nooit stil overschrijven) en tombstone-validatie in de UI | P0 | COPILOT | L | 3 | F2-03 |  |
| F2-06 | Back-up/herstel van de versleutelde kluis samen met sync (herstelcoördinator + sync-lock) | P0 | COPILOT | L | 3 | F2-03 |  |
| F2-07 | Handmatige herstelproef Supabase Storage (P-2 open) | P0 | KEES | S | 0 | — | akkoord nodig |
| F2-08 | Sync-prestatie en limieten (10.000 transacties, 3.650 notities) tegen API_LIMITS.md | P2 | COPILOT | M | 3 | F2-03 |  |
| F2-09 | Generiek IndexedDB-migratieraamwerk met upgrade-fixtures voor nieuwe modules/schema's | P1 | COPILOT | M | 0 | — |  |
| F2-10 | Beoordeling conflictmodel en sync-protocol (ADR 0021 § 4) | P1 | CHATGPT | M | 4 | F2-05 |  |
| F2-11 | Goedkeuring live sync-proef (PE-project, synthetische data) | P0 | KEES | S | 4 | F2-05, F2-06, F1-13 | akkoord nodig |
| F2-12 | Live sync-proef uitvoeren en vastleggen | P0 | COPILOT | M | 5 | F2-11 | geblokkeerd |

### Fase 3 — Zelfstandige applicatiearchitectuur

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F3-00 | Zeven installeerbare apps (optie A): eigen manifest-id, naam, kleur, startpad; één origin, één service worker, scope `/` | P1 | COPILOT | M | 0 | — | DONE |
| F3-01 | Spike: per-app `scope` op één origin (bijv. `/groei/`), eigen service-worker-scope, installatiegedrag Chrome/Safari/Android | P1 | COPILOT | M | 0 | — | DONE |
| F3-02 | Spike: aparte origins/subdomeinen + gedeelde auth/vault (ADR 0007, 0017): impact op IndexedDB, sessie, kluis, sync | P1 | COPILOT | M | 0 | — | DONE |
| F3-03 | Architectuurbeoordeling spikes + conceptvoorstel nieuwe ADR (ADR 0020/0005 niet wijzigen; herzien via nieuwe ADR) | P1 | CHATGPT | M | 1 | F3-01, F3-02 |  |
| F3-04 | Architectuurbesluit zelfstandige apps (nieuwe ADR, nummer nader te bepalen) | P1 | KEES | S | 2 | F3-03 | akkoord nodig |
| F3-05 | Appschil per applicatie: eigen entrypoint, navigatie, layout en werkruimte volgens ADR | P1 | COPILOT | XL | 3 | F3-04 | geblokkeerd |
| F3-06 | Manifesten per app: eigen scope, PNG-iconen (maskable + apple-touch), shortcuts, screenshots | P1 | COPILOT | M | 3 | F3-04 | geblokkeerd |
| F3-07 | Service-worker-strategie per app (precache, updateprompt, versiebeheer) | P1 | COPILOT | L | 3 | F3-04 | geblokkeerd |
| F3-08 | Gedeelde infrastructuur: auth/vault/sync/UI als packages zonder appafhankelijkheden (bestaand: core, storage, ui) | P1 | COPILOT | L | 3 | F3-04 | geblokkeerd |
| F3-09 | Navigatie tussen apps: launcher → app → terug naar Home; deeplinks; geen dubbel inloggen | P1 | COPILOT | M | 4 | F3-05, F1-02 |  |
| F3-10 | App-isolatie: data- en routegrenzen per app (ADR 0020 § 2 leescontracten) met tests afgedwongen | P1 | COPILOT | M | 4 | F3-05 |  |
| F3-11 | Gemeenschappelijke design language (tokens, componenten) in `@ecosystem/ui` | P2 | COPILOT | M | 0 | — |  |
| F3-12 | Lot van legacy-apps `apps/hub`, `apps/sportapp`, `apps/sidequest` (nog in `build:all`; Hub-code wordt door ecosystem gebruikt) | P2 | CHATGPT | S | 3 | F3-04 | akkoord nodig |
| F3-13 | Acceptatie zelfstandige-app-architectuur | P1 | KEES | S | 5 | F3-05, F3-06, F3-07, F3-09, F3-10 |  |

### Fase 4 — Personal Ecosystem Home

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F4-00 | Widgetdashboard: module-samenvattingen, aanpasbare volgorde/zichtbaarheid, weekreview, herinneringen, weer, appsnelkoppelingen | P2 | COPILOT | L | 0 | — | DONE |
| F4-01 | Ontwerpbrief Home afgeleid van designreferentie (niet kopiëren): kaarten, grafieken, hiërarchie, breakpoints | P2 | CHATGPT | S | 0 | — |  |
| F4-02 | ADR uitgebreide leescontracten: Home toont gewicht, netto-inkomen, spaargeld e.d. (nu alleen aantallen/"is ingevuld", ADR 0020 § 2) | P1 | CHATGPT | M | 0 | — | akkoord nodig |
| F4-03 | Welcome Dashboard: begroeting, datum/dag, dagelijkse reflectie, belangrijkste prioriteit | P2 | COPILOT | M | 2 | F5-04 |  |
| F4-04 | Daily Focus: taken, gewoontes, afspraken, geplande trainingen, studiemomenten | P2 | COPILOT | L | 2 | F5-03, F5-04, F4-02 |  |
| F4-05 | Widgets Personal Growth, Health & Fitness, Finance & Wealth, Knowledge & Learning met inhoudelijke cijfers | P2 | COPILOT | L | 1 | F4-02 | akkoord nodig |
| F4-06 | Quick Actions: taak toevoegen, gewoonte afvinken, uitgave, training, notitie/inzicht | P2 | COPILOT | L | 5 | F5-03, F3-09 |  |
| F4-07 | Applicatieoverzicht aansluiten op nieuwe appstructuur (7 vision-apps) | P2 | COPILOT | S | 4 | F3-05 |  |
| F4-08 | Visuele herziening en responsief gedrag (375/768/1280), grafieken en voortgangsindicatoren | P2 | COPILOT | M | 1 | F4-01 |  |
| F4-09 | Acceptatie Home | P2 | KEES | S | 6 | F4-03, F4-04, F4-05, F4-06, F4-07, F4-08 |  |

### Fase 5 — Personal Growth

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F5-00 | Groei: doelen/subdoelen, acties, gewoontes+checks, vaardigheden, evaluaties, Growth System (1-1-5-3-1-35-30-5-10-10), 10/10-regel; SIDEQUEST-quests en beloningen | P2 | COPILOT | L | 0 | — | DONE |
| F5-01 | Growth System-regels en 10/10-systematiek letterlijk verifiëren tegen brondocumenten en ADR 0027; behoud ongewijzigd | P1 | CHATGPT | S | 0 | — |  |
| F5-02 | Tasks: acties uitbreiden met deadline, prioriteit en herhaling (zonder bestaande functionaliteit te verwijderen) | P2 | COPILOT | M | 0 | — |  |
| F5-03 | Daily Planner (taken, gewoontes, trainingen, studiemomenten per dag) | P2 | COPILOT | L | 1 | F5-02 |  |
| F5-04 | Dagelijkse prioriteit en reflectie (eigenaar Growth; link met Dagboek) | P2 | COPILOT | M | 1 | F5-02 |  |
| F5-05 | Challenges (persoonlijk; huishoudchallenges blijven in Samen Thuis, ADR 0003) | P2 | COPILOT | M | 1 | F10-01 |  |
| F5-06 | Experiments (hypothese, periode, meting, uitkomst) | P2 | COPILOT | M | 0 | — |  |
| F5-07 | Besluit Journal: bestaand Dagboek (eigen module) versus Growth Journal — één eigenaar | P2 | CHATGPT | S | 0 | — | akkoord nodig |
| F5-08 | Progress-inzichten: wat wil ik bereiken / doen / gedaan / consistent / vooruitgang / bijsturen | P2 | COPILOT | M | 1 | F5-02 |  |
| F5-09 | UX-advies geïnspireerd op Easlo-achtige systemen (alleen inspiratie) | P3 | CHATGPT | S | 0 | — |  |
| F5-10 | Acceptatie Personal Growth | P2 | KEES | S | 2 | F5-02, F5-03, F5-04, F5-05, F5-06, F5-07, F5-08 |  |

### Fase 6 — Knowledge & Development

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F6-00 | Kennis: bronnen (boek/cursus/podcast/…), highlights+notities, inzichten, acties in Groei, vijfstappenprogramma, logboek, makers, analyse; categorie Voetbal | P2 | COPILOT | L | 0 | — | DONE |
| F6-01 | Gapanalyse t.o.v. visie: Research, References, Courses als eigen onderdeel, Study Notes, globale zoekfunctie | P2 | COPILOT | S | 0 | — |  |
| F6-02 | Research (onderzoeksvragen, bronnen, conclusies) | P2 | COPILOT | M | 1 | F6-01 |  |
| F6-03 | References (verwijzingen) gekoppeld aan bronnen | P3 | COPILOT | S | 1 | F6-01 |  |
| F6-04 | Globale zoekfunctie over Kennis (incl. Voetbal-filter) | P2 | COPILOT | M | 0 | — |  |
| F6-05 | Kennis koppelen aan projecten en andere apps (links-store) | P2 | COPILOT | S | 5 | F10-02 |  |
| F6-06 | Beoordeling opslag: Kennis deelt IndexedDB `personal-ecosystem-groei` met Groei — splitsen of bewust houden | P1 | CHATGPT | S | 3 | F3-04 |  |
| F6-07 | Acceptatie Knowledge & Development | P2 | KEES | S | 6 | F6-02, F6-04, F6-05 |  |

### Fase 7 — Finance & Wealth

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F7-00 | Financiën: transacties, categorieën, inkomstenbronnen, budgetten, spaarpotten, rapportage, Money Manual, Investment Plan (planning) | P2 | COPILOT | L | 0 | — | DONE |
| F7-01 | Gapanalyse: terugkerende uitgaven, inkomensontwikkeling, trends, spaarscenario's, Financial Goals | P2 | COPILOT | S | 0 | — |  |
| F7-02 | Terugkerende uitgaven en maandoverzichten | P2 | COPILOT | M | 1 | F7-01 |  |
| F7-03 | Inkomensontwikkeling en financiële trends op het dashboard | P2 | COPILOT | M | 1 | F7-01 |  |
| F7-04 | Besluit Financial Goals: eigenaar Finance versus Growth (K-A: doelen in Groei, via links) — één bron van waarheid | P1 | CHATGPT | S | 0 | — | akkoord nodig |
| F7-05 | Wealth-ADR: "vermogensontwikkeling" zonder portefeuilleadministratie of actuele portefeuillewaarden | P0 | CHATGPT | M | 0 | — | akkoord nodig |
| F7-06 | Wealth-onderdeel implementeren volgens F7-05 | P2 | COPILOT | L | 1 | F7-05 | geblokkeerd |
| F7-07 | Spaarscenario's en deadlines verifiëren/uitbreiden (budgetScenarios, spaarpotten) | P2 | COPILOT | M | 1 | F7-01 |  |
| F7-08 | Scheidingsguard Samen Thuis: persoonlijk versus huishoudfinanciën (bestaande `separation.test.ts` uitbreiden) | P1 | COPILOT | S | 0 | — |  |
| F7-09 | Money Manual-inhoud compleet (belastingen, toeslagen, pensioen, arbeidsvoorwaarden, onderhandelen, vermogensopbouw, beleggen, optimalisatie) | P3 | KEES | M | 0 | — |  |
| F7-10 | Acceptatie Finance & Wealth | P2 | KEES | S | 2 | F7-02, F7-03, F7-06, F7-07 |  |

### Fase 8 — Health & Fitness

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F8-00 | Lichaam (metingen, slaap, profiel), Voeding (dagboek, producten+barcode, recepten, plannen, afgeleide boodschappenlijst, autoplanner), Sport/Kracht/Duur (incl. FIT/TCX/GPX) | P2 | COPILOT | XL | 0 | — | DONE |
| F8-01 | Gapanalyse Health & Fitness: micronutriënten, dagdoelen, herstel, prestaties, Health Dashboard | P2 | COPILOT | S | 0 | — |  |
| F8-02 | Afbakening Sport: bestaande PE-modules Sport/Kracht/Duur versus ADR 0002 (G-SPORT: Sport & Training blijft in Samen Thuis) | P0 | KEES | S | 0 | — | akkoord nodig |
| F8-03 | Nutrition: micronutriënten, voedingswaarde per maaltijd, dagdoelen | P2 | COPILOT | M | 1 | F8-01 |  |
| F8-04 | Health Dashboard (gewicht, lichaam, training, activiteit, slaap en herstel) | P2 | COPILOT | M | 1 | F4-02 |  |
| F8-05 | Recovery en Performance: belastingsregistratie, herstelscore, prestatiemetingen | P2 | COPILOT | L | 1 | F8-01 |  |
| F8-06 | Meal Planner-guard: tijdelijk afgeleid lijstje, geen boodschappenhistorie; weekmenu blijft Samen Thuis | P1 | COPILOT | S | 0 | — |  |
| F8-07 | Groeperen in één Health & Fitness-app (nu Voeding, Sport en Lichaam & Dagboek apart installeerbaar) | P2 | COPILOT | M | 4 | F3-05 | geblokkeerd |
| F8-08 | Acceptatie Health & Fitness | P2 | KEES | S | 5 | F8-03, F8-04, F8-05, F8-07 |  |

### Fase 9 — Career & Business

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F9-01 | ADR en datamodel Career & Business (eigenaarschap versus Finance-inkomen en Groei-vaardigheden; gegevens van anderen: ADR 0028) | P1 | CHATGPT | M | 0 | — | akkoord nodig |
| F9-02 | Career Goals (koppeling naar Growth-doelen via link) | P2 | COPILOT | M | 4 | F9-01, F3-05 |  |
| F9-03 | Salary Development en Employment Conditions (verwijst naar Finance-inkomsten) | P2 | COPILOT | M | 1 | F9-01 |  |
| F9-04 | Negotiations (voorbereiding, aanbod, uitkomst) | P3 | COPILOT | M | 2 | F9-03 |  |
| F9-05 | Skills & Competencies (bestaande Growth-vaardigheden hergebruiken) | P2 | COPILOT | M | 1 | F9-01 |  |
| F9-06 | Education, Applications, Network (persoonsgegevens van anderen: ADR 0028) | P3 | COPILOT | L | 1 | F9-01 |  |
| F9-07 | Side Income, Entrepreneurship, Business Projects | P3 | COPILOT | L | 5 | F9-01, F10-02 |  |
| F9-08 | Opportunity-beoordeling: opbrengst, tijd, risico, groei, netto-opbrengst per uur | P3 | COPILOT | M | 6 | F9-07 |  |
| F9-09 | Acceptatie Career & Business | P3 | KEES | S | 7 | F9-02, F9-03, F9-05, F9-08 |  |

### Fase 10 — Projects & Experiences

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F10-01 | ADR Projects & Experiences: eigenaarschap Projects/Challenges/Life Goals t.o.v. Growth-doelen en Career | P1 | CHATGPT | M | 0 | — | akkoord nodig |
| F10-02 | Personal Projects en Project Planning (milestones) | P2 | COPILOT | L | 4 | F10-01, F3-05 |  |
| F10-03 | Experiences en Life Goals | P3 | COPILOT | M | 1 | F10-01 |  |
| F10-04 | Evaluations en Reflections (hergebruik Growth-evaluaties/Dagboek via link) | P3 | COPILOT | M | 5 | F10-02 |  |
| F10-05 | Acceptatie Projects & Experiences | P3 | KEES | S | 6 | F10-02, F10-03, F10-04 |  |

### Fase 11 — Archive

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F11-01 | ADR archiefmodel: archiefvlag per eigenaar-record (geen tweede kopie), herstelregels | P1 | CHATGPT | M | 0 | — | akkoord nodig |
| F11-02 | Archiveren en herstellen in Growth, Projects, Kennis (archiveren ≠ verwijderen) | P3 | COPILOT | L | 1 | F11-01 |  |
| F11-03 | Archive-app met zoeken over gearchiveerde items | P3 | COPILOT | M | 4 | F11-02, F3-05 |  |
| F11-04 | Acceptatie Archive | P3 | KEES | S | 5 | F11-03 |  |

### Fase 12 — Integratie

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F12-01 | Leescontracten in `dashboard/summary.ts` uitbreiden volgens F4-02, met unit-tests per contract | P2 | COPILOT | M | 1 | F4-02 |  |
| F12-02 | Cross-app relaties via links-store (ADR 0024) voor nieuwe apps | P2 | COPILOT | M | 5 | F10-02, F9-02 |  |
| F12-03 | Gegevensconsistentiecontroles (verweesde links, dubbele eigenaars) na restore/sync | P2 | COPILOT | M | 6 | F12-02 |  |
| F12-04 | Herinneringen binnen de app (ADR 0022) uitbreiden naar nieuwe apps | P3 | COPILOT | S | 6 | F12-02 |  |
| F12-05 | Eindbeoordeling integratie en eigenaarschapstabel | P2 | CHATGPT | S | 7 | F12-03 |  |

### Fase 13 — PWA en mobiele optimalisatie

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F13-01 | iOS-installatie en opslaggedrag aantonen (Safari, standalone): IndexedDB-persistentie, opruiming, `navigator.storage.persist()` | P0 | KEES | M | 4 | F3-06 | akkoord nodig |
| F13-02 | Testprotocol iOS/Android/desktop opstellen en opslagpersistentie-aanvraag implementeren | P1 | COPILOT | M | 4 | F3-06 |  |
| F13-03 | Android- en desktopinstallatie (Chrome/Edge) en updateflow aantonen | P1 | KEES | S | 4 | F3-06, F3-07 |  |
| F13-04 | Offline-E2E per app (na eerste bezoek en binnen sessie) | P1 | COPILOT | M | 4 | F3-07, F1-05 |  |
| F13-05 | WebKit/Firefox-browserchecks aan Playwright toevoegen (nu alleen Chromium) | P2 | COPILOT | M | 0 | — |  |
| F13-06 | Mobiele navigatie en responsive audit per app | P2 | COPILOT | M | 4 | F3-05 |  |

### Fase 14 — Data-import

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F14-00 | Notion-importvoorbereiding: importpagina, mappers Groei/Kennis, receptmappers, droogloop, rapport, terugdraaiplan — geen echte import | P1 | COPILOT | L | 0 | — | DONE |
| F14-01 | Droogloop op de echte Notion-export door Kees (lokaal, buiten AI-tools) en mapping goedkeuren | P1 | KEES | M | 0 | — | akkoord nodig |
| F14-02 | Mappers voor nieuwe apps (Career, Projects, Archive) en overige bronnen | P3 | COPILOT | L | 1 | F9-01, F10-01, F11-01 |  |
| F14-03 | Validatie, preview, idempotentie en terugdraaien bevestigen met synthetische testimport | P1 | COPILOT | M | 1 | F14-00 |  |
| F14-04 | Importvrijgavechecklist (P-6 compleet, back-up, mapping akkoord) | P0 | COPILOT | S | 8 | F1-15 | geblokkeerd |
| F14-05 | Echte Notion-import (door Kees, in de app, na expliciete toestemming) | P0 | KEES | M | 9 | F14-01, F14-03, F14-04, F2-12 | geblokkeerd |

### Fase 15 — Eindcontrole en productievoorbereiding

| ID | Taak | Prio | Verantw. | Cx | Wave | Afhankelijk van | Poort |
|---|---|---|---|---|---|---|---|
| F15-00 | CI `verify`: audit, typecheck, vitest, `test:auth`, `test:p5:integration`, `test:p5` (PostgreSQL), builds, `check:dist`, Playwright (Chromium) | P1 | COPILOT | M | 0 | — | DONE |
| F15-01 | Volledige regressiesuite op release-candidate (unit, E2E, integratie, PostgreSQL) | P0 | COPILOT | M | 10 | F14-05 |  |
| F15-02 | Beveiligingscontrole (threat model, dependency-audit, CSP, sleutelopslag, RLS-checks) | P0 | CHATGPT | L | 8 | F1-15 |  |
| F15-03 | Database-checks live (RLS, isolatie, back-up en herstel) met afzonderlijk akkoord | P0 | KEES | M | 6 | F1-12, F2-12 | akkoord nodig |
| F15-04 | Performance-meting (Lighthouse, grote datasets, sync) | P2 | COPILOT | M | 4 | F2-08 |  |
| F15-05 | Browser- en PWA-eindtests (iOS, Android, desktop) | P0 | KEES | M | 5 | F13-01, F13-03, F13-04 |  |
| F15-06 | Eindacceptatie per app en productievrijgave | P0 | KEES | S | 11 | F1-15, F3-13, F4-09, F5-10, F6-07, F7-10, F8-08, F9-09, F10-05, F11-04, F12-05, F15-01, F15-02, F15-03, F15-05 | geblokkeerd |
