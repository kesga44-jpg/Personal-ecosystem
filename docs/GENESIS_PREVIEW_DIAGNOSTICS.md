# GEN-03 — Cloudflare previewdiagnose
13 december 2026; basis main na #198: 507cf0e192e10c36907b69a78f92c1991beca4c0.
## Vastgesteld via read-only Cloudflare API
Worker pe-hub, repository Personal-ecosystem. Preview-builds 1e40f956-a624-4a40-8dc6-bcc730addc03 (GEN-01) en ec0b630f-2d03-4812-9f61-7dc40a331c9c (Fase 6) falen identiek: npm ci && npm run build:hub slaagt; npx wrangler preview faalt omdat previews-blok ontbreekt. Wrangler 4.162.0. GEN-02 preview stond queued. apps/ecosystem/wrangler.jsonc heeft preview_urls:false en geen previews-blok. Oude Hub-build is bovendien niet de huidige ecosystem-build.
## Productie en veiligheid
Actuele main-trigger: npm run build:production; npx wrangler deploy --config apps/ecosystem/wrangler.jsonc; root /, Node 24, branch main, alle paden. Auth-configuratievariabelen aanwezig (waarden niet vastgelegd). Main-builds na #197 en #198 stonden queued; eerdere succesvolle #196 gebruikte oude build:ecosystem. Geen bewijs van succesvolle nieuwe productiebuild of formele P-6-vrijgave. Documentatie-merges kunnen automatisch productie deployen. Geen wijzigingen aan Cloudflare of Supabase uitgevoerd.
## Voorstel (apart akkoord vóór configuratiewijziging)
1. Controleer officiële Wrangler preview-configuratie en toegangsbeveiliging; geen publieke preview met persoonlijke gegevens of productie-auth. Behoud preview_urls:false voor bestaande productieconfig; gebruik afzonderlijke previewconfig/omgeving waar ondersteund.
2. Gebruik npm run build:ecosystem voor synthetische lokale-first preview; expliciet juiste config bij previewcommando. Geen productie-auth variabelen of bindings overnemen. Verifieer exacte ondersteunde previewcommandos en instellingen vóór uitvoering.
3. Test eerst aparte branch: build, manifesten, routes, service workers, toegangscontrole, geen productieverbindingen. Alleen synthetische data. Bewijs geslaagde preview en rollback vóór acceptatie.
4. Overweeg documentatie-only deploys uit te sluiten via padfilters, uitsluitend na apart akkoord; geen bestaande productie-trigger aanpassen in GEN-03.
## Extra bevinding
Beide logs melden 9 dependency-vulnerabilities (5 moderate, 3 high, 1 critical). Niet de oorzaak van deze previewfout; runtime/dev-verdeling onbekend. Controleer CI audit en lockfile afzonderlijk; geen npm audit fix --force.
## Status
Oorzaak van twee concrete failures bevestigd; herstel niet uitgevoerd of getest. Geen productieconfiguratie, runtimecode, workflow of database gewijzigd. GEN-04 ontwerp kan worden voorbereid, maar preview-afhankelijke acceptatie wacht op veilige preview. Rollback documentatie: sluit PR of revert commit.
