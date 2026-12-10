# ADR 0033 — Zelfstandige apps op één origin (per-app pad, scope en entrypoint)

- **Status:** geaccepteerd (2026-12-10; goedgekeurd door Kees als fase-1-poort, gemerged in #136)
- **Besluit-ID:** B-33
- **Herziet:** [ADR 0020](0020-een-app-met-modules.md) § 1 (één installeerbare app met modules). ADR 0020 § 2–5 (gegevens per module, back-up, privacy, overgang) blijven gelden.
- **Past aan:** [ADR 0023](0023-modulestructuur-groei-kennis-financien-voetbal-reizen.md) § 1 ("geen tweede app"): er komen geen extra services of Workers, wel zelfstandige apps binnen `apps/ecosystem`.
- **Raakt niet:** [ADR 0005](0005-hosting-cloudflare-pages.md) (blijft vervangen), Samen Thuis en Coach.
- **Bron:** [PROJECT_SPIKES_STANDALONE_PWA.md](../PROJECT_SPIKES_STANDALONE_PWA.md) (F3-01, F3-02), keuze A door Kees op 2026-12-10.

## Context

- Gewenst: een gebruiker opent Groei, Financiën, Voeding enz. als zelfstandige app met eigen schil, navigatie en startscherm, niet als tabblad van een generiek dashboard.
- Nu zijn de zeven installeerbare "apps" zeven installatie-identiteiten van één SPA met één service worker en `scope: '/'` voor allemaal.
- Een eigen origin per app (spike F3-02, optie B) geeft echte isolatie, maar laat sleutel- en sessiedeling, het dashboard en de centrale back-up onopgelost en vraagt Cloudflare-productiewijzigingen.

## Besluit

1. **Eén origin, één Worker (`pe-hub`)**, geen Cloudflare-wijzigingen nodig voor deze stap.
2. **Elke app krijgt een eigen pad, eigen HTML-entrypoint, eigen router-basename, eigen applicatieschil (header, navigatie, startscherm) en een eigen manifest met `scope` gelijk aan het pad.** Het manifest is vast per entrypoint; de runtime-wissel van `<link rel="manifest">` vervalt.
3. **Dashboard** (`/`) is zelf een app met eigen scope. Het verwijst met gewone links naar de apps en leest alleen samenvattingen via de bestaande leescontracten (ADR 0020 § 2).
4. **Gegevens blijven per module gescheiden** (eigen IndexedDB-database, schrijven alleen in de eigen database). Padscope geeft géén isolatie; die wordt afgedwongen met architectuurtests (importgrenzen tussen apps, alleen leescontracten) en CSP.
5. **Gedeelde code** blijft in `packages/core`, `packages/storage`, `packages/ui`. Apps importeren niet uit elkaars `src`.
6. **Eén kluis, één sessie, één centrale back-up/herstel** blijven werken zoals nu (ADR 0021, 0030, 0031).
7. **Optie B (eigen origin per app) is een vervolgoptie**, alleen te heropenen als harde gegevensisolatie een eis wordt. Dan is eerst een beoordeeld sleutel-/sessieontwerp nodig en een nieuw ADR.

## Alternatieven

| Optie | Voordelen | Nadelen |
|---|---|---|
| Huidig: één SPA, `scope: '/'` | Eenvoudig | Geen zelfstandige apps |
| **A. Eén origin, per-app scope en entrypoint (gekozen)** | Zelfstandige apps; behoudt kluis, sync, back-up, dashboard-contracten; geen nieuwe infra | Geen gegevensisolatie op origin-niveau; Safari/iOS-scopegedrag nog te verifiëren |
| B. Eigen origin/Cloudflare-project per app | Volledige isolatie | Sleutel-/sessiedeling open; dashboard en back-up herontwerp; productie-infra; hoog risico |

## Gevolgen

- Nieuwe Vite-entrypoints, per-app router-basename, PNG-iconen naast SVG, per-app service-workerstrategie (aparte cachenamen, geen botsing van precache).
- Dashboardlinks naar apps buiten de eigen scope moeten getest worden op Chrome, Edge, Android en iOS (NEEDS VERIFICATION uit de spike § 5).
- Documenten bij te werken na acceptatie: `APP_REGISTRY.md`, `ARCHITECTURE.md`, `DATA_OWNERSHIP.md`, `docs/STATUS.md`, `docs/PROJECT_ARCHITECTURE.md`.
- Bestaande geïnstalleerde apps: `id` en `start_url` blijven gelijk; wijziging van `scope` kan op iOS niet zonder herinstallatie werken (te verifiëren).
- CSP en `_headers` blijven ongewijzigd; geen productieconfiguratie wordt gewijzigd zonder akkoord.

## Aanvulling Fase 4: Dagboek binnen Lichaam & Dagboek

Op verzoek van Kees (optie 1) staat Dagboek op `/lichaam/dagboek` in plaats van `/dagboek`. Zo valt de hele app binnen één scope (`/lichaam/`) met één service worker en manifest. De modules `lichaam` en `dagboek` en hun databases blijven gescheiden; `/dagboek` stuurt door naar het nieuwe adres.
