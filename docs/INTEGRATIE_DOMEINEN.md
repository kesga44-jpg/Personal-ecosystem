# Integratie tussen de PE-domeinen

Stand: 27 november 2026. Dit overzicht laat zien wie eigenaar is van welke gegevens en welke koppelingen er tussen Groei, Kennis, Financiën, Voeding en het dashboard bestaan. Leidend: ADR 0024 (koppelingen), ADR 0026 (Voeding, K-D) en ADR 0027 (Financiën, K-B).

## Eigenaarschap

| Gegevens | Eigenaar (database) | Wie leest |
|---|---|---|
| Doelen, vaardigheden, acties, gewoontes, checks, evaluaties | Groei (`personal-ecosystem-groei`) | Kennis, Financiën, Voeding, SIDEQUEST, dashboard, herinneringen |
| Bronnen, highlights, inzichten, studieprogramma's, logboek | Kennis (zelfde database als Groei, eigen stores) | Groei (doelpagina), dashboard |
| Transacties, budgetten, spaarpotten, Money Manual, Investment Plan | Financiën (`personal-ecosystem-financien`) | Groei (doelpagina), dashboard |
| Recepten, ingrediënten, voedingsplannen, geplande maaltijden, eetdagboek | Voeding (`personal-ecosystem-voeding`) | Groei (doelpagina), dashboard |

## Koppelingen

- **Kennis → Groei:** ID-velden in dezelfde database (`goalIds` en `skillIds` bij bronnen en inzichten, `insightId` bij acties). Er zijn geen koppelrecords (ADR 0024 § 6).
- **Financiën en Voeding → Groei:** koppelrecords (`EcosystemModuleLink`) in de database van de module waar de koppeling vandaan komt. In de app maak je een koppeling "steunt doel" (`supports-goal`); koppelingen van de soort "meet voortgang" (`tracks`) worden ook getoond.
- **Groei toont wat eraan bijdraagt:** de doelpagina toont de bronnen en inzichten uit Kennis en, nieuw, de spaarpotten en voedingsplannen uit Financiën en Voeding. Bij een spaarpot staat de voortgang uit de werkelijke transacties. Groei leest deze gegevens alleen en past ze niet aan (`modules/groei/goalConnections.ts`).
- **Verwijderd record:** een koppeling naar een doel, spaarpot of plan dat niet meer bestaat, wordt als "Niet meer beschikbaar" getoond. De koppeling blijft staan tot de gebruiker hem verwijdert. Bij het verwijderen van een voedingsplan worden ook de koppelingen ervan verwijderd.

## Berekeningen

Het dashboard rekent niet zelf. Het gebruikt dezelfde functies als de modules (`groeiSummary`, `kennisSummary`, `financienSummary`, `plannedTodaySummary`) en toont alleen aantallen, totalen en voortgang, nooit titels of beschrijvingen.

## Vaste afspraken

- Investment Plan is strategische beleggingsplanning: er zijn geen portefeuille, posities of actuele waardes (K-B).
- Money Manual is de persoonlijke financiële administratie.
- Recepten en de persoonlijke maaltijdplanning horen in PE. Het gezamenlijke weekmenu en de boodschappen blijven in Samen Thuis (K-D). De boodschappenlijst in PE wordt alleen afgeleid en niet opgeslagen.
- Reizen valt buiten PE. Voetbal is een categorie binnen Kennis, geen aparte module.

## Open punten

- De 10/10-regel in Groei gebruikt een zelf ingevuld inkomen en staat bewust los van Financiën (zo staat het ook in de app). Financiën heeft al een functie voor het werkelijke maandinkomen (`monthlyIncome`). Het inkomen overnemen of alleen voorstellen vraagt een besluit van de eigenaar.
