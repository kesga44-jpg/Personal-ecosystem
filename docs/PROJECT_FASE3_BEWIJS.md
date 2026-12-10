# Fase 3 — bewijsdossier (concept, ter acceptatie door Kees)

Stand: 10 december 2026, gemeten op de top van de PR-stack (#143–#148). Dit is een uitgangsmeting, geen acceptatie: de fase is pas gesloten na uitdrukkelijke goedkeuring van Kees ([masterplan § 7](PROJECT_ROADMAP.md)).

## Testresultaten

| Controle | Resultaat |
|---|---|
| `npm run typecheck` | geslaagd |
| `npx vitest run` | 71 bestanden, 618 geslaagd, 4 overgeslagen (Supabase vereist) |
| `npm run build:all` + `npm run check:dist` | geslaagd; geen Sharp/libvips |
| `npx playwright test` (Chromium) | 156 geslaagd |
| CI `verify` op `main` | door Kees te controleren na elke merge |

## Definition of Done

| Criterium | Status | Bewijs |
|---|---|---|
| Iedere app is zelfstandig bereikbaar | ✅ | tien paden met eigen `index.html` (#142); E2E `installable-apps.spec.ts` |
| Eigen startscherm en navigatie | ✅ | per app eigen module en navigatie; E2E `ecosystem.spec.ts` |
| Een app openen is geen tabblad van een generieke app | ✅ | app toont alleen de link terug naar het dashboard (#140); E2E |
| Dashboardlinks openen de juiste app | ✅ | E2E dashboard → Sport en SIDEQUEST; links met `/` aan het eind (#143) |
| Gedeelde componenten zonder ongewenste koppelingen | ✅ | `packages/ui` kent geen appdata (#146); architectuurtest (#139) |
| Lokale opslag via vastgelegde interfaces | ✅ | `LocalDatabase` + contracttest tegen IndexedDB en testadapter (#145) |
| Gegevens blijven lokaal na herladen | ✅ | bestaande E2E-suite voor alle modules |
| Apps werken zonder account en zonder Supabase | ✅ | productiebuild bevat geen kluis- of accountcode; offline start van een app (#143) |
| Testadapters beschikbaar | ✅ | `@ecosystem/storage/testing`; productiecode mag die niet importeren (architectuurtest) |
| Foutafhandeling en logging gestructureerd | ✅ | `createLogger`, `captureGlobalErrors`, `ErrorBoundary` (#144) |
| Responsive basis | 🔧 | bestaande viewport-E2E en mobiele navigatie; volledige apparaattest hoort bij fase 5 |
| Typecheck, builds, unit- en E2E-tests slagen | ✅ | zie tabel hierboven |
| Geen tijdelijke productieomwegen | ✅ | geen productie-, Cloudflare- of Supabase-wijzigingen |
| Gedrag op iOS/Safari en Edge geverifieerd | ⏳ | handmatig door Kees: [verificatiechecklist](PROJECT_VERIFICATIE_FASE3.md) |

## Bekende beperkingen en besluiten die open staan

1. `/dagboek` valt onder Lichaam & Dagboek maar buiten de scope `/lichaam/`; de eigen service worker beheert die pagina niet. Besluit nodig: pad verplaatsen of een eigen scope.
2. Bare app-paden zonder `/` (bijvoorbeeld `/groei`) worden door de eigen service worker pas beheerd na een navigatie naar `/groei/`. Of Cloudflare een bare pad doorstuurt naar `/groei/` is niet geverifieerd (productieconfiguratie niet gewijzigd of getest); in de kluisbuild wisselt de shell in de pagina zonder herladen.
3. Eén origin betekent één kluis, één sessie en één centrale back-up; padscope isoleert IndexedDB niet (ADR 0033).
4. Elke app-service-worker precachet de volledige bundel in een eigen cache; een bezochte app kost dus extra opslag. Verfijnen kan in fase 5 (prestaties).

## Acceptatie

- [ ] Kees heeft de iOS/Safari-verificatie uitgevoerd of bewust uitgesteld.
- [ ] Kees accepteert Fase 3 als gesloten.
