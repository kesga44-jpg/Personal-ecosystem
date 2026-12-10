# Status Personal Ecosystem

Stand: account- en poortstatus bijgewerkt op 8 december 2026; overige module- en testdetails dateren van 30 november 2026. Details staan in de ADR's ([`docs/adr/`](adr/)), het [implementatieplan](IMPLEMENTATIEPLAN_NOTION_EN_MODULES.md), de [domeinintegratie](INTEGRATIE_DOMEINEN.md) en [P-6](accounts/P-6_IMPLEMENTATIE.md). [`implementation-audit.md`](implementation-audit.md) beschrijft de MVP van 7 november en is historisch.

## Wat werkt (lokaal, zonder account)

Eén origin met tien zelfstandige apps, elk met eigen manifest, scope, startpagina (`/groei/`, `/quest/`, …), service worker en cache ([ADR 0033](adr/0033-zelfstandige-apps-op-een-origin.md), herziet ADR 0020 § 1): Personal Ecosystem (dashboard), Groei, Kennis & Ontwikkeling, Financiën, Voeding, Sport, Kracht, Duur, SIDEQUEST en Lichaam & Dagboek. Alle gegevens staan in IndexedDB op het apparaat.

| Module | Inhoud |
|---|---|
| Dashboard | Blokken per module met alleen aantallen, totalen en voortgang; per blok aan of uit; app-tegels naar de negen zelfstandige apps (Fase 4, geaccepteerd op 10 december 2026; [featurematrix](PROJECT_FASE4_FEATUREMATRIX.md), [acceptatiedossier](PROJECT_FASE4_ACCEPTATIE.md)) |
| Groei | Doelen en subdoelen, acties, gewoontes en checks, vaardigheden, evaluaties, Groeisysteem en 10/10-regel (inkomen uit Financiën); doelpagina toont wat uit Kennis, Financiën en Voeding bijdraagt |
| Kennis | Bronnen (boeken, artikelen, cursussen, podcasts, video's, documenten), highlights met notities, inzichten, acties in Groei, vijfstappenprogramma, logboek, makers, analyse; categorie Voetbal |
| Financiën | Transacties, categorieën, budgetten, spaarpotten, rapportage, Money Manual, beleggingsplan (planning, geen portefeuille; K-B) |
| Voeding | Eetdagboek met productzoeker en barcode, recepten en ingrediënten, voedingsplannen, afgeleide boodschappenlijst, automatische planner; voorbereiding Notion-receptmigratie (geen import) |
| Sport, Kracht, Duur | Activiteiten, krachttraining met lopende training, duurtrainingen met FIT-, TCX- en GPX-import en kaart |
| SIDEQUEST | Quests en beloningen; doelen en gewoontes komen uit Groei (K-A) |
| Lichaam, Dagboek | Metingen en profiel; dagboek met stemming en zoeken |
| Back-up | Centrale export van alle modules met controlegetal; herstel met terugval als een module faalt |

## Voortgang masterplan (herbouw)

| Fase | Status |
|---|---|
| 0 Projectaudit | ✅ geaccepteerd |
| 1 Architectuur | ✅ geaccepteerd (ADR 0033, [architectuur](PROJECT_ARCHITECTURE.md)) |
| 2 Ontwerp | ✅ geaccepteerd ([ontwerp](PROJECT_DESIGN.md), [wireframes](design/index.html)) |
| 3 Technische basis | 🔧 in uitvoering: tien apps met eigen manifest, scope, HTML, iconen en service worker; architectuurtest; foutafhandeling en logboek; opslagcontract met testadapter; gedeelde UI-componenten. Open: verificatie op iOS en Safari ([checklist](PROJECT_VERIFICATIE_FASE3.md), [bewijsdossier](PROJECT_FASE3_BEWIJS.md)) en acceptatie door de eigenaar |
| 4–7 | Niet gestart |

Dagboek staat op `/lichaam/dagboek`, binnen de scope van Lichaam & Dagboek (besluit Kees, Fase 4); `/dagboek` stuurt door.

## Accounts en versleuteling (poorten ADR 0021)

| Poort | Status |
|---|---|
| P-1 prototype | ✅ goedgekeurd (2026-11-21) |
| P-2 back-up PE-database | ✅ databaseback-up met automatische hersteltest; handmatig herstel met eigenaarsleutel en Storage blijven open ([stappenplan](backups/P-2_STAPPENPLAN.md)) |
| P-3 Samen Thuis-migratie | ✅ uitgevoerd (2026-11-21) |
| P-4 Samen Thuis ISO-17 | ⏳ oude gedeelde-projectaanname opnieuw beoordelen; project- en tokenisolatie vóór livegang aantonen ([ADR 0032](adr/0032-eigen-pe-account-en-project.md)) |
| P-5 schema `pe` | 🔧 schema bestaat in PE; metadata en lokale tests gecontroleerd, live isolatie nog niet aangetoond ([uitvoering](accounts/P-5_UITVOERING.md)); migratie niet herhalen |
| P-6 account, kluis, sync | 🔧 lokale bouwstenen en testadapter; eigen PE-account gekozen, productieaansluiting en livegang nog open |

Lokaal deel van P-6, alleen in de testbuild `npm run build:vault -w @ecosystem/ecosystem` (de productiebuild bevat geen kluiscode):

- kluis aanmaken met verplichte en gecontroleerde herstelcode; openen met wachtwoord of herstelcode; kluiswachtwoord wijzigen;
- alle modules versleuteld in IndexedDB; bestaande gegevens per record overzetten na verplichte back-up;
- vergrendelen met de knop of na inactiviteit (15 minuten, instelbaar 5–60); niet-opgeslagen invoer in de belangrijkste formulieren blijft bewaard (versleuteld);
- afmeldbarrière tegen races tussen tabbladen; afmelden zelf staat uit tot sync de wijzigingen kan bevestigen;
- prestatietest met 3.650 dagboeknotities en 10.000 transacties.

## Notion-migratie

| Stap | Status |
|---|---|
| A1–A3 export, inventaris, akkoord | ✅ voorwaardelijk goedgekeurd; vier bronacties open (alleen in de privé-inventaris) |
| A8 importpagina | ✅ herkenning, mapping, droogloop en overzicht (#102); schrijven pas na P-6 |
| A9 mappers Groei en Kennis, proefimport | ✅ mappers met importprofiel (#103); droogloop op de echte export door de eigenaar volgt |
| A11 receptmappers | Voorbereid (#94, #95): formaat, mapping, matching, rapport, preview, terugdraaiplan; geen import |
| A10 echte import | Na P-6 en akkoord; door de eigenaar in de app |
| A15 overige bronnen | 🔧 mappers naar Sport, Kracht en afvinkingen in Groei klaar (droogloop) |

## Bekende beperkingen

- **Herstel en andere tabbladen.** Na een centraal herstel kan een ander tabblad heel even nog de oude herstelmarkering in `localStorage` zien (Chromium werkt die kopie per tabblad asynchroon bij). Gevolg hooguit één onterechte foutmelding bij opslaan vlak na het herstel; opnieuw proberen werkt. Gegevens lopen geen risico: tijdens het herstel houdt een vergrendeling alle schrijfacties tegen.
- **Formulieren die niet meedoen** met bewaren bij vergrendelen: geen bekende; alle formulieren van de PE-modules bewaren niet-opgeslagen invoer als concept (zie [P-6](accounts/P-6_IMPLEMENTATIE.md)).
- **Preview-builds van Cloudflare** falen op PR-branches en slagen op main. Niet onderzocht; geen configuratie gewijzigd.
- **`test:p5`** (PostgreSQL-simulatie) draait nu ook in CI. De afzonderlijke Supabase-integratietest `test:p5:integration` draait wel in CI en bewijst geen productie-isolatie.

## Tests

Elke PR: `npm run typecheck`, `npx vitest run`, `npm run build:all`, `npm run check:dist`, `npm audit --audit-level=high`, `git diff --check` en de volledige Playwright-suite; daarna `verify` in CI. Stand na #99: 524 unit-tests en 144 E2E-tests, alle geslaagd. De prestatietest en de kluis-E2E draaien op de kluisbuild.

## Wat de eigenaar nog moet doen

1. Handmatige hersteltest met de eigenaarsleutel op het eigen apparaat afronden.
2. De toepasbaarheid van P-4 en de werkelijke project- en tokenisolatie beoordelen; productieproeven vragen een afzonderlijk veiligheidsplan en toestemming.
3. P-5-productievoorwaarden en live isolatie verder controleren; de bestaande migratie niet herhalen.
4. Aanbevolen: branch protection op `main` met verplichte `verify`.
5. Notion: de vier open bronacties afronden; mapping goedkeuren na de proefimport.
