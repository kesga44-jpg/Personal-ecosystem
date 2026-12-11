# Fase 5 — acceptatiedossier (concept, ter acceptatie door Kees)

Stand: 11 december 2026, `main` na PR #192. Geen acceptatie: de fase is pas gesloten na uitdrukkelijke goedkeuring van Kees. Plan en voortgang: [PROJECT_FASE5_PLAN.md](PROJECT_FASE5_PLAN.md).

## Resultaat per pakket

| Pakket | Resultaat |
|---|---|
| 5.1–5.3 | 20 schermen van alle apps op mobiel, tablet en desktop zonder horizontaal scrollen of paginafouten; axe (WCAG 2 A/AA) zonder ernstige/kritieke overtredingen; kleurcontrast hersteld in `packages/ui` |
| 5.4 | Herstel over meerdere apps getest (e2e); unit-tests dekken terugdraaien, journaal, versleuteling en oude schemaversies |
| 5.5 | Elke zelfstandige app start offline met eigen service worker, scope en manifest |
| 5.6 | Drempels in `check:dist`: build ≤ 5 MB, script ≤ 400 kB, ≤ 130 precache-bestanden (nu 3,7 MB / 299 kB / 100) |
| 5.7, 5.8 | Gedekt door bestaande kluis-, scheidings- en architectuurtests; geen bevindingen |
| 5.9 | Voeding-kop "Eten toevoegen" |

## Metingen

| Controle | Resultaat |
|---|---|
| `npm run typecheck` | geslaagd |
| `npx vitest run` | 72 bestanden, 626 geslaagd, 4 overgeslagen |
| `build:all` + `check:dist` | geslaagd |
| `npx playwright test` | 263 geslaagd (laatste volledige run op dezelfde code, vóór de merge) |

Geen productie-, Cloudflare- of Supabase-wijzigingen; alleen synthetische data; Samen Thuis en Coach ongemoeid.

## Open punten

1. Beoordeling op een echt apparaat (iOS/Safari, [PROJECT_VERIFICATIE_FASE3.md](PROJECT_VERIFICATIE_FASE3.md)) — door Kees.
2. Toetsenbord- en focuscontrole van formulieren en axe-niveaus moderate/minor niet gemeten.
3. Precache bevat de volledige bundel per app (binnen de drempel, niet geoptimaliseerd).
4. Fase 4-restpunten: wireframes, Metingen-trend, export binnen elke app.

Na acceptatie volgt Fase 6 (accounts, beveiliging en productie-voorbereiding); daarvoor is expliciete toestemming nodig voor alles buiten lokaal.
