# Personal Ecosystem

Een local-first platform met tien installeerbare Personal Ecosystem-apps op één origin.

[Publieke startpagina](https://kesga44-jpg.github.io/Personal-ecosystem/) · De documentatie en ontwikkelaarsinformatie staan in deze README en de documenten hieronder.

De startpagina linkt naar de bestaande apps Samen Thuis en Coach, die een eigen account gebruiken, en toont Personal Ecosystem als tien losse apps (Personal Ecosystem, Groei, Kennis & Ontwikkeling, Financiën, Voeding, Sport, Kracht, Duur, SIDEQUEST, Lichaam & Dagboek). Die zijn elk apart te installeren en hebben een eigen startpagina, scope en service worker op één origin met dezelfde opslag ([ADR 0033](docs/adr/0033-zelfstandige-apps-op-een-origin.md)); zie `apps/ecosystem/src/installableApps.ts`.

Sinds [ADR 0020](docs/adr/0020-een-app-met-modules.md) draaien Hub, Sportapp en SIDEQUEST als modules van één app, **Personal Ecosystem** (`apps/ecosystem`): Dashboard op `/`, Sport op `/sport`, SIDEQUEST op `/quest` en een centrale back-up op `/back-up`. Elke module houdt een eigen IndexedDB-database. De oude losse Sportapp- en SIDEQUEST-Workers zijn op 13 december 2026 verwijderd na bevestiging van de eigenaar dat zij geen te behouden gegevens bevatten. De broncode blijft behouden.

| App | Eigenaar van | Starten | Productiebuild |
|---|---|---|---|
| Personal Ecosystem | Eén app met de modules Dashboard, Groei, Kennis, Financiën, Voeding, Sport, Kracht, Duur, SIDEQUEST, Lichaam en Dagboek, plus centrale back-up | `npm run dev:ecosystem` | `npm run build:production` |
| Hub | Startpagina, app-links, eigen snelkoppelingen en app-openingen | `npm run dev:hub` | `npm run build:hub` |
| Sportapp | Sportactiviteiten, trainingsplannen, GPX-samenvattingen en statistieken | `npm run dev:sportapp` | `npm run build:sportapp` |
| SIDEQUEST | Persoonlijke doelen, gewoontes, quests, punten en streaks | `npm run dev:sidequest` | `npm run build:sidequest` |

## Vereisten

- Node.js 24 LTS of nieuwer en npm 11.
- Een moderne browser met IndexedDB. De productieversie vereist een account, TOTP en een geopende kluis; offlinegebruik is mogelijk binnen een bestaande sessie. De lokale ontwikkelbuild heeft een afzonderlijke modus.

```sh
npm ci
npm run dev:ecosystem # geïntegreerde lokale app
npm run dev:hub       # http://localhost:5173
npm run dev:sportapp  # http://localhost:5174
npm run dev:sidequest # http://localhost:5175
```

In de lokale Hub zijn Sportapp en SIDEQUEST gekoppeld aan respectievelijk poort 5174 en 5175. In een deployment kunnen de URL's worden ingesteld met `VITE_SPORTAPP_URL` en `VITE_SIDEQUEST_URL`, of via Hub → Instellingen. De productie gebruikt één Cloudflare Worker (`pe-hub`); zie [DEPLOYMENT.md](DEPLOYMENT.md) voor de buildinstellingen.

## Verifiëren

```sh
npm test
npm run typecheck
npm run build:hub
npm run build:sportapp
npm run build:sidequest
npm run build:ecosystem
npm run build:all
npm run check:dist
npm run test:e2e
npm run test:auth   # lokale Supabase Auth/TOTP-test; vereist Docker
npm run test:p5:integration  # lokale Auth/PostgREST/P-5-test; vereist Docker
```

## Gegevens en privacy

De Hub, Sportapp en SIDEQUEST gebruiken aparte IndexedDB-databases en app-ID's. Hub bewaart alleen Hub-instellingen, eigen snelkoppelingen en app-openingen; Sport- en SIDEQUEST-data worden niet ingelezen of gekopieerd. Iedere app biedt een eigen gevalideerde JSON-back-up en herstel na bevestiging. Er is geen automatische upload. Deze beschrijving geldt voor de oude lokale ontwikkelapps. De productiebuild gebruikt de eigen Personal Ecosystem Supabase-authenticatie en versleutelde kluis; zie ADR 0021 en de latere besluiten B-33 t/m B-35. Samen Thuis en Coach blijven gescheiden.

`npm run test:auth` start tijdelijk een geïsoleerde Supabase Auth-stack op loopback, test MFA/TOTP met een synthetisch account en verwijdert daarna alleen de lokale teststack en volumes. Dit sluit geen productie-auth aan en maakt geen applicatieschema of migratie aan.

`npm run test:p5:integration` start een afzonderlijke tijdelijke Supabase-stack, voert lokaal de P-5-migratie uit en test via Auth en PostgREST met synthetische accounts. Ook de prototype-syncmotor wordt via een testadapter op deze lokale stack getest. De CI voert deze test eveneens uit. Deze test controleert geen productieproject en opent geen productieschema voor de API.

GPX-bestanden worden lokaal geparseerd. Alleen route-naam, starttijd, duur, afstand en een SHA-256-vingerafdruk voor dubbele import worden bewaard; GPS-punten niet. De geïntegreerde Duur-module ondersteunt ook FIT- en TCX-import; de productiekluis ondersteunt accountgebonden synchronisatie. Groepsfuncties zijn niet als productiefunctionaliteit bevestigd.

## Documentatie

- [Audit en implementatiestatus](docs/implementation-audit.md)
- [Architectuur](ARCHITECTURE.md) en [gegevensdomeinen](DATA_OWNERSHIP.md)
- [Technische overdracht en open acceptatiepunten](docs/FINAL_HANDOVER.md)
- [Deployment en tests](DEPLOYMENT.md), [API-/afhankelijkhedeninventaris](API_CATALOG.md), [licenties/audit](THIRD_PARTY_LICENSES.md)
- [Supabase-readiness](docs/supabase-readiness.md)
- [Roadmap](DEVELOPMENT_ROADMAP.md)
- [SIDEQUEST-gebruikershandleiding](apps/sidequest/docs/USER_GUIDE.md)

Samen Thuis en Coach blijven ongewijzigd en blijven eigenaar van hun bestaande functies en gegevens.
