# Fase 6 — Beveiligingsaudit (lokaal, alleen lezen)

Omvang: code op `main` na #193, `npm audit --omit=dev` (0 kwetsbaarheden), plus lokale tests `test:p5` (RLS-simulatie) en `test:auth` (TOTP/aal2) groen. Geen externe systemen geraakt. Geen HIGH- of CRITICAL-bevindingen.

## Als sterk beoordeeld

- Kluis: PBKDF2-SHA-256 (≥ 600k iteraties), willekeurige salts, willekeurige DEK ingepakt met AES-GCM, niet-exporteerbare DEK na ontgrendelen, wachtwoord ≥ 12 tekens.
- Versleutelde opslag: envelopvorm gecontroleerd; store en id in de payload moeten kloppen.
- Database (`db/pe/001_pe_schema.sql`): RLS aan, restrictief `aal2`-beleid, `auth.uid()`-eigenaarcontrole, `security definer` met `search_path = ''`, rechten ingetrokken van `public`/`anon`/`authenticated` en alleen gericht verleend.
- CSP: `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, nosniff.
- Geen `innerHTML`/`eval`; XML-import weigert DOCTYPE/ENTITY; restore valideert per module; geen secrets in de repository.

## Bevindingen

| # | Ernst | Waar | Bevinding | Status |
|---|-------|------|-----------|--------|
| 1 | Laag | `dashboard/WidgetDashboard.tsx` | Snelkoppeling-URL niet bij renderen gevalideerd | Opgelost (#194) |
| 2 | Laag | `modules/kracht/wger.ts` | Licentie-URL accepteerde http | Opgelost (#194): alleen https zonder inloggegevens |
| 3 | Laag | `.github/workflows/ci.yml` | Actions op mutabele tags | Opgelost (#194): vastgepind op SHA |
| 4 | Laag | `supabase/config.toml` | `enable_confirmations=false`, signup open | Alleen lokale config; hosted instellingen staan in de Kees-checklist (plan, stap S4) |
| 5 | Laag | `_headers` | `style-src 'unsafe-inline'` | Geaccepteerd restrisico: React-`style`-attributen vereisen het; alleen CSS-injectie, geen scriptuitvoering. Heroverwegen bij livegang |
| 6 | Laag | `_headers` | Geen cachebeleid voor `sw.js` | Opgelost (#194): `no-cache` voor `/sw.js` en `/*/sw.js` |

## Niet gedekt

Notion-import (bestaat nog niet), live Supabase-isolatie en Cloudflare-configuratie (P-4/P-5, vereist toestemming), echte iOS/Safari-test.
