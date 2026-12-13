# GENESIS — GEN-01 actieplan
Datum: 2026-12-13. Voorstel ter beoordeling; geen nieuw ADR en geen vervanging van het masterplan.
## Bronnen en baseline
Documentatie-inventaris: [STATUS](STATUS.md), [featurematrix fase 4](PROJECT_FASE4_FEATUREMATRIX.md), [ontwerp](PROJECT_DESIGN.md), [ADR 0033](adr/0033-zelfstandige-apps-op-een-origin.md), [besluiten](../DECISIONS.md), [register](../APP_REGISTRY.md), [eigenaarschap](../DATA_OWNERSHIP.md), [roadmap](../DEVELOPMENT_ROADMAP.md), [CLAUDE](../CLAUDE.md). Status hieronder is gedocumenteerd, niet onafhankelijk opnieuw getest. GEN-02 moet routes, implementatie, CI en tests tegen de actuele commit verifiëren. AGENTS.md kon niet worden opgehaald (404).
## Doel en grenzen
Dagelijks bruikbaar, snel, rustig, toegankelijk, samenhangend en betrouwbaar. Behoud tien zelfstandige PWA's op één origin en Worker pe-hub, eigen scopes, bestaande routes, gedeelde packages en één kluis/back-up. Geen nieuwe apps, betaalde diensten, scrapers, externe AI of productieaanpassingen. Geen gegevens van Samen Thuis, Coach of derden. Persoonlijk beleggingsplan uitsluitend planning; geen portefeuille. Nieuwe domeinrelaties alleen na eigen akkoord; Lichaam en Dagboek nooit koppelen. Dashboard alleen bestaande samenvattingscontracten, geen ruwe gevoelige gegevens. Geen echte import vóór P-6 en akkoord.
## Featurebaseline en voorgestelde verdieping
| App | Gedocumenteerd aanwezig (behouden) | Te onderzoeken / voorstel |
|---|---|---|
| Dashboard | Configureerbare widgets, negen tegels, back-upstatus | Betere prioritering van bestaande samenvattingen, weekoverzicht, lege toestanden |
| Groei | Vandaag, doelen/subdoelen, acties, gewoontes/checks, vaardigheden, evaluaties, Groeisysteem, 10/10 | Vision board, doelhiërarchie en evaluatie-UX zonder dubbele doelen |
| Kennis | Bibliotheek, highlights, inzichten, programma, logboek, makers, analyse, Voetbal | Zoek- en leeservaring, kennis naar bestaande acties, leerprogressie |
| Financiën | Transacties, budgetten, spaarpotten, rapportage, Money Manual, plan | Cashflow en geplande versus werkelijke bedragen, integer centen |
| Voeding | Dagboek, barcode, recepten, ingrediënten, plannen, automatische planner, afgeleide boodschappenlijst | Registratiefrictie, trends met ontbrekende waarden expliciet; h1 Dagboek controleren |
| Sport | Activiteiten, planning, trainingen, persoonlijke regelcoach | Weekvolume, planning en belasting met transparante definities |
| Kracht | Training, schema's, oefeningen, records, geschiedenis | Snelle setregistratie, volume en progressie; concepttraining behouden |
| Duur | FIT/TCX/GPX, kaart, geschiedenis, analyse 12 weken | Analyse en importfeedback verbeteren, geen platform-API |
| SIDEQUEST | Quests, voortgang, beloningen, Groei-verwijzingen | Betere quest-UX, templates onderzoeken; geen dubbele gewoontes of punten |
| Lichaam & Dagboek | Metingen, profiel, dagboek, stemming, zoeken | Metingentrends, reflectie-UX binnen eigen domein; aparte databases behouden |
| Back-up (gedeeld) | Centrale export/herstel, per-module export | Herstelbewijs, duidelijke feedback; geen formaatwijziging zonder migratietests |
## Bevindingen en afhankelijkheden
- STATUS meldt fase 4 geaccepteerd op 10 december maar fasetabel zegt 4–7 niet gestart. PROJECT_DESIGN noemt zichzelf voorstel terwijl STATUS fase 2 geaccepteerd noemt. APP_REGISTRY bevat oudere lokale/module-statussen. Verifieer acceptatiedossiers en actuele code in GEN-02; geen besluiten stilzwijgend herschrijven.
- Fase 3: iOS/Safari en eigenaaracceptatie open. Fase 4: schermwireframes en beoordeling op echt apparaat volgens featurematrix. Preview-builds falen volgens STATUS; oorzaak onbekend.
- P-2: handmatig herstel met eigenaarsleutel en Storage open. P-4: project/tokenisolatie opnieuw beoordelen na B-35. P-5: schema bestaat, live isolatie niet bewezen; migratie niet herhalen. P-6: testkluis, productieaansluiting/sync open. Geen poort sluiten op basis van dit plan.
- Notion: mappers/droogloop voorbereid; vier bronacties en eigenaarproef open. Geen echte import.
## Werkvoorraad
Elke PR één onderwerp, eerst bestaande implementatie inspecteren, bewijs leveren, eigenaar merget; afhankelijk werk pas na acceptatie. Onafhankelijke beveiligingswerkzaamheden uitsluitend volgens bestaande poorten en aparte toestemming.
| PR | Resultaat / acceptatie |
|---|---|
| GEN-01 | Dit plan en documentatiebaseline ter beoordeling |
| GEN-02 | Commitgebonden route/feature/testmatrix, actuele CI-baseline, discrepanties en fase-3 bewijs; geen runtimewijziging |
| GEN-03 | Preview-build oorzaak reproduceren; voorstel zonder productieconfigwijziging |
| GEN-04 | Bestaande tokens/componenten inventariseren; contrast, focus, toestanden, reduced motion; nieuwe kleuren/dark mode eerst goedkeuren |
| GEN-05 | Responsive navigatie en PWA-controle; alle routes bereikbaar; fysieke iOS-test door eigenaar |
| GEN-06 | Dashboard: bestaande widgets en contracten behouden; configuratie en weekoverzicht testen |
| GEN-07 | Groei: vision board ontwerp en doel-UX; opslagwijziging apart beoordelen |
| GEN-08 | Kennis: bibliotheek, zoek- en leerworkflow; bestaande relaties behouden |
| GEN-09 | Financiën: rapportage en cashflow; geen beleggingsadministratie |
| GEN-10 | Voeding: dagboek/planner UX; afgeleide lijst blijft onopgeslagen |
| GEN-11 | Sport: planning, regelcoach en volume; geen automatische medische adviezen |
| GEN-12 | Kracht: setregistratie, records en voortgang |
| GEN-13 | Duur: importpreview, analyse, ontbrekende waarden |
| GEN-14 | SIDEQUEST: quests/beloningen; reproduceerbare punten en geen dubbele boekingen |
| GEN-15 | Lichaam & Dagboek: afzonderlijke trends en reflecties; geen cross-domain koppeling |
| GEN-16 | Alleen goedgekeurde leescontracten en relaties; negatieve isolatietests |
| GEN-17 | Lokale regelgebaseerde inzichten met bron, periode, ontbrekende data en geen causaliteitsclaims; geen nieuwe datastroom zonder akkoord |
| GEN-18 | Integrale releasecontrole; geen deployment zonder akkoord en relevante poorten |
## Kwaliteitscriteria per PR
- Geen bestaande route, functie, opslagrecord of herstelmogelijkheid verliezen; vergelijk featurematrix en regressietests.
- Volg bestaand ontwerp; progressive disclosure verbergt complexiteit, niet bereikbaarheid. Functionele feedback, consistente radii, 44px raakvlak, WCAG 2.2 AA, toetsenbord en reduced motion. 375/768/1280 px en echte iOS/Safari waar nodig.
- Meet baseline vóór prestatieclaims; geen fictieve gebruikersdata in runtime. Lege gegevens niet als nul of succes presenteren.
- Typecheck, Vitest, build:all, check:dist, npm audit --audit-level=high, git diff --check, volledige Playwright, npm test en test:db volgens repo-instructies; rapporteer daadwerkelijke resultaten en CI verify. Test offline, update, import/herstel en isolatie waar relevant.
- Documentatie en changelog bijwerken; risico, rollback en niet-geteste punten in PR. Geen merge door assistent.
## GEN-01 bewijs en risico
Alleen nieuw document; geen runtime-, schema-, workflow- of configuratiewijziging. Documentatie vergeleken, geen volledige broncodeaudit of tests uitgevoerd. Historische stand na #99: 524 unit en 144 E2E geslaagd volgens STATUS, niet opnieuw gemeten. CI kan automatisch starten bij PR; previewproblemen bekend. Rollback: deze documentatiecommit terugdraaien of PR sluiten. Volgende stap na eigenaaracceptatie: GEN-02.
