# PROJECT_SPIKES_STANDALONE_PWA — taken F3-01 en F3-02

Onderzoeksnotitie (spike) naar zelfstandige apps binnen de bestaande architectuur. **Alleen documentatie**: geen prototype gebouwd, geen browsertest uitgevoerd, geen code of ADR gewijzigd. Uitspraken over browsergedrag zijn afgeleid uit de repository en uit de webstandaarden voor manifesten en service workers; alles wat een echte browser-/apparaatproef vraagt, staat als **NEEDS VERIFICATION** (zie § 5). Dit is input voor F3-03 (ChatGPT-beoordeling) en F3-04 (besluit Kees via een **nieuwe** ADR; ADR 0005 en 0020 worden niet gewijzigd).

Verwijzingen: gap [G-A1/G-R1](PROJECT_ARCHITECTURE_GAPS.md), [PROJECT_DATAMODEL_INVENTORY.md](PROJECT_DATAMODEL_INVENTORY.md), [PROJECT_CHECKLIST.md](PROJECT_CHECKLIST.md) (F3-*).

## 1. Uitgangssituatie (uit de repository, `main@1a9a659`)

| Onderwerp | Stand | Bron |
|---|---|---|
| Hosting | Eén Worker `pe-hub`, statische assets, SPA-fallback; Worker draait alleen voor `/api/*` | `apps/ecosystem/wrangler.jsonc` |
| Origin | Eén origin voor alle modules (`base: '/'`) | `vite.config.ts`, ADR 0020 |
| Installeerbare apps | 7 manifesten (optie A, 2026-11-26), elk eigen `id` (`<startPath>/`), naam, kleur, `start_url`; **`scope: '/'` voor allemaal** | `installableApps.ts` (`webManifest`) |
| Manifestkeuze | `main.tsx` wisselt de `<link rel="manifest">` runtime naar het manifest van de actieve module | `main.tsx:36–39` |
| Service worker | één, `registerType: 'prompt'`, `navigateFallback: '/index.html'`, precache `js,css,html,svg,woff2,webmanifest` | `vite.config.ts` |
| Iconen | alleen SVG (`purpose: 'any maskable'`) | `installableApps.ts` |
| Opslag | IndexedDB per module (`personal-ecosystem-<module>`), localStorage voor kleine waarden | DATAMODEL_INVENTORY § 1–2 |
| CSP | `connect-src` alleen `'self'` + Open-Meteo; geen Supabase-host | `public/_headers` |
| Eerder besluit | ADR 0005: eigen origin per app; **vervangen** door ADR 0020 (één origin). ADR 0017: inloggen per app per origin, geen gedeelde cookie/token-via-URL | ADR 0005, 0017, 0020 |

Conclusie: de huidige "apps" zijn zeven *installatie-identiteiten* van één product, geen zelfstandige apps. Wie op een geïnstalleerd Groei-icoon klikt, opent dezelfde SPA, dezelfde service worker en dezelfde opslag.

## 2. Spike F3-01 — per-app `scope` op één origin

Voorstel: apps onder eigen pad (`/groei/`, `/financien/`, …) met per app een manifest `scope: '/groei/'`, eigen `id`, eigen entrypoint; Home op `/`.

| Onderwerp | Bevinding | Zekerheid |
|---|---|---|
| Manifest-scope | Een geïnstalleerde app hoort bij zijn `scope`; navigatie buiten de scope wordt door de browser anders behandeld (bijv. in-app-browserbalk of externe browser). Dit realiseert "klik = andere app" visueel, maar maakt links naar Home en andere apps lastig (zie G-P6, F3-09) | standaard; gedrag per OS NEEDS VERIFICATION |
| Service worker | Een SW-scope is standaard het pad van het scriptbestand. Eén SW op `/sw.js` bedient `/`; per-app-SW's op `/groei/sw.js` zijn mogelijk, maar overlappende scopes betekenen dat de SW met de langste scope wint. Twee SW's op één origin delen dezelfde cache-opslag en kunnen elkaars caches wissen als namen botsen | standaard; vite-plugin-pwa meerdere SW's per build: NEEDS VERIFICATION |
| Opslag | IndexedDB, localStorage en Cache Storage zijn **per origin**, niet per pad. Pad-scope geeft dus **geen** gegevensisolatie. Isolatie blijft conventie (eigen DB per module, leescontracten ADR 0020 § 2) en moet door tests worden afgedwongen (F3-10) | standaard |
| Auth/vault | Eén origin ⇒ één Supabase-sessie, één kluis; voldoet aan "gemeenschappelijke authenticatie" (ADR 0030) zonder SSO. Eén kluisgeheugen in één tab/venster; een tweede geïnstalleerde app = tweede venster = tweede ontgrendeling? (geheugen is per browsercontext) | NEEDS VERIFICATION |
| Offline | Eén precache-set voor alle apps vergroot installatie en update-impact; per-app precache vraagt gescheiden build-entrypoints (F3-05/F3-07) | afgeleid |
| Migratie | Bestaande `start_url`s en `id`s (`/groei/` enz.) komen al overeen met voorgestelde paden; wijziging van `scope` verandert wel het installatiegedrag van reeds geïnstalleerde apps (id blijft, scope niet altijd bijwerkbaar op iOS) | NEEDS VERIFICATION (iOS) |
| Impact op repo | Klein/middel: manifesten, router-basename per app, meerdere HTML-entrypoints in Vite, PNG-iconen, SW-strategie | afgeleid |

Voordelen: behoudt ADR 0020 en de bestaande opslag/sync/kluis; geen CORS/cookie-problematiek; één Cloudflare Worker. Nadelen: geen echte data-isolatie; één bundel-/cacheomgeving; Safari/iOS-scopegedrag onbewezen.

## 3. Spike F3-02 — aparte origins of subdomeinen per app

Voorstel: `groei.<domein>`, `financien.<domein>`, … elk een eigen origin (en eventueel eigen Worker), met gedeelde auth/kluis.

| Onderwerp | Bevinding | Zekerheid |
|---|---|---|
| Isolatie | Echte origin-isolatie van IndexedDB, localStorage, SW en caches; sluit aan bij ADR 0005 en 0013 (app-gebonden sessies) | standaard |
| Auth | Sessies worden niet gedeeld tussen origins; ADR 0017 wees gedeelde cookie, token-via-URL en service-key-overdracht af. Dus per app opnieuw inloggen + TOTP, of een SSO-spike (OAuth 2.1, status/beschikbaarheid ongeverifieerd) | ADR 0017 |
| Kluis en sleutels | Elke origin heeft een eigen kluis (eigen wachtwoord/herstelcode-flow, eigen versleutelde IndexedDB). Eén gedeelde kluissleutel over origins vereist een veilige sleuteloverdracht die in de ADR's niet bestaat — **geen** bestaand besluit; ontwerp nodig en beveiligingsreview | afgeleid |
| Cross-app data | Home kan data van andere origins niet direct lezen (geen gedeelde IndexedDB). Leescontracten (`dashboard/summary.ts`) zouden moeten verhuizen naar `postMessage`/server-sync of Home leest uit Supabase na sync. Raakt ADR 0020 § 2 en de sync-keten (P-6) | afgeleid |
| Back-up/herstel | Centrale back-up/herstel (`backup.ts`, `restore.ts`) werkt over alle moduledatabases op één origin; over origins heen niet | afgeleid uit `backup.ts` |
| Infra | Meerdere Workers/domeinen, CSP per app, domeinbeheer en Cloudflare-productiewijzigingen: expliciete goedkeuring Kees nodig | projectregels |
| Navigatie | App-wissel = andere origin; deeplinks tussen apps zijn gewone cross-origin-links, Home is aparte origin | standaard |
| Impact op repo | Groot: breekt aannames in `backup.ts`, `restore.ts`, `localData.ts`, dashboard-contracten en de kluis | afgeleid |

Voordelen: sterkste isolatie en echte zelfstandige PWA's. Nadelen: hoogste complexiteit, sleutel-/sessiedeling onopgelost, cross-app dashboard en back-up herontwerp, meer productie-infra.

## 4. Vergelijking en aanbeveling voor F3-03/F3-04

| Criterium | A. Per-app `scope` op één origin | B. Aparte origins |
|---|---|---|
| Zelfstandige installatie-identiteit | gedeeltelijk → goed (met scope + PNG-iconen) | volledig |
| Gegevensisolatie | geen (conventie + tests) | volledig |
| Gedeelde auth/kluis | eenvoudig | open ontwerpvraag (hoog risico) |
| Home-integratie | bestaande leescontracten blijven | herontwerp nodig |
| Back-up/herstel | ongewijzigd | herontwerp |
| Complexiteit / risico | M / laag–middel | XL / hoog |
| Past binnen ADR 0020 | grotendeels (aanvulling nodig) | nee (vervangt ADR 0020 § 1) |

Voorlopige aanbeveling (onderbouwd door het bovenstaande, **geen besluit**): onderzoek eerst A als eerste stap (verdiept per-app scope, entrypoint, navigatie en manifesten) en bewaar B als vervolgoptie wanneer harde isolatie echt vereist is. Als Kees "echte isolatie" als harde eis stelt, is B nodig en moet eerst het sleutel-/sessieontwerp worden beoordeeld. Een nieuwe ADR legt de keuze vast.

## 5. NEEDS VERIFICATION (browser-/apparaatproeven voor een vervolgspike)

1. Gedrag van meerdere manifesten met verschillende `scope` onder één origin op Chrome (desktop/Android), Edge en Safari/iOS (A2HS), incl. wat er gebeurt bij links buiten de scope.
2. Of de runtime-wissel van `<link rel="manifest">` (`main.tsx`) betrouwbaar leidt tot de juiste installatie-identiteit; alternatief: meerdere HTML-entrypoints met vast manifest.
3. Twee SW's met overlappende scope in vite-plugin-pwa/Workbox; cache-isolatie en updateprompt per app.
4. Of een tweede geïnstalleerde app (nieuw venster) de kluis opnieuw moet ontgrendelen en hoe het geheugen/sessie wordt gedeeld.
5. iOS: persistentie van IndexedDB per geïnstalleerde web-app, en of `scope`/`id` na installatie wijzigbaar zijn.
6. Supabase OAuth 2.1/SSO-beschikbaarheid (ADR 0017 § 3–5) en een veilig sleutel-/sessiedelingsontwerp voor optie B.

Voorgestelde vervolgstap: minimale prototypebranch met twee entrypoints (`/groei/`, `/financien/`) en synthetische data, gemeten via Playwright (Chromium) en handmatig op een iPhone en Android — pas ná akkoord op deze notitie (F3-03). Er is geen productieconfiguratie of Cloudflare-instelling nodig voor een lokale proef.
