# CONNECTION — inventarisatie en werkplan

Baseline: main 2e7151b, CI 49227047009 geslaagd. Cloudflare deployment geslaagd; fysieke acceptatie blijft open.

## CON-01: bestaande contracten

Bronnen: DATA_OWNERSHIP.md, DECISIONS.md (B-23/24/27/30/31/33–35), ADR 0024, INTEGRATIONS.md en dashboard/data.ts. Documentatie bevat historische serverplannen; deze zijn geen bewijs van actieve integraties.

| Stroom | Bestaand contract | Vervolgcontrole |
|---|---|---|
| Groei ↔ Kennis | ID-velden binnen gedeelde database | Actie vanuit inzicht, ontbrekend doel, navigatie |
| Groei → SIDEQUEST | Gewoontes/checks; Groei blijft schrijver | Geen tweede registratie, verwijzing naar beheer |
| Sport/Kracht/Duur → SIDEQUEST | Alleen trainingsdatums, opt-in, 10 punten per dag vanaf activatie | Deduplicatie per dag en uitzetten |
| Kracht/Duur → Sport | Datum, minuten, discipline | Weekdoel en overlap, geen automatische verwijdering |
| Voeding → Dashboard | Registratiedatums en maaltijdplantellers | Ontbrekende registraties onderscheiden |
| Financiën → Groei | Persoonlijk deel voor de 10/10-evaluatie | 25% van geclassificeerd werkelijk netto-inkomen, in centen |
| Modules → Dashboard | Bestaande samenvattingen en reminders | Privacyprojecties, uitval en actualiteit |

Dashboard/data.ts leest lokaal bronrecords en projecteert onder meer lichaams- en dagboekdatums; geen inhoud in DashboardData. De bestaande Activity-, Quest- en habit-velden verdienen een afzonderlijke minimalisatie-audit; niet stilzwijgend uitbreiden. Promise.all maakt een fout in één bron potentieel een dashboardbrede fout; eerst reproduceren.

## Werkvolgorde

CON-02 Groei/Kennis; CON-03 Groei/SIDEQUEST; CON-04 training; CON-05 voeding; CON-06 financiën; CON-07 dagplanning; CON-08 weekevaluatie; CON-09 dubbele registratie; CON-10 privacy en regressie.

Per fase: controleer bestaande UI en contracttests, verbeter bestaande workflows zonder nieuwe gegevensstroom, test lege bron en verwijderde verwijzing. Nieuwe contracten of categorieën eerst afzonderlijk laten goedkeuren. Geen nieuwe database, externe dienst, productieaanpassing of koppeling met Samen Thuis/Coach. Lichaam en Dagboek nooit als koppeldoel; bestaande dashboardprojecties niet uitbreiden. Geen echte import. Geen automatische deduplicatie van historische records.

## Acceptatie

CON-01 is een documentatie-inventarisatie, geen bewijs dat alle workflows werken. Volgende PR's bevatten synthetische tests, changelog en risico-inschatting. Eigenaar merget na groene CI. Fysieke offline/sync-acceptatie blijft afzonderlijk open.
