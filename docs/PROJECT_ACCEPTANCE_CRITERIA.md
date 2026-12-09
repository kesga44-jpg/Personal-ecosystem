# PROJECT_ACCEPTANCE_CRITERIA

Acceptatiecriteria per taak staan in [PROJECT_CHECKLIST.md](PROJECT_CHECKLIST.md) (veld *Acceptatie* en *Tests*); dit document geeft de algemene regels en de criteria per applicatie en fase. Afhankelijkheden: [PROJECT_DEPENDENCIES.md](PROJECT_DEPENDENCIES.md).

## 1. Testniveaus (nooit door elkaar gebruiken)

| Niveau | Betekenis | Bewijs |
|---|---|---|
| Lokaal getest | Command lokaal geslaagd | uitvoer + commit |
| CI getest | GitHub Actions `verify` groen op de PR-/main-commit | run-link |
| Browser getest | Playwright (Chromium; later WebKit/Firefox) of handmatig, apparaat vermeld | spec of testprotocol |
| Database getest | PostgreSQL-simulatie of lokale Supabase, synthetische data | `test:p5`, `test:p5:integration` |
| Productie getest | Uitgevoerd op productie na afzonderlijke goedkeuring Kees | verslag door Kees |
| Gebruikersacceptatie | Kees accepteert de functionaliteit | opmerking in checklist |

Een niet-geteste eigenschap wordt niet als geslaagd gemarkeerd.

## 2. Definition of Done (afvinken)

Een taak mag alleen op `[x]` als:
1. implementatie gereed is;
2. de vereiste tests slagen (niveau vermeld bij de taak);
3. alle acceptatiecriteria van de taak gehaald zijn;
4. bewijs (PR, commit, CI-run, bestanden) in de checklist staat;
5. benodigde goedkeuring van KEES is verkregen.

Een groene build alleen is nooit voldoende voor een complete applicatie. Alleen Kees merget.

## 3. Algemene eisen voor iedere wijziging

- `npm run typecheck`, `npm test` en CI `verify` groen; geen nieuwe runtime-auditbevinding.
- Alleen synthetische testdata; geen geheimen of persoonsgegevens in repository of AI-tools.
- Eén eigenaar per gegevenssoort; geen dubbele opslag (`DATA_OWNERSHIP.md`).
- Geen wijziging aan Samen Thuis, Coach, K-B, productieconfiguratie, externe databases of bestaande ADR's zonder expliciete goedkeuring.
- Bestaande functionaliteit blijft werken (regressietests).
- Nieuwe stores: upgrade-test met fixture (F2-09), restore- en consistentietest.

## 4. Per fase

| Fase | Acceptatie (samengevat) | Acceptatietaak |
|---|---|---|
| 0 Fundament | Documenten door Kees beoordeeld; STATUS/DATA_OWNERSHIP actueel; branch protection geverifieerd | F0-01, F0-05, F0-06 |
| 1 Account & beveiliging | Login → TOTP (aal2) → kluis → sessievernieuwing → vergrendeling werkt in vault-build; E2E tegen lokale Supabase groen; beveiligingsreview; poorten P-2/P-4/P-5 afgehandeld; productieproef goedgekeurd | F1-08, F1-09, F1-15 |
| 2 Local-first & sync | Sync aangesloten, conflicten met gebruikerskeuze, restore + sync samen getest, live proef (met akkoord) vastgelegd | F2-05, F2-06, F2-12 |
| 3 App-architectuur | Nieuwe ADR goedgekeurd; per app eigen scope/manifest/SW/navigatie; isolatietests; geen dubbel inloggen | F3-13 |
| 4 Home | Onderdelen A–H aanwezig, widgets lezen alleen via goedgekeurde leescontracten, responsief 375/768/1280, Quick Actions werken | F4-09 |
| 5 Growth | Alle Growth-functies bruikbaar; Growth System-regels letterlijk geverifieerd; bestaande functies ongewijzigd | F5-10 |
| 6 Knowledge | Research, References, zoek, links; Football als filter | F6-07 |
| 7 Finance | Dashboard, income/expenses/budget/savings; Wealth volgens ADR zonder portefeuilleadministratie; scheiding met Samen Thuis getest | F7-10 |
| 8 Health | Nutrition incl. micronutriënten, Meal Planner met tijdelijk lijstje (geen historie), Training/Cardio/Recovery; Sport-afbakening besloten | F8-08 |
| 9 Career | Alle onderdelen + opportunity-score (netto-opbrengst per uur) | F9-09 |
| 10 Projects | Projects, Experiences, Milestones, Life Goals, Evaluations met één eigenaar per record | F10-05 |
| 11 Archive | Archiveren ≠ verwijderen; herstellen; zoeken; geen tweede kopie | F11-04 |
| 12 Integratie | Leescontracten, links, consistentiechecks na restore/sync | F12-05 |
| 13 PWA/mobiel | iOS, Android, desktop: installatie, offline, opslagpersistentie bewezen met protocol | F13-01–F13-06 |
| 14 Import | Droogloop, preview, validatie en testimport (synthetisch) geslaagd; echte import alleen door Kees na toestemming | F14-04 |
| 15 Eindcontrole | Regressie, beveiliging, database, PWA, performance, acceptatie per app | F15-06 |

## 5. Per applicatie (functioneel)

| Applicatie | Minimaal geaccepteerd wanneer | Bestaande basis |
|---|---|---|
| Home | Welcome, Daily Focus, vier domeinblokken, Quick Actions, Applications; visueel conform ontwerpbrief | FM-001–011 |
| Personal Growth | Goals, Habits, Daily Planner, Tasks, Projects, Challenges, Journal, Experiments, Progress, Growth System; zes visievragen beantwoordbaar | FM-101–111 |
| Health & Fitness | Dashboard, Body, Nutrition, Meal Planner, Recipes, Training, Cardio, Performance, Recovery, Progress | FM-201–211 |
| Finance & Wealth | Dashboard, Income, Expenses, Budget, Savings, Wealth, Investment Plan (alleen planning), Goals, Scenarios, Money Manual | FM-301–312 |
| Career & Business | Alle twaalf onderdelen en opportunity-beoordeling | FM-401–413 |
| Knowledge & Development | Knowledge Base, Books, Courses, Study Notes, Research, Podcasts, Insights, References, Football-filter; koppeling aan doelen/projecten | FM-501–512 |
| Projects & Experiences | Projects, Experiences, Life Goals, Challenges, Milestones, Planning, Evaluations, Reflections | FM-601–608 |
| Archive | Completed Projects, Historical Goals, Archived Notes, Completed Experiments, Historical Information | FM-701–705 |

## 6. Beveiligingsacceptatie (P-6)

P-6 telt pas als afgerond wanneer F1-02 t/m F1-15 zijn afgevinkt, inclusief: aansluiting van sessievernieuwing, automatische vergrendeling bij sessiefout, afmelden, productie-authenticatieproef, live sync-proef, iOS-installatie/opslag en alle poorten. De gemergde `refreshSession()` alleen is **niet** voldoende (F1-01 is slechts bouwsteen).
