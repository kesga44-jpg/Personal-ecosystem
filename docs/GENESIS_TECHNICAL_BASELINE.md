# GEN-02 — Technische baseline
Peildatum 13 december 2026; basis main na #197: 35b1f34a3ae0df04cd62ac167807658430852190. Documentatie-only. Statische steekproef, geen volledige broncodeaudit of zelfstandig uitgevoerde tests.
## Route- en featurematrix
Bronnen: apps/ecosystem/src/modules.ts, installableApps.ts, main.tsx, serviceWorker.ts, vite.config.ts; tests/e2e/quality.spec.ts; PROJECT_FASE4_ACCEPTATIE.md. Rootregistratie en lazy loader zijn in code gezien; features zijn gedocumenteerd, niet individueel runtime geverifieerd. Quality-test bevat onderstaande routes; uitvoering niet vastgesteld.
| App/root | Gedocumenteerde functies | Extra route in quality-test |
|---|---|---|
| / | Widgets, tegels, back-up | /back-up |
| /groei/ | Doelen, acties, gewoontes, vaardigheden, evaluaties | /groei/doelen |
| /kennis/ | Bibliotheek, highlights, inzichten, programma, logboek | /kennis/bibliotheek |
| /financien/ | Transacties, budget, spaarpot, plan | /financien/transacties |
| /voeding/ | Dagboek, recepten, plannen, afgeleide lijst | /voeding/recepten |
| /sport/ | Activiteiten, planning, trainingen | /sport/activiteiten |
| /kracht/ | Training, schema's, oefeningen, records | /kracht/schemas |
| /duur/ | Import, trainingen, analyse | /duur/analyse |
| /quest/ | Quests, voortgang, beloningen | /quest/beloningen |
| /lichaam/ | Metingen, profiel, dagboek | /lichaam/dagboek |
Tien installatie-identiteiten, twaalf module-loaders inclusief Dagboek en Back-up. Langste routeprefix wint; oud /dagboek redirect aanwezig. Manifesten en HTML per app worden gegenereerd; service workers krijgen eigen scope en cache-id. Geen bewijs van daadwerkelijke installatie op iOS.
## CI en tests
.github/workflows/ci.yml: Node 24, npm ci, runtime audit blokkerend, volledige audit waarschuwing, typecheck, npm test, test:auth, test:p5:integration, PostgreSQL test:p5, build:all, check:dist, Chromium E2E. Push-run 49146752328 op bovenstaande mergecommit was in_progress, conclusie onbekend bij inspectie. Geen nieuwe testresultaten claimen. Acceptatiedossier na #186: 626 unit geslaagd, 4 overgeslagen, 173 E2E geslaagd; oudere STATUS-cijfers 524/144 zijn historisch.
Quality-test definieert 20 routes x 3 viewports (375/768/1280) plus 20 axe-controles op ernstige/kritieke WCAG2A/AA-overtredingen. Dit is geen volledige WCAG 2.2 AA-certificering. Playwright-config bevat alleen Chromium, ook vault-preview. Changelog vermeldt offline- en hersteltests; hun implementatie niet geïnspecteerd. npm run test:db uit CLAUDE.md bestaat niet in root package.json; bestaande P-5 scripts zijn hierboven genoemd. Geen productie-DB-test.
## Bevindingen en prioriteit
| ID | Prioriteit | Bewijs en vervolg |
|---|---|---|
| B01 | P1 | ADR 0033 vereist vaste manifesten per entrypoint; main.tsx wijzigt manifest ook runtime en useActiveModule onderschept interne links zonder zichtbare VAULT_MODE-voorwaarde. Commentaar zegt gewone build gebruikt paginanavigatie. Reproduceer gewone/vault navigatie, scope, controller en offline op beide builds vóór wijziging (GEN-05). Geen bewezen bug. |
| B02 | P0 verificatie | package.json build:production gebruikt --mode vault; changelog zegt accountpoort afhankelijk van auth-config. STATUS en Vite-commentaar beschrijven kluis als test-only. Verifieer deployment en vrijgavebesluiten afzonderlijk, geen aanname over live config; geen geheimen ophalen of productie wijzigen. |
| B03 | P1 | Fase 4 expliciet geaccepteerd 10 december volgens acceptatiedossier; STATUS fasetabel achterhaald. PROJECT_STATUS dateert 9 december en beschrijft zeven apps. Niet heropenen; actualisatie met eigenaar en juiste roadmap-nummering. |
| B04 | P1 | Fase-3 fysieke checklist heeft lege resultaten; eigenaar moet iOS/Safari/Edge installatie, offline, opslag, scope en kluiswissel testen met synthetische data op privé HTTPS-preview. |
| B05 | P1 | Preview-builds falen volgens STATUS; oorzaak en actuele status nog onbekend. GEN-03 onderzoekt logs en buildconfig zonder productieaanpassingen. |
| B06 | P2 | Quality-test dekt 20 routes, niet alle detail-/formulier-/fouttoestanden; voeg gerichte tests toe bij module-PRs, inclusief toetsenbord en reduced motion. |
| B07 | P2 | CLAUDE.md test:db en STATUS auditbeleid wijken af van package/CI; documentatie corrigeren na review. |
## Fase-3 bewijs en open werk
Statisch aangetoond: route-register, tien manifestidentiteiten, gegenereerde HTML, per-app SW-registratie, lazy loaders, herstelgate en foutopvang. Niet aangetoond: fysieke installatie, browseropslagdeling, volledige runtime-routebereikbaarheid, alle dataflows, live isolatie, CI-uitkomst. Zie PROJECT_VERIFICATIE_FASE3.md voor eigenaarstest. Geen poort sluiten.
## Acceptatie en vervolg
GEN-02 is een voorlopige baseline; volledige code- en testmatrix blijft open. CI op mergecommit en deze PR controleren; bij rood oorzaak onderzoeken vóór afhankelijk werk. GEN-03 na eigenaaracceptatie: preview-builds read-only diagnosticeren. Geen runtime-, workflow-, database- of hostingwijziging. Rollback: PR sluiten of documentatiecommit terugdraaien.
