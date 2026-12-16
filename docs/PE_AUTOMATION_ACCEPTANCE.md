# Ecosysteem-brede automatisering — acceptatie

Integreer in de bestaande zes werkpakketten. Onderstaande punten zijn te toetsen verbeterkandidaten, geen bewering dat ze ontbreken. Hergebruik bestaande implementaties en verwijder duplicaten pas na regressietests.

| App | Te toetsen workflow |
|---|---|
| Home | Dagprioriteiten, open inbox, weekreview en directe links naar bronrecords |
| Groei | Terugkerende acties, gewoontevoortgang, doelkoppelingen, evaluaties |
| Kennis | Quick capture, leesstatus, herhaalplanning, inzichten naar acties |
| Financiën | 75/25, persoonlijke 10/10/10/10/60-regels, versiehistorie, geen dubbele boekingen |
| Voeding | Receptporties, voedingswaarden, hergebruik maaltijden en persoonlijke planning |
| Sport | Geplande naar uitgevoerde training, één registratie per activiteit |
| Kracht | Vorige sets als voorstel, volume en persoonlijke records |
| Duur | FIT/TCX/GPX-deduplicatie, tempo en afstand afleiden |
| SIDEQUEST | Voortgang uit bestaande acties waar toegestaan, beloningen idempotent |
| Lichaam & Dagboek | Snelle check-in, trends en reflecties; geen medische conclusies |

Automatische berekeningen lokaal; voorstellen bevestigen vóór onomkeerbare acties. Geen externe AI of nieuwe databron zonder concrete noodzaak. Geen plaintext persoonlijke gegevens naar infrastructuur. Coach en Samen Thuis blijven gescheiden.

## Infrastructuur

Live controle 2026-12-16: pe.items en pe.vaults hebben beide een RESTRICTIVE require_aal2-policy voor authenticated met een SELECT auth.jwt()-expressie. Geen wijziging van deze policies nodig op basis van deze controle. RPC-autorisatie en daadwerkelijke AAL1/AAL2-integratietests blijven acceptatiepunten.

Behoud één pe-hub Worker. Controleer privacyveilige observability, caching, beveiligingsheaders, deployment en rollback vóór wijziging. Geen nieuwe database of Worker zonder aantoonbare noodzaak.

Verwijder verplichte automatische schermvergrendeling alleen met expliciete veilige sessie-/sleutelstrategie; behoud MFA, encryptie, herstel en handmatige lock/logout.

## Release

Test lege en bestaande datasets, offline, heropenen, synchronisatie, back-up/herstel, dubbele invoer, mobiele navigatie en historische gegevens. Geen productie-uitrol vóór geslaagde controles.

## Controle van de tien apps

| App | Bestaande workflow | Wijziging of resterend acceptatiepunt |
|---|---|---|
| Home | Dagfocus, Today, voorbereide periodieke reviews en widgets | Inbox-items en geplande trainingen openen hun bron. Nieuwe invoer is bereikbaar vanuit Vastleggen. |
| Groei | Doelen, acties, gewoontes, evaluaties en 10/10 | Inboxfilter verwerkt dezelfde actierecords. De 10/10-evaluatie leest het persoonlijke deel van geclassificeerd netto-inkomen. |
| Kennis | Bibliotheek, leesstatus, studie, logboek en acties vanuit inzichten | Vastleggen opent direct de bron- of inzichteditor. Een leersuggestie opent het logboek. De studiepagina stelt een herhaalmoment voor na 30 dagen en opent het logboek met de bron ingevuld. |
| Financiën | Transacties, budget, potten, Cashflow, Money Manual en Investment Plan | Historische 75/25-verdeling, versiegeschiedenis, controle van bijschrijvingen en aparte prognose. Een verdeelpot kan bij een bestaande spaarpot bijdragen tonen zonder het werkelijke saldo te verhogen. Een verdeelpot kan adviesbedragen bij een afzonderlijk beleggingsplan tonen. De vastgelegde inleg staat in het plan. |
| Voeding | Receptporties, automatische planning, voedingswaarden en registratie per geplande maaltijd | Vastleggen opent de bestaande editor. Vanuit de sportplanning open je een bestaand voedingsplan voor de trainingsdag of maak je er een vanaf die datum. |
| Sport | Planning, registratie, trainingsprogramma, weekoverzicht en agenda-export | Dagfocus en komende planning tonen rechtstreeks de bijbehorende trainingsregel. |
| Kracht | Schema’s, herstelpauzes, vorige sets, volume, persoonlijke records | Vastleggen opent de bestaande training. De huidige setvoorstellen en records blijven de gebruikte workflow. |
| Duur | FIT/TCX/GPX, tempo, afstand, historie en zones | Mogelijke dubbele activiteiten worden herkend op sport, starttijd, duur en afstand. De gebruiker kan ze alsnog bewust meenemen. |
| SIDEQUEST | Quests, koppeling met Groei-gewoontes en optionele Sport-punten | Vastleggen opent het bestaande questoverzicht. Gebruik de bestaande idempotente beloningsworkflow. |
| Lichaam & Dagboek | Check-ins, gewicht- en slaaptrends, dagboek en geschiedenis | Vastleggen opent beide invoerschermen afzonderlijk. De dagafsluiting opent direct het schrijfscherm. |

Vastleggen blijft één ingang. Vrije tekst gaat via een Groei-actie naar de inbox. De andere opties openen de bijbehorende module-editor. Categorieën krijgen een lokaal voorstel dat je kunt accepteren. De inbox biedt een snelkoppeling naar het invoerformulier en een afzonderlijke actie om het item te verwerken. Het automatisch overnemen van vrije tekst in het doelformulier blijft open.

## Migratie en rollback

- Financiën voegt lokaal alleen de store `incomeRules` toe. Back-ups van versie 1 worden voor validatie aangevuld met een lege store. Financiën valideert inkomende regels voor herstel en sync. Bestaande transacties blijven bewaard. Bijschrijvingen zonder classificatie zijn beschikbaar onder de taak om bijschrijvingen te controleren.
- Rol uit via de bestaande GitHub/Cloudflare-build met Node 24, de productievariabelen uit `DEPLOYMENT.md` en bestaande Supabase Auth. Er is geen nieuwe SQL-migratie. Controleer in de Worker-versie de assets, navigatie, manifesten, cache en observability.
- Houd bij rollback de databaseschemaversie 2 en de compatibele lezer in de Worker-build. Een oudere build die IndexedDB expliciet op versie 1 opent, kan de al bijgewerkte database weigeren. Verwijder hiervoor geen lokale gegevens. Maak vóór productie-uitrol een versleutelde back-up en leg de vorige Worker-versie vast.
- De lokale optie ‘Nooit’ past alleen kluisinactiviteit aan. Een online herstart gebruikt de bestaande verificatie van de AAL2-accountsessie en exact dezelfde gebruiker, sessie en versie van de lokale kluis. Valideer heropenen, afmelden en geïnstalleerde contexten op het doelapparaat.
- Cloudflare-observability staat in Wrangler voor een volgende uitrol. De Worker rapporteert bij upstreamfouten alleen de routegroep en HTTP-status. Automatische requestlogs en traces staan uit, en querystrings worden geredigeerd.
- Live Supabase controle bevestigde het Free-abonnement, bestaande restrictieve AAL2-policies, geen anonieme SELECT-rechten en AAL-controle in de RPC. Het project bevatte bij de controle geen bestaande kluisrij voor een positieve eigenaarstest. Leaked password protection vereist Pro of hoger. Productieconfiguratie en database zijn niet gewijzigd.


## Preview voor apparaattests

De Cloudflare-preview van `feat/personal-income-allocation` bouwt de ecosystem-workspace met Node 24 via `npm run build:production -w @ecosystem/ecosystem`. De preview gebruikt `npx wrangler preview --config apps/ecosystem/wrangler.jsonc`. Er worden geen productie-authvariabelen geconfigureerd. Gebruik fictieve gegevens voor de PWA-installatie, lokale kluis en offline app-shell. Voor acceptatie van AAL2-sessiedeling tussen geïnstalleerde contexten is een geïsoleerde Auth-omgeving vereist.
