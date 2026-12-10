# Fase 4 — acceptatiedossier (geaccepteerd door Kees op 10 december 2026)

Stand: 10 december 2026, gemeten op `main` na PR #186. Kees heeft Fase 4 op 10 december 2026 uitdrukkelijk geaccepteerd ([masterplan § 7](PROJECT_ROADMAP.md)); de fase is gesloten en wordt niet heropend. Bewijs per app staat in de [featurematrix](PROJECT_FASE4_FEATUREMATRIX.md).

## Wat is gebouwd

| App | Resultaat |
|---|---|
| Dashboard | Blokken met alleen aantallen en totalen; tegels naar de zelfstandige apps |
| Groei | Hoofdnavigatie volgens ontwerp; overige schermen via snelkoppelingen |
| Kennis | Bibliotheek, Highlights, Inzichten, Programma, Logboek |
| Financiën | Overzicht, Transacties, Budgetten, Spaarpotten, Plan |
| Voeding | Vandaag, Dagboek, Recepten, Plannen, Boodschappen (afgeleid, niets opgeslagen) |
| Sport | Overzicht, Activiteiten, Planning |
| Kracht | Overzicht, Training, Schema's, Oefeningen, Records |
| Duur | Trainingen, Import, Analyse (minuten en km per week, totalen per sport) |
| SIDEQUEST | Overzicht, Quests, Beloningen (nieuw, store `rewards`, schema v3), Voortgang |
| Lichaam & Dagboek | Vandaag, Metingen, Dagboek (`/lichaam/dagboek`), Profiel |
| Back-up | Volledige back-up plus export per app op `/back-up`; import via Herstellen |

## Testresultaten

| Controle | Resultaat |
|---|---|
| `npm run typecheck` | geslaagd |
| `npx vitest run` | 72 bestanden, 626 geslaagd, 4 overgeslagen (Supabase vereist) |
| `npm run build:all`, `check:dist`, `build:vault` | geslaagd |
| `npx playwright test` (Chromium) | 173 geslaagd (172 bij de eerste run; de mislukte A7-test opende de SIDEQUEST-database met de oude schemaversie 2 en is aangepast) |

Alle tests gebruiken synthetische gegevens. CI op `main` controleert Kees na de merge.

## Grenzen gehouden

- Geen wijziging aan Samen Thuis of Coach; geen automatische gegevensuitwisseling.
- Geen productie-, Cloudflare- of Supabase-wijzigingen.
- Geen echte Notion-gegevens.
- K-B en K-D ongewijzigd.

## Open punten (geen blokkade voor acceptatie tenzij Kees anders besluit)

1. Wireframes per scherm ontbreken.
2. Beoordeling op een echt apparaat (iOS/Safari-checklist in [PROJECT_VERIFICATIE_FASE3.md](PROJECT_VERIFICATIE_FASE3.md)) is nog niet gedaan.
3. Metingen (Lichaam) toont alleen de geschiedenis; geen trend of zoeken.
4. Export staat centraal op `/back-up`, niet binnen elke app.
5. Het Voeding-dagboek heeft nog de kop "Toevoegen".
6. Echte Notion-import wacht op P-6 en goedkeuring.
7. Hartslagzones staan per training, niet in Duur Analyse.

## Acceptatie

Geaccepteerd door Kees op 10 december 2026, met de open punten hierboven als bekende restpunten. Volgende stap: Fase 5 (integrale kwaliteitscontrole).
