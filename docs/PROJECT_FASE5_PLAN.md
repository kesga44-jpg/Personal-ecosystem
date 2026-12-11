# Fase 5 — integrale kwaliteitscontrole: plan (concept, ter goedkeuring door Kees)

Resultaat volgens het masterplan: aantoonbaar stabiele en herstelbare applicaties. Dit plan wijzigt geen functionaliteit; de fase levert metingen, bevindingen en kleine reparaties. Nieuwe wensen horen niet in deze fase. Fase 4 is gesloten ([acceptatiedossier](PROJECT_FASE4_ACCEPTATIE.md)).

## Werkpakketten (elk een eigen PR of stack)

| # | Pakket | Controle | Bewijs |
|---|---|---|---|
| 5.1 | Navigatie en adressen | Per app: start, hoofdnavigatie, diepe links, oude adressen en terug naar het dashboard | e2e-test per app |
| 5.2 | Responsive | Mobiel, tablet en desktop voor alle tien apps: geen horizontaal scrollen, bereikbare navigatie en knoppen | e2e met drie viewports + screenshotlijst |
| 5.3 | Toegankelijkheid | Automatische controle (axe) per startscherm; toetsenbord en focus op formulieren | rapport + gerepareerde bevindingen |
| 5.4 | Herstelbaarheid | Per app: export, wissen, herstellen en vergelijken; oude schemaversies (SIDEQUEST v1–v3 e.d.); mislukte herstelactie laat data intact | e2e + unit |
| 5.5 | Offline en installeren | Elke app offline starten na eerste bezoek; manifest, scope en service worker per app; cachegrootte | e2e + meting |
| 5.6 | Prestaties | Bundelgrootte per app, laadtijd, opslag per service worker (open punt Fase 3) | meetrapport met drempels |
| 5.7 | Kluis en vergrendelen | Versleutelde opslag over alle apps heen; geen gegevens zichtbaar na vergrendelen | bestaande vault-tests uitbreiden |
| 5.8 | Gegevensgrenzen | Geen Samen Thuis- of Coach-gegevens; K-B en K-D; dashboard toont alleen totalen | scheidingstests |
| 5.9 | Opruimen Fase 4-restpunten | Kop "Toevoegen" in Voeding; kleine UX-bevindingen uit 5.1–5.3 | PR per onderwerp |
| 5.10 | Acceptatiedossier | Meting op `main`, bevindingenlijst, open punten | voor acceptatie door Kees |

## Door Kees uit te voeren

- Beoordeling op een echt apparaat (iOS/Safari-checklist in [PROJECT_VERIFICATIE_FASE3.md](PROJECT_VERIFICATIE_FASE3.md)).
- Na iedere merge de GitHub Actions op `main` controleren.
- Besluit over de open punten uit Fase 4 (wireframes, Metingen-trend, export per app binnen de app).

## Grenzen

Geen productie-, Cloudflare- of Supabase-wijzigingen. Geen echte Notion-gegevens; alleen synthetische testdata. Geen wijziging aan Samen Thuis of Coach.

## Volgorde

5.1 → 5.2 → 5.3 (metingen en reparaties), daarna 5.4 → 5.5 → 5.7 → 5.8, dan 5.6 en 5.9, tot slot 5.10.

## Voortgang

| Pakket | Stand |
|---|---|
| 5.1–5.3 | Gemeten met `tests/e2e/quality.spec.ts`: 20 schermen (alle tien apps en hun hoofdbestemmingen) op mobiel, tablet en desktop zonder horizontaal scrollen en zonder paginafouten (60 controles), plus axe (WCAG 2 A/AA) zonder ernstige of kritieke overtredingen (20 controles). Axe vond kleurcontrast in de actieve navigatie, labels en gedempte tekst; die zijn in de gedeelde stijl (`packages/ui`) hersteld. Toetsenbord- en focuscontrole van formulieren en lichtere axe-niveaus (moderate, minor) volgen nog. |
| 5.4 | Herstelbaarheid was al breed gedekt door unit-tests (restore, terugdraaien, journaal, versleuteld, oude schemaversies). Toegevoegd: e2e-test over meerdere apps (Duur en SIDEQUEST): back-up, daarna wijzigen, herstellen zet de gegevens terug. |
| 5.5 | Offline: nu per app getest (negen service workers + Kracht + dashboard): eigen scope, manifest en start zonder netwerk. |
| 5.6 | Meting (nog geen drempels): `apps/ecosystem/dist` is 3,7 MB; elke service worker precachet 100 bestanden (de volledige bundel, open punt Fase 3); grootste bestanden: `index` 299 kB, `fit-parser` 296 kB, `leaflet` 150 kB. Voorstel voor Kees: drempels bepalen voordat er wordt geoptimaliseerd. |
| 5.6 drempels | Vastgesteld (door Copilot, op verzoek van Kees "bepaal zelf"): build ≤ 5 MB, grootste script ≤ 400 kB, ≤ 130 precache-bestanden per service worker. Afgedwongen door `npm run check:dist` (`packages/build-check/size-budget.ts`). Huidige meting: 3,7 MB, 299 kB, 100. |
| 5.7 en 5.8 | Al gedekt door bestaande tests (`vault-*.spec.ts`, `separation.test.ts`, `architecture.test.ts`); geen aanvullende bevindingen. |
| 5.9 | Voeding-kop "Toevoegen" is "Eten toevoegen". |
