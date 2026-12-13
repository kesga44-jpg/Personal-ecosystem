# QUALITY — acceptatiematrix

Baseline: productiebuild 460c6222-34f7-412d-abbe-ac85a4be2455, commit e5131a8c21a651242ae01d0ac17d7ccc0d568412, deployment geslaagd op 13 december 2026. CI op deze commit geslaagd. Dit is geen bewijs van individuele productiefunctionaliteit.

## Werkvolgorde
| Fase | Controle | Acceptatiebewijs |
|---|---|---|
| QUA-01 | Register, README en actuele architectuur | Documentatie onderscheidt productie, lokaal en roadmap |
| QUA-02 | Dashboard, focus, dagelijkse planning | Verborgen widgets behouden; lege focus bruikbaar |
| QUA-03 | Groei | Doelhiërarchie, acties en evaluaties behouden |
| QUA-04 | Kennis | Bibliotheek, inzichten en gekoppelde acties bereikbaar |
| QUA-05 | Financiën | Centen, maandgrenzen, geplande/werkelijke bedragen |
| QUA-06 | Voeding | Registratie, recepten, planning en ontbrekende dagen |
| QUA-07 | Sport, Kracht, Duur | Import, concepttraining, weekhistorie en filters |
| QUA-08 | SIDEQUEST | Punten, beloningen en Groei-eigenaarschap |
| QUA-09 | Lichaam en Dagboek | Privéopslag en afzonderlijke filters |
| QUA-10 | Interface | 375/768/1280 px, toetsenbord, contrast, reduced motion |
| QUA-11 | Kluis, sync, offline | Synthetische tests en fysieke apparaatacceptatie |
| QUA-12 | Opschoning | Geen verwijdering zonder bewijs van ongebruikte code |
| QUA-13 | Release | CI groen, fysieke tests, eigenaaracceptatie |

Alle individuele acceptaties staan open. Zie GENESIS_ACTION_PLAN.md en DATA_OWNERSHIP.md voor grenzen. Geen nieuwe datastromen, productieconfiguratie of echte imports. Samen Thuis en Coach blijven gescheiden. PR-stack op verzoek eigenaar 13 december: iedere volgende branch baseert op de vorige; review per diff, merge door eigenaar van onder naar boven, base controleren na elke merge. Geen automatische merge. CI op iedere uiteindelijke base opnieuw controleren; bij squash/rebase zo nodig stack opnieuw baseren. Documentatie-only PR: geen runtimewijziging; tests nog niet uitgevoerd. Rollback: PR sluiten of commit terugdraaien.
