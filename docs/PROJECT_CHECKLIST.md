# PROJECT_CHECKLIST — afvinkbaar plan Personal Ecosystem

Het complete, afvinkbare uitvoeringsplan. Aantallen en voortgang staan in [PROJECT_STATUS.md](PROJECT_STATUS.md); volgorde, prioriteit en complexiteit in [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md); algemene acceptatie- en testniveaus in [PROJECT_ACCEPTANCE_CRITERIA.md](PROJECT_ACCEPTANCE_CRITERIA.md); afhankelijkheden en releasepoorten in [PROJECT_DEPENDENCIES.md](PROJECT_DEPENDENCIES.md); bewijs en bronnen in [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

## Afvinkregels

- `- [ ]` = nog te doen; `- [x]` = aantoonbaar afgerond. Alleen KEES vinkt een taak af, of COPILOT in een PR die KEES merget.
- Afvinken mag alleen als: (1) de implementatie gereed is, (2) de bijbehorende tests geslaagd zijn, (3) de acceptatiecriteria gehaald zijn, (4) bewijs (PR, commit, testresultaat) onder de taak staat, (5) benodigde goedkeuring is verkregen. Een groene build alleen volstaat niet.
- Bij afvinken: vul de regel **Bewijs** in en werk [PROJECT_STATUS.md](PROJECT_STATUS.md) bij (telling: zie daar).
- Statuswaarden: `OPEN`, `GOEDKEURING NODIG` (eerst akkoord van KEES), `GEBLOKKEERD` (poort of besluit ontbreekt), `DONE`.
- Taken met `DONE` aan de start zijn **baseline**: reeds op `main` geleverd en door KEES gemerged; het bewijs is de repository en CI-run 48315674484. Ze zijn bewust beperkt tot wat is geleverd (bijv. alleen bouwstenen) en dekken niet de aansluiting of productievrijgave.
- Verantwoordelijken: KEES, COPILOT, CHATGPT (zie roadmap). Filteren: zoek in deze pagina op `Fase`, `App:`, `Prio: P0`, `Verantw.: KEES` of `Status: GEBLOKKEERD`.

## Fase 0 — Projectfundament

_Architectuurcontrole, documentatie, releasepoorten, projectstructuur_

- [x] **F0-00** — Basisdocumentatie: 32 ADR's, STATUS, DATA_OWNERSHIP, DEPLOYMENT, SECURITY aanwezig
  - Fase: 0 · App: Platform · Prio: P1 · Status: DONE · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: n.v.t.
  - Bewijs: docs/adr/0001–0032, docs/STATUS.md; op main (HEAD 1a9a659) · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F0-01** — Review en akkoord op de PROJECT_*-documenten van deze audit
  - Fase: 0 · App: Platform · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: —
  - Goedkeuring/poort: Kees beoordeelt de featurebranch; Copilot merget niet
  - Acceptatie: Alle NEEDS VERIFICATION-punten beoordeeld; branch klaar om te mergen door Kees
  - Testvereisten: Review door Kees
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F0-02** — Architectuurbeoordeling van roadmap, gaps (G-xx) en geopende ADR-conflicten
  - Fase: 0 · App: Platform · Prio: P0 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: F0-01
  - Acceptatie: Schriftelijke beoordeling per gap-ID; bevindingen verwerkt in PROJECT_ARCHITECTURE_GAPS.md
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F0-03** — Voorstel GitHub Project-board beoordelen (zie PROJECT_DEPENDENCIES.md § Project-board)
  - Fase: 0 · App: Platform · Prio: P2 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F0-01
  - Goedkeuring/poort: aanmaken van een Project vereist akkoord; het gebruikte token had geen projectrechten
  - Acceptatie: Kees besluit ja/nee; zo ja als aparte taak
  - Testvereisten: Handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F0-04** — Branch protection op main met verplichte `verify` (aanbeveling in STATUS.md)
  - Fase: 0 · App: Platform · Prio: P1 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: —
  - Goedkeuring/poort: externe GitHub-instelling
  - Acceptatie: Een PR zonder groene `verify` kan niet gemerged worden
  - Testvereisten: Handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F0-05** — STATUS.md actualiseren: testtelling ("stand na #99"), datum module-details, verwijzing naar PROJECT_STATUS.md
  - Fase: 0 · App: Platform · Prio: P2 · Status: GOEDKEURING NODIG · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F0-01
  - Goedkeuring/poort: wijzigt bestaand centraal document
  - Acceptatie: STATUS.md noemt actuele CI-run en testaantallen; geen tegenstrijdigheid met PROJECT_STATUS.md
  - Testvereisten: `git diff --check`, review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F0-06** — DATA_OWNERSHIP.md bijwerken voor ADR 0032 (eigen PE-project) en verouderde Hub-/`hub.*`-/`quest.*`-rijen
  - Fase: 0 · App: Platform · Prio: P2 · Status: GOEDKEURING NODIG · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F0-01
  - Goedkeuring/poort: wijzigt bestaand centraal document
  - Acceptatie: Tabel sluit aan op ADR 0020/0023/0026/0032; CHATGPT beoordeelt
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [x] **F0-07** — Flaky test onderzoeken: `apps/ecosystem/src/vault/session.test.ts:33` faalde eenmalig in een lokale run, slaagde bij herhaling
  - Fase: 0 · App: Platform · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Oorzaak aangetoond en opgelost of gedocumenteerd; 20 opeenvolgende runs groen
  - Testvereisten: Unit (herhaald), CI
  - Bewijs: PR: #130 · Commit: main@6a854be · Testresultaat: oorzaak = foute herstelcode kon (kans 1/32) gelijk zijn aan de echte; fix gemerged; 20 opeenvolgende runs van session.test.ts groen (lokaal), CI op main groen · Bestanden: apps/ecosystem/src/vault/session.test.ts · Goedkeuring: gemerged en geaccepteerd door KEES

- [ ] **F0-08** — Opruimvoorstel voor 117 remote branches naast main (o.a. 52 `kesga44-jpg-patch-*`; squash-merges maken `--merged` onbetrouwbaar); niets verwijderen zonder akkoord
  - Fase: 0 · App: Platform · Prio: P3 · Status: GOEDKEURING NODIG · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F0-01
  - Goedkeuring/poort: verwijderen vereist expliciete goedkeuring
  - Acceptatie: Lijst met per branch gemerged ja/nee; Kees keurt lijst goed
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F0-09** — Oorzaak Cloudflare-preview-buildfouten op PR-branches onderzoeken (bekend in STATUS, niet onderzocht)
  - Fase: 0 · App: Platform · Prio: P3 · Status: GOEDKEURING NODIG · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: —
  - Goedkeuring/poort: eventuele Cloudflare-wijziging vereist akkoord
  - Acceptatie: Rapport met oorzaak; geen configuratiewijziging
  - Testvereisten: Analyse
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F0-10** — Releasepoortenregister (P-1..P-6, G-SPORT, A10, livegang) onderhouden in PROJECT_DEPENDENCIES.md
  - Fase: 0 · App: Platform · Prio: P0 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F0-01
  - Acceptatie: Elke poort heeft status, bewijs en eigenaar; consistent met STATUS.md en ADR 0021/0030/0032
  - Testvereisten: Review door CHATGPT
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 1 — Account en beveiliging

_Auth, TOTP, sessie, kluis, recovery, vergrendeling, P-6 afronden_

- [x] **F1-00** — Lokale kluis (testbuild): aanmaken, herstelcode, openen, wachtwoord wijzigen, versleutelde IndexedDB, inactiviteitsvergrendeling, afmeldbarrière
  - Fase: 1 · App: Account · Prio: P0 · Status: DONE · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: apps/ecosystem/src/vault/*, tests/e2e/vault-*.spec.ts; CI-run 48315674484 (success). Alleen `build:vault`, niet in productiebuild · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [x] **F1-01** — Bouwstenen gemerged: PeAuth-verifier, PeAccount, PeLogin, SessionAccess, `refreshSession()` (#120, #125, #126, #128) — NIET aangesloten
  - Fase: 1 · App: Account · Prio: P0 · Status: DONE · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit, `test:auth` (CI)
  - Bewijs: alleen de bouwstenen; aansluiting is F1-02/F1-03. vault/peAccount.ts, peAuth.ts, sessionAccess.ts, PeLogin.tsx; CI-run 48315674484 · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F1-02** — PeLogin/PeAccount aansluiten op VaultGate in de vault-build: aanmelden → TOTP (aal2) → kluis openen
  - Fase: 1 · App: Account · Prio: P0 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F1-01
  - Acceptatie: ADR 0030 § 2: zonder login+TOTP+kluis alleen inlogscherm; geen module/dashboard/import bereikbaar; synthetische gegevens
  - Testvereisten: Unit, E2E (lokale Supabase), `test:auth`
  - Bewijs: PR: #133 · Commit: main@6a854be · Testresultaat: tsc, vitest, E2E vault-gate/vault-encrypted 15/15, build:vault (lokaal); niet getest tegen echte Supabase · Bestanden: apps/ecosystem/src/vault/{AccountGate,VaultEntry,accountConfig}.ts(x), main.tsx · Goedkeuring: gemerged door KEES · Opmerkingen: GEDEELTELIJK, niet afgevinkt: poort is opt-in (VITE_PE_AUTH_URL/KEY); fail-closed (ADR 0030 § 2) en E2E met lokale Supabase ontbreken; CSP-aanpassing vraagt akkoord (F1-14)

- [ ] **F1-03** — Sessievernieuwing aansluiten: `refreshSession()` vóór tokenverloop; bij weigering kluis sluiten en sign-out doorgeven
  - Fase: 1 · App: Account · Prio: P0 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F1-02
  - Acceptatie: Bij ongeldige/verlopen/aal1-sessie: kluis vergrendeld, sleutel uit geheugen, uitgelogd; beperking offline-intrekking gedocumenteerd
  - Testvereisten: Unit, E2E met afgedwongen weigering, `test:auth`
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-04** — Automatische vergrendeling koppelen aan sessie-/tokenstatus naast inactiviteit (ADR 0031 § 3, ADR 0030 § 2)
  - Fase: 1 · App: Account · Prio: P0 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F1-03
  - Acceptatie: Vergrendelen bij inactiviteit (5–60 min) én bij sessiefout; niet-opgeslagen invoer blijft versleuteld bewaard
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-05** — Offlinegedrag: koude start offline toont "Geen verbinding. Inloggen vraagt een verbinding."; tijdelijk offline binnen geldige sessie
  - Fase: 1 · App: Account · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F1-03
  - Acceptatie: Koude start offline → melding; offline binnen sessie → lokaal versleuteld; na tokenverloop → opslaan en vergrendelen
  - Testvereisten: E2E (offline), unit
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-06** — Afmelden inschakelen zodra sync wijzigingen kan bevestigen (afmeldbarrière bestaat; afmelden staat nu uit)
  - Fase: 1 · App: Account · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F1-02, F2-03
  - Acceptatie: Afmelden pas na bevestigde sync of expliciete lokale weggooikeuze; tabbladrace getest
  - Testvereisten: E2E (logout-barrier uitbreiden)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-07** — Accountverwijdering/export/herstelcode (ADR 0019, 0029) verifiëren en ontbrekende delen bouwen
  - Fase: 1 · App: Account · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F1-02
  - Acceptatie: Rapport per ADR 0029-eis; PE-verwijdering wist kluis+PE-records maar niet de Auth-login; export vooraf
  - Testvereisten: Unit, E2E (p6-cache-deletion uitbreiden)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-08** — E2E-keten login → TOTP → kluis → vergrendelen → heropenen tegen lokale Supabase met synthetische accounts
  - Fase: 1 · App: Account · Prio: P0 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F1-02
  - Acceptatie: Test draait in CI zonder externe diensten en slaagt
  - Testvereisten: E2E + `test:auth` (CI)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-09** — Beveiligingsreview P-6-aansluiting (sleutelbeheer, geheugen, tokenopslag, CSP/headers in `_headers`)
  - Fase: 1 · App: Account · Prio: P0 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: F1-04
  - Acceptatie: Reviewrapport zonder open P0-bevindingen
  - Testvereisten: Review + `npm audit`
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-10** — P-4 beoordelen: toepasbaarheid ISO-17 na eigen project (ADR 0032) en afzonderlijk testplan goedkeuren
  - Fase: 1 · App: Account · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: —
  - Goedkeuring/poort: productieproeven vereisen veiligheidsplan en toestemming
  - Acceptatie: Besluit gedocumenteerd; testplan P-4 goedgekeurd of vervallen verklaard
  - Testvereisten: Handmatig + CHATGPT-review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-11** — Handmatige hersteltest met eigenaarsleutel (P-2 open) afronden
  - Fase: 1 · App: Account · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: —
  - Goedkeuring/poort: handmatig; geen geheimen delen met AI-tools
  - Acceptatie: Hersteltest gelukt en vastgelegd (zonder geheimen)
  - Testvereisten: Handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-12** — P-5 live isolatie aantonen (schema `pe`, API-blootstelling); migratie niet herhalen
  - Fase: 1 · App: Account · Prio: P0 · Status: GEBLOKKEERD · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: F1-10
  - Blokkade: wacht op P-4-besluit en afzonderlijke toestemming voor live test
  - Acceptatie: Live isolatie bewezen volgens docs/accounts/P-5_UITVOERING.md
  - Testvereisten: Database-test (live), handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-13** — Productie-authenticatieproef (PE-Auth, TOTP, synthetisch account) met afzonderlijke goedkeuring
  - Fase: 1 · App: Account · Prio: P0 · Status: GEBLOKKEERD · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: F1-03, F1-10, F1-12
  - Blokkade: productieconfiguratie vereist expliciet akkoord (ADR 0032)
  - Acceptatie: Aanmelden, TOTP en sessievernieuwing bewezen op PE-project met testaccount
  - Testvereisten: Productie getest (Kees)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-14** — Productieconfiguratie (publishable key, build met kluis, Cloudflare) vrijgeven
  - Fase: 1 · App: Account · Prio: P0 · Status: GEBLOKKEERD · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: F1-13, F2-12, F13-03
  - Blokkade: geen productiewijziging zonder expliciete goedkeuring
  - Acceptatie: Productiebuild bevat kluis; rollback getest
  - Testvereisten: Productie getest (Kees)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F1-15** — P-6 formeel afronden: alle onderdelen + poorten P-2..P-5 + livegang
  - Fase: 1 · App: Account · Prio: P0 · Status: GEBLOKKEERD · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F1-02, F1-03, F1-04, F1-05, F1-06, F1-07, F1-08, F1-09, F1-11, F1-14, F2-12
  - Blokkade: P-6 wordt nooit afgerond op basis van alleen de sessievernieuwing
  - Acceptatie: Kees tekent P-6 af; STATUS.md bijgewerkt
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 2 — Local-first en synchronisatie

_IndexedDB, datamodel, sync, conflicten, back-up, herstel_

- [x] **F2-00** — Lokale IndexedDB per module + centrale back-up/herstel met controlegetal en herstelvergrendeling
  - Fase: 2 · App: Opslag · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: packages/storage, apps/ecosystem/src/backup.ts, restore.ts; tests/e2e/ecosystem.spec.ts ("centrale back-up"); CI-run 48315674484 · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [x] **F2-01** — Versleutelde sync-bouwstenen gemerged: adapter, journal, transports, lokale Supabase-integratietest (#116, #117, #121, #123, #124) — NIET aangesloten
  - Fase: 2 · App: Opslag · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + integratie (CI)
  - Bewijs: alleen bouwstenen; aansluiting is F2-03. vault/encryptedSyncAdapter.ts, syncJournal.ts, peSyncTransport.ts, peVaultTransport.ts; `test:p5:integration` (CI) · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [x] **F2-02** — Datamodelinventaris per module: welke stores zijn versleuteld/gesynct; ontbrekende stores; schemaversies
  - Fase: 2 · App: Opslag · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Tabel per module/store (versleuteld, gesynct); ontbrekend = nieuwe taak
  - Testvereisten: Review (CHATGPT)
  - Bewijs: PR: #131 · Commit: main@6a854be · Testresultaat: n.v.t. (documentatie; afgeleid uit code, geen runtime-meting) · Bestanden: docs/PROJECT_DATAMODEL_INVENTORY.md · Goedkeuring: gemerged en geaccepteerd door KEES · Opmerkingen: hiaten D-01..D-06 zijn vervolgwerk; CHATGPT-review nog niet uitgevoerd

- [ ] **F2-03** — Sync-adapter, journal en transport aansluiten op de app (vault-build, lokale Supabase)
  - Fase: 2 · App: Opslag · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: XL
  - Afhankelijk van: F1-02, F2-02
  - Acceptatie: Wijziging op apparaat A verschijnt op B (twee browsercontexten); journal herstelt na onderbreking; geen plaintext op server
  - Testvereisten: Integratie (`test:p5:integration`), E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-04** — Zichtbare sync-status en foutafhandeling in UI (wachtend, mislukt, conflict)
  - Fase: 2 · App: Opslag · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F2-03
  - Acceptatie: Status zichtbaar; fouten bewaren lokale wijzigingen; retry werkt
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-05** — Conflictbehandeling met gebruikerskeuze (nooit stil overschrijven) en tombstone-validatie in de UI
  - Fase: 2 · App: Opslag · Prio: P0 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F2-03
  - Acceptatie: Conflict toont beide versies; keuze bewaard; lokale wijzigingen beschermd (#113/#114-regels)
  - Testvereisten: Unit, E2E (twee contexten)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-06** — Back-up/herstel van de versleutelde kluis samen met sync (herstelcoördinator + sync-lock)
  - Fase: 2 · App: Opslag · Prio: P0 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F2-03
  - Acceptatie: Herstel tijdens sync geeft geen dataverlies; terugval bij moduleherstelfout blijft werken
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-07** — Handmatige herstelproef Supabase Storage (P-2 open)
  - Fase: 2 · App: Opslag · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: —
  - Goedkeuring/poort: handmatig, externe omgeving
  - Acceptatie: Hersteld en vastgelegd
  - Testvereisten: Handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-08** — Sync-prestatie en limieten (10.000 transacties, 3.650 notities) tegen API_LIMITS.md
  - Fase: 2 · App: Opslag · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F2-03
  - Acceptatie: Volledige sync binnen vastgelegde grenzen; geen UI-blokkade
  - Testvereisten: Performance-test
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-09** — Generiek IndexedDB-migratieraamwerk met upgrade-fixtures voor nieuwe modules/schema's
  - Fase: 2 · App: Opslag · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Elke nieuwe store heeft upgrade-test; restore weigert verkeerde versie zonder writes
  - Testvereisten: Unit
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-10** — Beoordeling conflictmodel en sync-protocol (ADR 0021 § 4)
  - Fase: 2 · App: Opslag · Prio: P1 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: F2-05
  - Acceptatie: Beoordeling zonder open P0/P1-punten
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-11** — Goedkeuring live sync-proef (PE-project, synthetische data)
  - Fase: 2 · App: Opslag · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F2-05, F2-06, F1-13
  - Goedkeuring/poort: externe database/productie
  - Acceptatie: Schriftelijke toestemming
  - Testvereisten: Handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F2-12** — Live sync-proef uitvoeren en vastleggen
  - Fase: 2 · App: Opslag · Prio: P0 · Status: GEBLOKKEERD · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F2-11
  - Blokkade: wacht op F2-11
  - Acceptatie: Sync tussen twee apparaten, conflict en herstel bewezen op live
  - Testvereisten: Productie getest
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 3 — Zelfstandige applicatiearchitectuur

_App-routing, identiteit, navigatie, manifesten, service workers, isolatie_

- [x] **F3-00** — Zeven installeerbare apps (optie A): eigen manifest-id, naam, kleur, startpad; één origin, één service worker, scope `/`
  - Fase: 3 · App: Platform · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: apps/ecosystem/src/installableApps.ts; tests/e2e/installable-apps.spec.ts; CI-run 48315674484. Let op: geen eigen scope of isolatie (zie G-A1) · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [x] **F3-01** — Spike: per-app `scope` op één origin (bijv. `/groei/`), eigen service-worker-scope, installatiegedrag Chrome/Safari/Android
  - Fase: 3 · App: Platform · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Rapport met bewijs per platform en beperkingen (iOS: NEEDS VERIFICATION op apparaat)
  - Testvereisten: Browser (Chromium), handmatig
  - Bewijs: PR: #132 · Commit: main@6a854be · Testresultaat: n.v.t. · Bestanden: docs/PROJECT_SPIKES_STANDALONE_PWA.md · Goedkeuring: gemerged en geaccepteerd door KEES · Opmerkingen: uitsluitend bureauonderzoek; geen Chromium-/apparaattest (iOS blijft NEEDS VERIFICATION)

- [x] **F3-02** — Spike: aparte origins/subdomeinen + gedeelde auth/vault (ADR 0007, 0017): impact op IndexedDB, sessie, kluis, sync
  - Fase: 3 · App: Platform · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Rapport met varianten, risico's, kosten; geen productiewijziging
  - Testvereisten: Analyse
  - Bewijs: PR: #132 · Commit: main@6a854be · Testresultaat: n.v.t. · Bestanden: docs/PROJECT_SPIKES_STANDALONE_PWA.md · Goedkeuring: gemerged en geaccepteerd door KEES · Opmerkingen: bureauonderzoek; besluit vraagt nieuwe ADR (F3-03)

- [ ] **F3-03** — Architectuurbeoordeling spikes + conceptvoorstel nieuwe ADR (ADR 0020/0005 niet wijzigen; herzien via nieuwe ADR)
  - Fase: 3 · App: Platform · Prio: P1 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: F3-01, F3-02
  - Acceptatie: Voorstel met onderbouwde aanbeveling
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-04** — Architectuurbesluit zelfstandige apps (nieuwe ADR, nummer nader te bepalen)
  - Fase: 3 · App: Platform · Prio: P1 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F3-03
  - Goedkeuring/poort: wijzigt productiearchitectuur (ADR 0020)
  - Acceptatie: Geaccepteerde ADR
  - Testvereisten: Handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-05** — Appschil per applicatie: eigen entrypoint, navigatie, layout en werkruimte volgens ADR
  - Fase: 3 · App: Platform · Prio: P1 · Status: GEBLOKKEERD · Verantw.: COPILOT · Complexiteit: XL
  - Afhankelijk van: F3-04
  - Blokkade: wacht op F3-04
  - Acceptatie: Elke app opent als zelfstandige omgeving met eigen navigatie, niet als tabblad
  - Testvereisten: Unit, E2E per app
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-06** — Manifesten per app: eigen scope, PNG-iconen (maskable + apple-touch), shortcuts, screenshots
  - Fase: 3 · App: Platform · Prio: P1 · Status: GEBLOKKEERD · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F3-04
  - Blokkade: wacht op F3-04
  - Acceptatie: Manifestvalidatie slaagt; icoon correct op iOS/Android
  - Testvereisten: Unit, browser, handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-07** — Service-worker-strategie per app (precache, updateprompt, versiebeheer)
  - Fase: 3 · App: Platform · Prio: P1 · Status: GEBLOKKEERD · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F3-04
  - Blokkade: wacht op F3-04
  - Acceptatie: Update en offline per app getest; geen cross-app cache-vervuiling
  - Testvereisten: E2E offline + update
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-08** — Gedeelde infrastructuur: auth/vault/sync/UI als packages zonder appafhankelijkheden (bestaand: core, storage, ui)
  - Fase: 3 · App: Platform · Prio: P1 · Status: GEBLOKKEERD · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F3-04
  - Blokkade: wacht op F3-04
  - Acceptatie: Geen package importeert een app; typecheck en tests groen
  - Testvereisten: Unit, typecheck
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-09** — Navigatie tussen apps: launcher → app → terug naar Home; deeplinks; geen dubbel inloggen
  - Fase: 3 · App: Platform · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F3-05, F1-02
  - Acceptatie: Klik op app opent die app; sessie gedeeld waar ADR toestaat
  - Testvereisten: E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-10** — App-isolatie: data- en routegrenzen per app (ADR 0020 § 2 leescontracten) met tests afgedwongen
  - Fase: 3 · App: Platform · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F3-05
  - Acceptatie: Alleen leescontracten tussen apps; test faalt bij directe toegang
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-11** — Gemeenschappelijke design language (tokens, componenten) in `@ecosystem/ui`
  - Fase: 3 · App: Platform · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Tokens gedocumenteerd; alle apps gebruiken ze
  - Testvereisten: Unit, visuele check
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-12** — Lot van legacy-apps `apps/hub`, `apps/sportapp`, `apps/sidequest` (nog in `build:all`; Hub-code wordt door ecosystem gebruikt)
  - Fase: 3 · App: Platform · Prio: P2 · Status: GOEDKEURING NODIG · Verantw.: CHATGPT · Complexiteit: S
  - Afhankelijk van: F3-04
  - Goedkeuring/poort: verwijderen vereist expliciete goedkeuring
  - Acceptatie: Voorstel behouden/archiveren/verwijderen; niets verwijderd zonder akkoord
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F3-13** — Acceptatie zelfstandige-app-architectuur
  - Fase: 3 · App: Platform · Prio: P1 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F3-05, F3-06, F3-07, F3-09, F3-10
  - Acceptatie: Kees accepteert op desktop en mobiel
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 4 — Personal Ecosystem Home

_Dashboard, widgets, Daily Focus, Quick Actions, applicatieoverzicht_

- [x] **F4-00** — Widgetdashboard: module-samenvattingen, aanpasbare volgorde/zichtbaarheid, weekreview, herinneringen, weer, appsnelkoppelingen
  - Fase: 4 · App: Home · Prio: P2 · Status: DONE · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: apps/ecosystem/src/dashboard/*; tests/e2e/ecosystem.spec.ts; #127; CI-run 48315674484 · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F4-01** — Ontwerpbrief Home afgeleid van designreferentie (niet kopiëren): kaarten, grafieken, hiërarchie, breakpoints
  - Fase: 4 · App: Home · Prio: P2 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Brief dekt secties A–H en breakpoints 375/768/1280
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F4-02** — ADR uitgebreide leescontracten: Home toont gewicht, netto-inkomen, spaargeld e.d. (nu alleen aantallen/"is ingevuld", ADR 0020 § 2)
  - Fase: 4 · App: Home · Prio: P1 · Status: GOEDKEURING NODIG · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: —
  - Goedkeuring/poort: wijzigt dataminimalisatiebesluit
  - Acceptatie: ADR beschrijft per veld bron, eigenaar, privacy en toestemming
  - Testvereisten: Review + akkoord Kees
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F4-03** — Welcome Dashboard: begroeting, datum/dag, dagelijkse reflectie, belangrijkste prioriteit
  - Fase: 4 · App: Home · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F5-04
  - Acceptatie: Prioriteit/reflectie komen uit Personal Growth (geen tweede opslag)
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F4-04** — Daily Focus: taken, gewoontes, afspraken, geplande trainingen, studiemomenten
  - Fase: 4 · App: Home · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F5-03, F5-04, F4-02
  - Acceptatie: Elk item verwijst naar de eigenaar-app; geen kopie
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F4-05** — Widgets Personal Growth, Health & Fitness, Finance & Wealth, Knowledge & Learning met inhoudelijke cijfers
  - Fase: 4 · App: Home · Prio: P2 · Status: GOEDKEURING NODIG · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F4-02
  - Goedkeuring/poort: afhankelijk van F4-02
  - Acceptatie: Elke widget toont vastgelegde velden uit een leescontract; unit-test per contract
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F4-06** — Quick Actions: taak toevoegen, gewoonte afvinken, uitgave, training, notitie/inzicht
  - Fase: 4 · App: Home · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F5-03, F3-09
  - Acceptatie: Elke actie schrijft in de eigenaar-app via contract; versleuteld en offline getest
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F4-07** — Applicatieoverzicht aansluiten op nieuwe appstructuur (7 vision-apps)
  - Fase: 4 · App: Home · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F3-05
  - Acceptatie: Overzicht toont alleen bestaande apps met werkende deeplink
  - Testvereisten: E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F4-08** — Visuele herziening en responsief gedrag (375/768/1280), grafieken en voortgangsindicatoren
  - Fase: 4 · App: Home · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F4-01
  - Acceptatie: Geen horizontale scroll; Playwright-checks op drie breedtes
  - Testvereisten: E2E (responsive)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F4-09** — Acceptatie Home
  - Fase: 4 · App: Home · Prio: P2 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F4-03, F4-04, F4-05, F4-06, F4-07, F4-08
  - Acceptatie: Kees accepteert
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 5 — Personal Growth

_Goals, habits, tasks, planner, journal, challenges, experiments, Growth System_

- [x] **F5-00** — Groei: doelen/subdoelen, acties, gewoontes+checks, vaardigheden, evaluaties, Growth System (1-1-5-3-1-35-30-5-10-10), 10/10-regel; SIDEQUEST-quests en beloningen
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: DONE · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: apps/ecosystem/src/modules/groei/domain.ts (+test), modules/quest.tsx; tests/e2e/ecosystem.spec.ts; CI-run 48315674484 · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F5-01** — Growth System-regels en 10/10-systematiek letterlijk verifiëren tegen brondocumenten en ADR 0027; behoud ongewijzigd
  - Fase: 5 · App: Personal Growth · Prio: P1 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Matrix regel ↔ code ↔ test zonder afwijking
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-02** — Tasks: acties uitbreiden met deadline, prioriteit en herhaling (zonder bestaande functionaliteit te verwijderen)
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Bestaande acties blijven werken (upgrade-fixture); filter op deadline/prioriteit
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-03** — Daily Planner (taken, gewoontes, trainingen, studiemomenten per dag)
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F5-02
  - Acceptatie: Dagplan; items verwijzen naar eigenaar; leescontracten getest
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-04** — Dagelijkse prioriteit en reflectie (eigenaar Growth; link met Dagboek)
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F5-02
  - Acceptatie: Opslag in Growth; Dagboek blijft eigenaar van dagboeknotities
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-05** — Challenges (persoonlijk; huishoudchallenges blijven in Samen Thuis, ADR 0003)
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F10-01
  - Acceptatie: Persoonlijke challenges; geen Samen Thuis-data
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-06** — Experiments (hypothese, periode, meting, uitkomst)
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Levenscyclus getest; archiveren behoudt data
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-07** — Besluit Journal: bestaand Dagboek (eigen module) versus Growth Journal — één eigenaar
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: GOEDKEURING NODIG · Verantw.: CHATGPT · Complexiteit: S
  - Afhankelijk van: —
  - Goedkeuring/poort: architectuurbesluit Kees
  - Acceptatie: Besluit in ADR/DATA_OWNERSHIP; geen dubbele opslag
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-08** — Progress-inzichten: wat wil ik bereiken / doen / gedaan / consistent / vooruitgang / bijsturen
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F5-02
  - Acceptatie: Overzicht beantwoordt de zes vragen met echte data
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-09** — UX-advies geïnspireerd op Easlo-achtige systemen (alleen inspiratie)
  - Fase: 5 · App: Personal Growth · Prio: P3 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Advies verwerkt in backlog
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F5-10** — Acceptatie Personal Growth
  - Fase: 5 · App: Personal Growth · Prio: P2 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F5-02, F5-03, F5-04, F5-05, F5-06, F5-07, F5-08
  - Acceptatie: Kees accepteert
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 6 — Knowledge & Development

_Knowledge base, books, courses, research, study notes, podcasts, football_

- [x] **F6-00** — Kennis: bronnen (boek/cursus/podcast/…), highlights+notities, inzichten, acties in Groei, vijfstappenprogramma, logboek, makers, analyse; categorie Voetbal
  - Fase: 6 · App: Knowledge · Prio: P2 · Status: DONE · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: apps/ecosystem/src/modules/kennis/*; tests/e2e/ecosystem.spec.ts; CI-run 48315674484 · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F6-01** — Gapanalyse t.o.v. visie: Research, References, Courses als eigen onderdeel, Study Notes, globale zoekfunctie
  - Fase: 6 · App: Knowledge · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Matrix visie ↔ bestaande schermen; ontbrekend = taken
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F6-02** — Research (onderzoeksvragen, bronnen, conclusies)
  - Fase: 6 · App: Knowledge · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F6-01
  - Acceptatie: CRUD, koppeling aan bron/inzicht, tests
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F6-03** — References (verwijzingen) gekoppeld aan bronnen
  - Fase: 6 · App: Knowledge · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F6-01
  - Acceptatie: Verwijzingen bewaard en doorzoekbaar
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F6-04** — Globale zoekfunctie over Kennis (incl. Voetbal-filter)
  - Fase: 6 · App: Knowledge · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Zoek op titel/tekst/tag; ontsleutelde data alleen in geheugen
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F6-05** — Kennis koppelen aan projecten en andere apps (links-store)
  - Fase: 6 · App: Knowledge · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F10-02
  - Acceptatie: Link verwijst via ID; geen kopie
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F6-06** — Beoordeling opslag: Kennis deelt IndexedDB `personal-ecosystem-groei` met Groei — splitsen of bewust houden
  - Fase: 6 · App: Knowledge · Prio: P1 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: S
  - Afhankelijk van: F3-04
  - Acceptatie: Besluit met migratiegevolgen
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F6-07** — Acceptatie Knowledge & Development
  - Fase: 6 · App: Knowledge · Prio: P2 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F6-02, F6-04, F6-05
  - Acceptatie: Kees accepteert
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 7 — Finance & Wealth

_Dashboard, income, expenses, budget, savings, wealth, investment plan, money manual_

- [x] **F7-00** — Financiën: transacties, categorieën, inkomstenbronnen, budgetten, spaarpotten, rapportage, Money Manual, Investment Plan (planning)
  - Fase: 7 · App: Finance · Prio: P2 · Status: DONE · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: apps/ecosystem/src/modules/financien/*; tests/e2e/ecosystem.spec.ts; CI-run 48315674484 · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F7-01** — Gapanalyse: terugkerende uitgaven, inkomensontwikkeling, trends, spaarscenario's, Financial Goals
  - Fase: 7 · App: Finance · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Matrix visie ↔ bestaande schermen
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-02** — Terugkerende uitgaven en maandoverzichten
  - Fase: 7 · App: Finance · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F7-01
  - Acceptatie: Terugkerende regels geven geen dubbele transacties; maandgrenzen getest
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-03** — Inkomensontwikkeling en financiële trends op het dashboard
  - Fase: 7 · App: Finance · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F7-01
  - Acceptatie: Trendgrafiek uit echte transacties
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-04** — Besluit Financial Goals: eigenaar Finance versus Growth (K-A: doelen in Groei, via links) — één bron van waarheid
  - Fase: 7 · App: Finance · Prio: P1 · Status: GOEDKEURING NODIG · Verantw.: CHATGPT · Complexiteit: S
  - Afhankelijk van: —
  - Goedkeuring/poort: architectuurbesluit Kees
  - Acceptatie: Besluit vastgelegd; koppelmodel zonder duplicaat
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-05** — Wealth-ADR: "vermogensontwikkeling" zonder portefeuilleadministratie of actuele portefeuillewaarden
  - Fase: 7 · App: Finance · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: —
  - Goedkeuring/poort: grens K-B / Samen Thuis
  - Acceptatie: ADR definieert exact toegestane en verboden velden
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-06** — Wealth-onderdeel implementeren volgens F7-05
  - Fase: 7 · App: Finance · Prio: P2 · Status: GEBLOKKEERD · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F7-05
  - Blokkade: wacht op ADR F7-05
  - Acceptatie: Geen posities/transacties/portefeuillewaarde/rendement; guard-test
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-07** — Spaarscenario's en deadlines verifiëren/uitbreiden (budgetScenarios, spaarpotten)
  - Fase: 7 · App: Finance · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F7-01
  - Acceptatie: Scenario berekent einddatum/benodigde inleg
  - Testvereisten: Unit
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-08** — Scheidingsguard Samen Thuis: persoonlijk versus huishoudfinanciën (bestaande `separation.test.ts` uitbreiden)
  - Fase: 7 · App: Finance · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Test bewijst dat PE geen huishouddata bevat
  - Testvereisten: Unit
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-09** — Money Manual-inhoud compleet (belastingen, toeslagen, pensioen, arbeidsvoorwaarden, onderhandelen, vermogensopbouw, beleggen, optimalisatie)
  - Fase: 7 · App: Finance · Prio: P3 · Status: OPEN · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Inhoud aangeleverd; alle secties aanwezig
  - Testvereisten: Handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F7-10** — Acceptatie Finance & Wealth
  - Fase: 7 · App: Finance · Prio: P2 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F7-02, F7-03, F7-06, F7-07
  - Acceptatie: Kees accepteert
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 8 — Health & Fitness

_Health dashboard, body, nutrition, meal planner, recipes, training, cardio, recovery_

- [x] **F8-00** — Lichaam (metingen, slaap, profiel), Voeding (dagboek, producten+barcode, recepten, plannen, afgeleide boodschappenlijst, autoplanner), Sport/Kracht/Duur (incl. FIT/TCX/GPX)
  - Fase: 8 · App: Health · Prio: P2 · Status: DONE · Verantw.: COPILOT · Complexiteit: XL
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: modules/lichaam, voeding, kracht, duur, sport.tsx; tests/e2e/ecosystem.spec.ts; CI-run 48315674484 · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F8-01** — Gapanalyse Health & Fitness: micronutriënten, dagdoelen, herstel, prestaties, Health Dashboard
  - Fase: 8 · App: Health · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Matrix visie ↔ schermen (micronutriënten niet gevonden in voeding/domain.ts)
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F8-02** — Afbakening Sport: bestaande PE-modules Sport/Kracht/Duur versus ADR 0002 (G-SPORT: Sport & Training blijft in Samen Thuis)
  - Fase: 8 · App: Health · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: —
  - Goedkeuring/poort: architectuurbesluit; Samen Thuis niet wijzigen
  - Acceptatie: Besluit: PE-sport is eigen data; geen koppeling met Samen Thuis zonder G-SPORT
  - Testvereisten: Handmatig + CHATGPT-review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F8-03** — Nutrition: micronutriënten, voedingswaarde per maaltijd, dagdoelen
  - Fase: 8 · App: Health · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F8-01
  - Acceptatie: Waarden uit product/recept; dagdoelen instelbaar
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F8-04** — Health Dashboard (gewicht, lichaam, training, activiteit, slaap en herstel)
  - Fase: 8 · App: Health · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F4-02
  - Acceptatie: Gebruikt leescontracten; geen ruwe gezondheidsdata op Home zonder ADR F4-02
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F8-05** — Recovery en Performance: belastingsregistratie, herstelscore, prestatiemetingen
  - Fase: 8 · App: Health · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F8-01
  - Acceptatie: Berekening gedocumenteerd en getest; geen medisch advies
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F8-06** — Meal Planner-guard: tijdelijk afgeleid lijstje, geen boodschappenhistorie; weekmenu blijft Samen Thuis
  - Fase: 8 · App: Health · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: —
  - Acceptatie: Test bewijst dat geen historie wordt opgeslagen
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F8-07** — Groeperen in één Health & Fitness-app (nu Voeding, Sport en Lichaam & Dagboek apart installeerbaar)
  - Fase: 8 · App: Health · Prio: P2 · Status: GEBLOKKEERD · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F3-05
  - Blokkade: wacht op F3-04/F3-05
  - Acceptatie: Eén app-identiteit met eigen navigatie; Dagboek conform F5-07
  - Testvereisten: E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F8-08** — Acceptatie Health & Fitness
  - Fase: 8 · App: Health · Prio: P2 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F8-03, F8-04, F8-05, F8-07
  - Acceptatie: Kees accepteert
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 9 — Career & Business

_Career goals, salary, negotiations, skills, applications, side income, entrepreneurship_

- [ ] **F9-01** — ADR en datamodel Career & Business (eigenaarschap versus Finance-inkomen en Groei-vaardigheden; gegevens van anderen: ADR 0028)
  - Fase: 9 · App: Career · Prio: P1 · Status: GOEDKEURING NODIG · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: —
  - Goedkeuring/poort: nieuwe app/architectuurbesluit
  - Acceptatie: ADR + datamodel zonder dubbele bron
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F9-02** — Career Goals (koppeling naar Growth-doelen via link)
  - Fase: 9 · App: Career · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F9-01, F3-05
  - Acceptatie: Link in plaats van kopie
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F9-03** — Salary Development en Employment Conditions (verwijst naar Finance-inkomsten)
  - Fase: 9 · App: Career · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F9-01
  - Acceptatie: Geen tweede inkomensbron; trendweergave
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F9-04** — Negotiations (voorbereiding, aanbod, uitkomst)
  - Fase: 9 · App: Career · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F9-03
  - Acceptatie: CRUD + koppeling salaris
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F9-05** — Skills & Competencies (bestaande Growth-vaardigheden hergebruiken)
  - Fase: 9 · App: Career · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F9-01
  - Acceptatie: Eén vaardighedenbron
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F9-06** — Education, Applications, Network (persoonsgegevens van anderen: ADR 0028)
  - Fase: 9 · App: Career · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F9-01
  - Acceptatie: Privacy-eisen ADR 0028 getest
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F9-07** — Side Income, Entrepreneurship, Business Projects
  - Fase: 9 · App: Career · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F9-01, F10-02
  - Acceptatie: Koppeling projecten; inkomsten verwijzen naar Finance
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F9-08** — Opportunity-beoordeling: opbrengst, tijd, risico, groei, netto-opbrengst per uur
  - Fase: 9 · App: Career · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F9-07
  - Acceptatie: Formule gedocumenteerd en getest
  - Testvereisten: Unit
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F9-09** — Acceptatie Career & Business
  - Fase: 9 · App: Career · Prio: P3 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F9-02, F9-03, F9-05, F9-08
  - Acceptatie: Kees accepteert
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 10 — Projects & Experiences

_Projects, experiences, milestones, life goals, evaluations_

- [ ] **F10-01** — ADR Projects & Experiences: eigenaarschap Projects/Challenges/Life Goals t.o.v. Growth-doelen en Career
  - Fase: 10 · App: Projects · Prio: P1 · Status: GOEDKEURING NODIG · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: —
  - Goedkeuring/poort: nieuwe app/architectuurbesluit
  - Acceptatie: ADR + datamodel zonder duplicaten
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F10-02** — Personal Projects en Project Planning (milestones)
  - Fase: 10 · App: Projects · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F10-01, F3-05
  - Acceptatie: Projecten koppelbaar aan doelen/taken/kennis
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F10-03** — Experiences en Life Goals
  - Fase: 10 · App: Projects · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F10-01
  - Acceptatie: CRUD; link naar Growth-doelen
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F10-04** — Evaluations en Reflections (hergebruik Growth-evaluaties/Dagboek via link)
  - Fase: 10 · App: Projects · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F10-02
  - Acceptatie: Geen tweede evaluatiebron
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F10-05** — Acceptatie Projects & Experiences
  - Fase: 10 · App: Projects · Prio: P3 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F10-02, F10-03, F10-04
  - Acceptatie: Kees accepteert
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 11 — Archive

_Archivering, historische gegevens, herstel, zoeken_

- [ ] **F11-01** — ADR archiefmodel: archiefvlag per eigenaar-record (geen tweede kopie), herstelregels
  - Fase: 11 · App: Archive · Prio: P1 · Status: GOEDKEURING NODIG · Verantw.: CHATGPT · Complexiteit: M
  - Afhankelijk van: —
  - Goedkeuring/poort: architectuurbesluit
  - Acceptatie: ADR zonder dubbele opslag
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F11-02** — Archiveren en herstellen in Growth, Projects, Kennis (archiveren ≠ verwijderen)
  - Fase: 11 · App: Archive · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F11-01
  - Acceptatie: Archiveren bewaart data; herstellen werkt; back-up bevat gearchiveerde data
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F11-03** — Archive-app met zoeken over gearchiveerde items
  - Fase: 11 · App: Archive · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F11-02, F3-05
  - Acceptatie: Zoek en filter; ontsleutelde data alleen in geheugen
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F11-04** — Acceptatie Archive
  - Fase: 11 · App: Archive · Prio: P3 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F11-03
  - Acceptatie: Kees accepteert
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 12 — Integratie

_Gedeelde gegevens, homepage-integratie, cross-app relaties, consistentie_

- [ ] **F12-01** — Leescontracten in `dashboard/summary.ts` uitbreiden volgens F4-02, met unit-tests per contract
  - Fase: 12 · App: Integratie · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F4-02
  - Acceptatie: Per contract minimale velden, test en DATA_OWNERSHIP-vermelding
  - Testvereisten: Unit
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F12-02** — Cross-app relaties via links-store (ADR 0024) voor nieuwe apps
  - Fase: 12 · App: Integratie · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F10-02, F9-02
  - Acceptatie: Links verwijzen op ID; verweesde links gedetecteerd
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F12-03** — Gegevensconsistentiecontroles (verweesde links, dubbele eigenaars) na restore/sync
  - Fase: 12 · App: Integratie · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F12-02
  - Acceptatie: Rapportage zonder verweesde links
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F12-04** — Herinneringen binnen de app (ADR 0022) uitbreiden naar nieuwe apps
  - Fase: 12 · App: Integratie · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F12-02
  - Acceptatie: Alleen eigen items; regels getest
  - Testvereisten: Unit
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F12-05** — Eindbeoordeling integratie en eigenaarschapstabel
  - Fase: 12 · App: Integratie · Prio: P2 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: S
  - Afhankelijk van: F12-03
  - Acceptatie: Geen tweede bron van waarheid
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 13 — PWA en mobiele optimalisatie

_iOS, Android, desktop, installatie, offline, opslag, navigatie_

- [ ] **F13-01** — iOS-installatie en opslaggedrag aantonen (Safari, standalone): IndexedDB-persistentie, opruiming, `navigator.storage.persist()`
  - Fase: 13 · App: PWA · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: F3-06
  - Goedkeuring/poort: fysiek apparaat; tot nu toe niets bewezen
  - Acceptatie: Protocol uitgevoerd en vastgelegd (zonder persoonlijke data)
  - Testvereisten: iOS-test (Kees)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F13-02** — Testprotocol iOS/Android/desktop opstellen en opslagpersistentie-aanvraag implementeren
  - Fase: 13 · App: PWA · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F3-06
  - Acceptatie: Protocol in docs; `persist()` aangevraagd en gemeld in UI
  - Testvereisten: Unit, handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F13-03** — Android- en desktopinstallatie (Chrome/Edge) en updateflow aantonen
  - Fase: 13 · App: PWA · Prio: P1 · Status: OPEN · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F3-06, F3-07
  - Acceptatie: Vastgelegd per apparaat
  - Testvereisten: Browser + handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F13-04** — Offline-E2E per app (na eerste bezoek en binnen sessie)
  - Fase: 13 · App: PWA · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F3-07, F1-05
  - Acceptatie: Offline start en gebruik geslaagd per app
  - Testvereisten: E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F13-05** — WebKit/Firefox-browserchecks aan Playwright toevoegen (nu alleen Chromium)
  - Fase: 13 · App: PWA · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: CI draait WebKit- en Firefox-smoke
  - Testvereisten: E2E (CI)
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F13-06** — Mobiele navigatie en responsive audit per app
  - Fase: 13 · App: PWA · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F3-05
  - Acceptatie: Geen layoutbreuk op 375px
  - Testvereisten: E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 14 — Data-import

_Importarchitectuur, mapping, validatie, preview, testimport, vrijgavepoorten_

- [x] **F14-00** — Notion-importvoorbereiding: importpagina, mappers Groei/Kennis, receptmappers, droogloop, rapport, terugdraaiplan — geen echte import
  - Fase: 14 · App: Import · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: Unit + E2E (CI)
  - Bewijs: apps/ecosystem/src/import/notion/*; tests/e2e/notion-import.spec.ts; #94, #95, #102, #103; CI-run 48315674484 · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F14-01** — Droogloop op de echte Notion-export door Kees (lokaal, buiten AI-tools) en mapping goedkeuren
  - Fase: 14 · App: Import · Prio: P1 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: —
  - Goedkeuring/poort: echte gegevens niet in AI-tools of repository
  - Acceptatie: Mapping goedgekeurd; vier open bronacties afgerond
  - Testvereisten: Handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F14-02** — Mappers voor nieuwe apps (Career, Projects, Archive) en overige bronnen
  - Fase: 14 · App: Import · Prio: P3 · Status: OPEN · Verantw.: COPILOT · Complexiteit: L
  - Afhankelijk van: F9-01, F10-01, F11-01
  - Acceptatie: Synthetische fixtures; dry-run-rapport
  - Testvereisten: Unit
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F14-03** — Validatie, preview, idempotentie en terugdraaien bevestigen met synthetische testimport
  - Fase: 14 · App: Import · Prio: P1 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F14-00
  - Acceptatie: Importeren, herhalen en terugdraaien zonder dubbele records
  - Testvereisten: Unit, E2E
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F14-04** — Importvrijgavechecklist (P-6 compleet, back-up, mapping akkoord)
  - Fase: 14 · App: Import · Prio: P0 · Status: GEBLOKKEERD · Verantw.: COPILOT · Complexiteit: S
  - Afhankelijk van: F1-15
  - Blokkade: echte import pas na P-6 en alle poorten
  - Acceptatie: Checklist ingevuld
  - Testvereisten: Review
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F14-05** — Echte Notion-import (door Kees, in de app, na expliciete toestemming)
  - Fase: 14 · App: Import · Prio: P0 · Status: GEBLOKKEERD · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: F14-01, F14-03, F14-04, F2-12
  - Blokkade: geen echte import voordat P-6 en alle poorten zijn afgerond
  - Acceptatie: Import uitgevoerd; controle en terugdraaiplan beschikbaar
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

## Fase 15 — Eindcontrole en productievoorbereiding

_Regressie, security, browsers, database, PWA, performance, acceptatie, productievrijgave_

- [x] **F15-00** — CI `verify`: audit, typecheck, vitest, `test:auth`, `test:p5:integration`, `test:p5` (PostgreSQL), builds, `check:dist`, Playwright (Chromium)
  - Fase: 15 · App: Platform · Prio: P1 · Status: DONE · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: —
  - Acceptatie: Zie bewijs (reeds geleverd en gemerged)
  - Testvereisten: CI
  - Bewijs: .github/workflows/ci.yml; laatste main-run 48315674484 success (7m12s) · Commit: main@1a9a659 · Goedkeuring: gemerged door KEES

- [ ] **F15-01** — Volledige regressiesuite op release-candidate (unit, E2E, integratie, PostgreSQL)
  - Fase: 15 · App: Platform · Prio: P0 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F14-05
  - Acceptatie: Alles groen in CI; tellingen vastgelegd
  - Testvereisten: CI
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F15-02** — Beveiligingscontrole (threat model, dependency-audit, CSP, sleutelopslag, RLS-checks)
  - Fase: 15 · App: Platform · Prio: P0 · Status: OPEN · Verantw.: CHATGPT · Complexiteit: L
  - Afhankelijk van: F1-15
  - Acceptatie: Rapport zonder open P0/P1
  - Testvereisten: Review + `npm audit`
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F15-03** — Database-checks live (RLS, isolatie, back-up en herstel) met afzonderlijk akkoord
  - Fase: 15 · App: Platform · Prio: P0 · Status: GOEDKEURING NODIG · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: F1-12, F2-12
  - Goedkeuring/poort: externe database
  - Acceptatie: Resultaten vastgelegd
  - Testvereisten: Database getest
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F15-04** — Performance-meting (Lighthouse, grote datasets, sync)
  - Fase: 15 · App: Platform · Prio: P2 · Status: OPEN · Verantw.: COPILOT · Complexiteit: M
  - Afhankelijk van: F2-08
  - Acceptatie: Budgetten vastgelegd en gehaald
  - Testvereisten: Performance
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F15-05** — Browser- en PWA-eindtests (iOS, Android, desktop)
  - Fase: 15 · App: Platform · Prio: P0 · Status: OPEN · Verantw.: KEES · Complexiteit: M
  - Afhankelijk van: F13-01, F13-03, F13-04
  - Acceptatie: Vastgelegd per apparaat
  - Testvereisten: Browser/iOS/handmatig
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —

- [ ] **F15-06** — Eindacceptatie per app en productievrijgave
  - Fase: 15 · App: Platform · Prio: P0 · Status: GEBLOKKEERD · Verantw.: KEES · Complexiteit: S
  - Afhankelijk van: F1-15, F3-13, F4-09, F5-10, F6-07, F7-10, F8-08, F9-09, F10-05, F11-04, F12-05, F15-01, F15-02, F15-03, F15-05
  - Blokkade: productievrijgave alleen door Kees
  - Acceptatie: Kees tekent af
  - Testvereisten: Gebruikersacceptatie
  - Bewijs: PR: — · Commit: — · Testresultaat: — · Bestanden: — · Goedkeuring: — · Opmerkingen: —
