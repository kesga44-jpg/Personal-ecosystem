# Deployment

## Lokale ontwikkeling

Vereist Node.js 24 LTS of nieuwer en npm 11:

```sh
npm ci
npm run dev:hub        # localhost:5173
npm run dev:sportapp   # localhost:5174
npm run dev:sidequest  # localhost:5175
```

Elke workspace heeft een eigen Vite entrypoint, manifest, icon, service worker en build. Routes gebruiken root-base `/`. `npm run build:all` maakt de vier workspace-builds. De gewone lokale builds vereisen geen productie-auth; de productiebuild gebruikt de eigen PE-authconfiguratie.

## Publieke landingspagina

De GitHub Pages-root gebruikt `index.html` als Nederlandstalige startpagina. De vaste links naar Samen Thuis en Coach openen hun bestaande GitHub Pages-pagina's in een nieuw tabblad. Ze delen de GitHub Pages-origin met de landingspagina; er worden geen scripts of gegevens van die apps geladen. Dit verandert de bestaande origin-isolatie niet. De link voor Personal Ecosystem staat als `hub` in `app-urls.js`; de tien PE-tegels gebruiken die origin met hun eigen pad (`data-app-path`). Laat de URL leeg totdat de app een HTTPS-origin heeft. De pagina houdt Openen uitgeschakeld zolang een URL ontbreekt en weigert ongeldige links, onveilige paden en origins die met een andere ingestelde app of de landingspagina worden gedeeld. De manifesten per PE-app (`/manifests/*.webmanifest`) en hun iconen worden bij `npm run build:ecosystem` gegenereerd; er is geen Cloudflare-instelling voor nodig.

De pagina gebruikt alleen lokale scripts en stylesheets. De Content Security Policy staat in een `meta`-element omdat GitHub Pages geen configureerbare response-headers biedt. Browsers ondersteunen `frame-ancestors` niet vanuit een CSP-meta-element; die headerbescherming kan op GitHub Pages dus niet worden afgedwongen. De pagina laadt geen externe scripts of gegevens.

De huidige GitHub Pages-bron is de repository-root. Daardoor blijven Markdown-documenten ook via Pages bereikbaar totdat de publicatiescope in een afzonderlijke, goedgekeurde stap wordt beperkt. De repository is publiek; een Pages-scopewijziging maakt bronbestanden niet privé. Er is met deze landingspagina geen Pages-instelling of deployment aangepast.

## Cloudflare Workers met statische assets

Actuele productieconfiguratie, gecontroleerd in december 2026:

| Worker | Build command | Deploy command |
|---|---|---|
| `pe-hub` | `npm run build:production` | `npx wrangler deploy --config apps/ecosystem/wrangler.jsonc` |

Repository-root, main-branch, Node 24. Cloudflare installeert de afhankelijkheden tijdens de build. De productievariabelen zijn NODE_VERSION, VITE_PE_AUTH_URL en VITE_PE_AUTH_KEY; VITE-waarden zijn publiek en mogen geen servergeheimen bevatten. De oude Workers pe-sportapp en pe-sidequest zijn verwijderd na toestemming van de eigenaar; hun broncode blijft behouden. De oude URL-variabelen zijn uit de productietrigger verwijderd.

De Worker behandelt /api/*; overige routes gebruiken statische assets met SPA-fallback. Zie apps/ecosystem/wrangler.jsonc. De productie gebruikt de accountgebonden versleutelde kluis. De gewone lokale build is geen productiebuild.

De productietrigger sluit docs/**, README.md en CHANGELOG.md uit. Bij 50 opgehaalde historische previews van CONNECTION tot en met MASTERY is auto_build uitgeschakeld. Dit is geen globale uitschakeling voor toekomstige branches. Previewbuilds zijn eerder mislukt door ontbrekende previewconfiguratie; gebruik geen productiegegevens of productie-auth voor een experimentele preview.

## PWA en browsergrenzen

- Hub, Sportapp en SIDEQUEST hebben ieder een eigen manifest en updatebare service worker.
- Browserinstellingen bieden installatieprompt op ondersteunde browsers. Op iOS/iPadOS gebruik je Safari → Deel → Zet op beginscherm; push en WebGPU zijn niet nodig.
- Alleen de statische shell wordt gecachet. IndexedDB-data en backups vallen buiten de service-worker-cache.
- De gewone lokale ontwikkelmodus gebruikt IndexedDB; productie gebruikt de versleutelde kluis. JSON-exports kunnen onversleuteld zijn; bewaar deze veilig.
- De apps zijn niet op fysieke iOS-/Android-apparaten getest in deze wijziging. Safari kan IndexedDB/PWA-opslag opruimen; maak regelmatig exports.

## Supabase/database

Productie gebruikt een eigen Personal Ecosystem-project met accountauthenticatie, TOTP en versleutelde kluis. Samen Thuis en Coach blijven gescheiden. De eerder goedgekeurde beperking van EXECUTE op public.rls_auto_enable() voor PUBLIC, anon en authenticated is live toegepast; de event trigger bleef ingeschakeld. De resterende gemelde waarschuwing betreft gelekt-wachtwoordcontrole; geen betaald abonnement geactiveerd. Geen nieuwe productie-SQL of migratie uitvoeren zonder afzonderlijk akkoord.

## Checks vóór een toekomstige release

```sh
npm run typecheck
npm test
npm run build:all
npm run check:dist
npm run test:e2e
```

- [x] Eén productie-Worker en succesvolle productiebuild gecontroleerd (december 2026)
- [ ] Offline herstart en updateprompt op desktop en Android gecontroleerd
- [ ] PWA-installatie/gegevensbehoud op iOS/iPadOS fysiek gecontroleerd
- [ ] Centrale export en herstel met synthetische gegevens op geïsoleerde omgeving getest
- [ ] Geen Supabase-migratie zonder aparte goedkeuring, hersteltest en isolatierapport
