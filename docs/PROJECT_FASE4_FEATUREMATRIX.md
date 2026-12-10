# Fase 4: featurematrix per app

Bewijsstuk voor Fase 4 (masterplan § 5). Per app: scherm, route en status. Status: **gebouwd en getest**, **aangepast** (Fase 4) of **open**. Een app is pas afgerond na akkoord van Kees.

## Dashboard (`/`)

| Onderdeel | Status |
|---|---|
| Widgets met aantallen, totalen en voortgang; volgorde en aan/uit per apparaat | gebouwd en getest |
| Tegel per zelfstandige app (negen), linkend naar de eigen scope | aangepast (#151, #152) |
| Back-upstatus en link naar Back-up | gebouwd en getest |
| Notion-import (echte import wacht op P-6 en akkoord) | open, buiten Fase 4 |

## Groei (`/groei/`)

Hoofdnavigatie volgens ontwerp § 6: Vandaag · Doelen · Gewoontes · Vaardigheden · Evaluaties.

| Scherm | Route | Status |
|---|---|---|
| Vandaag (gewoontes vandaag, volgende acties, actieve doelen) | `/` | aangepast: hernoemd van Overzicht |
| Doelen en subdoelen (zoeken, filteren, sorteren) | `/doelen` | gebouwd en getest |
| Doeldetail (bijdragen uit Kennis, Financiën en Voeding) | `/doelen/:id` | gebouwd en getest |
| Acties | `/acties` | aangepast: via Vandaag en Doelen, niet meer in hoofdnavigatie |
| Gewoontes en dagelijkse checks | `/gewoontes` | gebouwd en getest |
| Vaardigheden | `/vaardigheden` | gebouwd en getest |
| Evaluaties | `/evaluaties` | gebouwd en getest |
| Groeisysteem en 10/10-regel (inkomen uit Financiën) | `/systeem` | aangepast: via Vandaag en Doelen, niet meer in hoofdnavigatie |

Open punten Groei: wireframes per scherm (ontwerp-bijlage) en beoordeling door Kees op een echt apparaat.

## Kennis & Ontwikkeling (`/kennis/`)

Hoofdnavigatie volgens ontwerp § 6: Bibliotheek · Highlights · Inzichten · Programma · Logboek. Startscherm is de Bibliotheek (`/kennis/` leidt naar `/kennis/bibliotheek`).

| Scherm | Route | Status |
|---|---|---|
| Bibliotheek (bronnen: boeken, artikelen, cursussen, podcasts, video's, documenten) | `/bibliotheek` | gebouwd en getest |
| Brondetail met notities en acties | `/bibliotheek/:id` | gebouwd en getest |
| Highlights | `/highlights` | gebouwd en getest |
| Inzichten | `/inzichten` | gebouwd en getest |
| Programma (vijfstappenprogramma) | `/studie` | aangepast: nav-label Programma |
| Logboek | `/logboek` | gebouwd en getest |
| Overzicht | `/overzicht` | aangepast: via de Bibliotheek, niet meer startscherm |
| Analyse | `/analyse` | aangepast: via de Bibliotheek |
| Makers | `/makers` | aangepast: via de Bibliotheek |

Open punten Kennis: wireframes per scherm en beoordeling door Kees op een echt apparaat.

## Financiën (`/financien/`)

Hoofdnavigatie volgens ontwerp § 6: Overzicht · Transacties · Budgetten · Spaarpotten · Plan. Startscherm is het maandoverzicht. Het beleggingsplan is uitsluitend planning (K-B).

| Scherm | Route | Status |
|---|---|---|
| Overzicht (maand: inkomsten, uitgaven, saldo, budgetten) | `/` | gebouwd en getest |
| Transacties | `/transacties` | gebouwd en getest |
| Budgetten | `/budgetten` | gebouwd en getest |
| Spaarpotten | `/spaarpotten` | gebouwd en getest |
| Plan (Investment Plan en plandetail) | `/beleggingsplan`, `/beleggingsplan/:id` | aangepast: nav-label Plan |
| Rapportage | `/rapportage` | aangepast: via het Overzicht |
| Money Manual | `/money-manual` | aangepast: via het Overzicht |
| Categorieën (instellingen) | `/instellingen` | aangepast: via het Overzicht |

Open punten Financiën: wireframes per scherm en beoordeling door Kees op een echt apparaat.

## Voeding (`/voeding/`)

Hoofdnavigatie volgens ontwerp § 6: Vandaag · Dagboek · Recepten · Plannen · Boodschappen. Persoonlijke voeding (K-D): het gedeelde weekmenu en opgeslagen boodschappenlijsten blijven in Samen Thuis; de lijsten hier zijn afgeleid en worden niet opgeslagen.

| Scherm | Route | Status |
|---|---|---|
| Vandaag (voedingswaarden, doelen, registraties) | `/` | gebouwd en getest |
| Dagboek (eten toevoegen, zoeken, barcode, zelf invoeren) | `/toevoegen` | aangepast: nav-label Dagboek |
| Recepten, receptdetail, nieuw recept | `/recepten`, `/recepten/:id`, `/recepten/nieuw` | gebouwd en getest |
| Plannen, plandetail, automatisch plannen | `/planning`, `/planning/:id`, `/planning/automatisch` | aangepast: nav-label Plannen |
| Boodschappen: overzicht per plan | `/boodschappen` | nieuw (Fase 4) |
| Boodschappenlijst per plan | `/planning/:id/boodschappen` | gebouwd en getest |
| Ingrediënten | `/producten`, `/producten/:id` | aangepast: via Vandaag |
| Instellingen | `/instellingen` | aangepast: via Vandaag |

Open punten Voeding: de pagina onder Dagboek heet nog "Toevoegen" (h1); wireframes per scherm; beoordeling door Kees op een echt apparaat.

## Sport

Hoofdnavigatie: Overzicht, Activiteiten, Planning. Trainingen, Coach (persoonlijke coaching binnen Sport, niet de Coach-app) en Instellingen staan als snelkoppelingen onder het Overzicht. Getest met een e2e-test voor de navigatie en de bestaande Sport-tests.

## Kracht

Hoofdnavigatie: Overzicht, Training, Schema's, Oefeningen, Records (pagina Voortgang). Geschiedenis staat als snelkoppeling onder het Overzicht. `/` blijft het Overzicht, omdat `/training` automatisch een concept-training start.

## Duur

Hoofdnavigatie: Trainingen (overzicht met laatste trainingen) en Import. Toevoegen, Geschiedenis en Instellingen staan als snelkoppelingen onder Trainingen.

Duur Analyse (gebouwd): nieuw scherm `/duur/analyse` met minuten en kilometers per week (12 weken) en totalen per sport; hartslagzones blijven per training. Gedekt door een domeintest en een e2e-test.

Open punten Sport, Kracht en Duur: wireframes per scherm en beoordeling door Kees op een echt apparaat.

## SIDEQUEST

Hoofdnavigatie: Overzicht, Quests, Voortgang. Doelen, Gewoontes en Instellingen staan als snelkoppelingen onder het Overzicht. Getest met een e2e-test voor de navigatie en de bestaande SIDEQUEST-tests.

Beloningen (gebouwd): eigen scherm `/beloningen` waar je zelf beloningen met een prijs toevoegt en inwisselt. Beschikbare punten = verdiende punten − bestede punten; inwisselen kan alleen met genoeg punten en een beloning met inwissels kan niet worden verwijderd. Opslag in de nieuwe store `rewards` (schema v3, oudere back-ups blijven herstelbaar). Gedekt door domeintests en een e2e-test.

Open punt: het Overzicht blijft in de navigatie als startscherm (ontwerp: Actieve quests).

## Lichaam & Dagboek

Hoofdnavigatie: Vandaag, Metingen (eerder Geschiedenis), Dagboek, Profiel (eerder Instellingen); de nieuwe meting open je via de knop op Vandaag, Schrijven en Archief via het Dagboek-overzicht. Beide modules tonen dezelfde navigatie; Dagboek verhuisde van `/dagboek` naar `/lichaam/dagboek`, binnen de scope `/lichaam/` en dus onder dezelfde service worker en hetzelfde manifest. Het oude adres `/dagboek…` stuurt door. Gegevens blijven in twee aparte lokale databases (`lichaam` en `dagboek`); backup, vault en koppelingsregels (nooit koppelen) zijn ongewijzigd. Het dashboard heeft geen aparte Dagboek-tegel meer.

Open punten: Metingen toont nu de geschiedenis; een metingentrend en zoeken over beide delen volgen niet uit dit werk. Wireframes per scherm en beoordeling door Kees op een echt apparaat.

## Export en import per app

Op `/back-up` staat naast de volledige back-up een kaart Per app exporteren: één knop per module (Dashboard, Sport, SIDEQUEST, Lichaam, Dagboek, Voeding, Kracht, Duur, Groei incl. Kennis, Financiën). Het bestand heeft het bestaande formaat `personal-ecosystem-local-data` en wordt vóór het downloaden gevalideerd. Importeren gaat via Herstellen: dat accepteert zo'n bestand al, controleert het volledig en vervangt alleen die module. Geen nieuwe gegevensstromen; geen Samen Thuis of Coach.

Open punten: de export staat centraal op `/back-up` en niet binnen elke app zelf (zou een cross-appkoppeling in elke app vragen); Notion-import blijft wachten op P-6 en akkoord.

## Overige werk in Fase 4

Koppelingen tussen apps volgen alleen na een eigen voorstel.
