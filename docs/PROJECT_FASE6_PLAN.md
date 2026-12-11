# Fase 6 — Accounts, beveiliging en productie-voorbereiding: plan

**Gekozen scope (Kees):** plan, beveiligingsaudit en lokaal bouwen/testen. Niets op Supabase, Cloudflare of productie zonder afzonderlijke, expliciete toestemming. Bestaande ADR's (0013, 0021, 0029, 0030, 0031, 0032) en [P-6](accounts/P-6_IMPLEMENTATIE.md) blijven leidend.

## Werkpakketten

| Pakket | Inhoud | Waar | Status |
|--------|--------|------|--------|
| 6.1 | Beveiligingsaudit code | [Auditrapport](PROJECT_FASE6_BEVEILIGINGSAUDIT.md) | Klaar |
| 6.2 | Auditfixes | #194 | Klaar, wacht op merge |
| 6.3 | Lokale RLS/schematests | `npm run test:p5` | Groen |
| 6.4 | Lokale Auth + TOTP (aal2) | `npm run test:auth` | Groen |
| 6.5 | Kluis, sync, herstel (lokaal, synthetisch) | `build:vault`, e2e, `test:p5:integration` | Bestaat; draait in CI |
| 6.6 | Checklist Supabase/Cloudflare met Kees | hieronder | Wacht op Kees |
| 6.7 | Livegang-poorten P-2, P-4, P-5, P-6 | ADR 0032 | Open, vereist akkoord |
| 6.8 | Echte Notion-import | — | Pas na 6.7 en akkoord |

## Wat Kees moet doen (alles vereist zijn eigen handeling of expliciete toestemming)

Geheimen (wachtwoorden, service-role key, connection strings) nooit delen met mij of AI-tools; zet ze zelf in Supabase/Cloudflare.

**Supabase (PE-project, los van Samen Thuis)**
- S1. Bevestig dat het PE-project het juiste, afzonderlijke project is en dat Samen Thuis een ander project gebruikt (P-4).
- S2. Controleer dat de back-up (P-2) werkt en doe één herstelproef in een tijdelijk project.
- S3. Voer `db/pe/001_pe_schema.sql` NIET opnieuw uit (schema `pe` bestaat al). Controleer alleen de catalogus (RLS aan, rechten) met de controles uit P-5; deel resultaten zonder data.
- S4. Auth-instellingen: e-mailbevestiging aan, signup alleen zolang nodig (daarna uit), TOTP/MFA aan, Site URL en redirect-allowlist = alleen het productiedomein, wachtwoordminimum ≥ 12.
- S5. Zet `pe` pas in "Exposed schemas" op mijn verzoek, na S3; daarna live-isolatietest met twee testaccounts.
- S6. Publieke waarden voor de build: `VITE_PE_AUTH_URL` en `VITE_PE_AUTH_KEY` (alleen de anon/publishable key, nooit de service-role key).

**Cloudflare**
- C1. Pages/Workers-project `pe-hub`: build met `npm run build:all` (en vault-build alleen na akkoord), uitvoermap `apps/ecosystem/dist`.
- C2. Voeg de build-variabelen uit S6 toe in Cloudflare (niet in de repository).
- C3. Controleer na deploy dat `_headers` actief zijn (CSP, `no-cache` op `sw.js`); voeg Supabase-URL toe aan `connect-src` — dat doe ik in een PR zodra je de URL noemt.
- C4. Domein/DNS en HTTPS-only; preview-builds van PR-branches falen nu (bekend, niet onderzocht).

**Volgorde voor één goede keer:** S1, S2, S3 → S4 → S6 → C1–C3 → S5 + live-isolatietest → pas dan P-6 livegang-akkoord. Elke stap meld je mij; ik pas code/CSP aan en test lokaal.

## Poort Fase 6

Fase 6 is afgerond als: 6.1–6.5 gemerged en groen, checklist 6.6 uitgevoerd, P-2/P-4/P-5/P-6 afzonderlijk door Kees goedgekeurd, en Kees de fase accepteert. Daarna Fase 7.

## Productiebuild (C1/C2)

`npm run build:production` is de Cloudflare-buildopdracht na akkoord: hub, sportapp en SIDEQUEST gewoon, ecosysteem met kluis (`--mode vault`) naar `apps/ecosystem/dist`. Build-variabelen (Cloudflare, Build): `VITE_PE_AUTH_URL` en `VITE_PE_AUTH_KEY` (alleen publishable key). De buildopdracht in Cloudflare wijzigen en de variabelen zetten doet Kees; tot die tijd verandert productie niet.
