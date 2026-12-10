# PROJECT_DESIGN — fase 2: ontwerp en design system (voorstel)

Status: **voorstel, wacht op visuele en functionele goedkeuring door Kees**. Uitgangspunten: [ADR 0033](adr/0033-zelfstandige-apps-op-een-origin.md), [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md) (tien apps). Tokens en componenten zijn afgeleid van de bestaande code (`packages/ui/src/styles.css`, `index.tsx`, `installableApps.ts`) zodat bestaande schermen behouden kunnen blijven.

Dit document legt vast wat ontworpen is in woorden, tokens en schermlijsten. Wireframes staan in [`docs/design/`](design/index.html) (HTML per app, responsive) met screenshots voor mobiel (390 px), tablet (820 px) en desktop (1280 px) in `docs/design/screenshots/`. Ze tonen per app de schil, navigatie, startscherm, formulier met validatie, bevestiging en de lege/laad/fout/succes-toestanden, met synthetische gegevens. Het zijn structuurontwerpen, geen definitieve beeldkwaliteit; Kees beoordeelt ze.

## 1. Ontwerpprincipes

1. Elke app voelt zelfstandig: eigen kleur, naam, icoon, navigatie en startscherm. Geen generieke tabbalk met alle modules in een app.
2. Eén gedeelde visuele taal (tokens, componenten) zodat het ecosysteem herkenbaar blijft.
3. Mobile-first; tablet en desktop zijn uitbreidingen, geen aparte producten.
4. Lokaal-eerst: nooit een scherm dat een account of verbinding vereist om te werken.
5. Gevoelige gegevens (gezondheid, financiën, dagboek) worden in samenvattingen nooit ruw getoond buiten de eigen app.
6. Toegankelijk: WCAG 2.2 AA (contrast, focus, toetsenbord, 44 px raakvlak).

## 2. Design tokens

| Token | Waarde | Gebruik |
|---|---|---|
| `--accent` / `--accent-dark` / `--accent-soft` | per app (§ 4) | Primaire knop, actieve navigatie, eyebrow, merkteken |
| Tekst primair / secundair / gedempt | `#17212b` / `#37434e` / `#6d7983` | Koppen, lopende tekst, hulptekst |
| Achtergrond pagina / kaart / rand | `#f4f6f7` / `#ffffff` / `#e7ebed` | Vlakken |
| Succes / waarschuwing / fout | `#2f7d32` / `#b26a00` / `#a23d3d` | Statuspillen en banners; nooit alleen kleur, altijd ook tekst of icoon |
| Lettertype | Inter, systeemfallback | Alles |
| Schaal tekst | 11 / 12 / 14 / 15 / 28–38 px | Label / klein / body / kaartkop / paginatitel |
| Spacing | 4-px-raster: 4, 8, 12, 16, 22, 30 | Marges en gaten |
| Radius | 10 (knop) / 12 (merk) / 16 (kaart) | |
| Schaduw | `0 2px 8px rgb(25 42 54 / 3%)` | Kaart |
| Raakvlak | min. 44 × 44 px | Alle bedienbare elementen |
| Focus | 3 px outline `#9dc9bf`, offset 2 px | Toetsenbord |
| Breekpunten | mobiel < 720, tablet 720–1099, desktop ≥ 1100 px | Layout |

Donkere modus: buiten scope van versie 1 (backlog).

## 3. Gedeelde componenten (`packages/ui`)

Bestaand: `AppFrame`, `PageHeader`, `Button`, `Card`, `EmptyState`, `ErrorBanner`, `LoadingState`, `StatusPill`, `Field`, `ConfirmAction`, `PwaInstallButton`, grafieken (`charts`).

Toe te voegen in fase 3 (ontwerp hier vastgelegd):

| Component | Gedrag |
|---|---|
| `AppShell` | Per app: merknaam en -kleur, navigatie (§ 5), terugkoppeling naar Dashboard, slotbalk (sync/kluis-status, later) |
| `DataTable` | Sorteerbaar, filterbaar; op mobiel omgezet naar kaartlijst |
| `Form` + `Field` | Inline validatie bij verlaten veld, foutsamenvatting bovenaan, concept bewaren (bestaand `formConcept`) |
| `Dialog` / `ConfirmAction` | Destructieve acties altijd met bevestiging en benoemd gevolg |
| `Toast` | Succes en niet-blokkerende meldingen, 5 s, wegklikbaar, `aria-live` |
| `Skeleton` | Laadstatus voor lijsten en kaarten |

## 4. Appidentiteit

| App | Pad | Kleur | Glyph | Status kleur |
|---|---|---|---|---|
| Personal Ecosystem | `/` | `#397d71` | PE | bestaand |
| Groei | `/groei` | `#5b5bd6` | G | bestaand (kleur gedeeld met Kennis tot besluit) |
| Kennis & Ontwikkeling | `/kennis` | `#3a6ea5` | K | **nieuw voorstel** |
| Financiën | `/financien` | `#2f7d32` | € | bestaand |
| Voeding | `/voeding` | `#c2571a` | V | bestaand |
| Sport | `/sport` | `#1d6fb8` | S | bestaand |
| Kracht | `/kracht` | `#8a4b12` | Kr | **nieuw voorstel** |
| Duur | `/duur` | `#0b7a8f` | D | **nieuw voorstel** |
| SIDEQUEST | `/quest` | `#a3329b` | ✦ | bestaand |
| Lichaam & Dagboek | `/lichaam` | `#b3364b` | L | bestaand |

Voorgestelde nieuwe kleuren moeten ≥ 4,5:1 contrast halen met witte tekst; dit wordt in fase 3 met een test afgedwongen. Iconen: SVG plus PNG (192/512 en maskable 512), gegenereerd met `npm run icons`; glyphs zijn letters zodat ze niet van systeemlettertypes afhangen.

## 5. Navigatie en schil

- **Mobiel:** bovenbalk met appnaam/kleur en "← Dashboard"; onderbalk met maximaal 5 hoofdbestemmingen van die app.
- **Tablet/desktop:** zijbalk (248 px) met alleen de bestemmingen van die app; bovenaan merkteken van de app; onderaan "Naar Dashboard".
- Het Dashboard toont een raster van app-tegels (naam, kleur, samenvatting) en opent een app door naar zijn pad te navigeren; een app opent nooit als tabblad in een andere app.
- Terugnavigatie: browser-terug werkt binnen de app; "← Dashboard" verlaat de app.

## 6. Schermlijst en hoofdnavigatie per app

| App | Hoofdnavigatie | Startscherm | Belangrijkste schermen |
|---|---|---|---|
| Dashboard | Overzicht · Back-up · Instellingen | Blokken per app (aantallen, totalen, voortgang), aan/uit per blok | App-tegels, samenvatting, back-upstatus, Notion-import (later), instellingen |
| Groei | Vandaag · Doelen · Gewoontes · Vaardigheden · Evaluaties | Vandaag: acties en gewoontes van de dag | Doel- en subdoeldetail (met bijdragen uit andere apps), Groeisysteem, 10/10-regel |
| Kennis | Bibliotheek · Highlights · Inzichten · Programma · Logboek | Bibliotheek | Bron-detail, highlights met notities, vijfstappenprogramma, makers, analyse, categorie Voetbal |
| Financiën | Overzicht · Transacties · Budgetten · Spaarpotten · Plan | Maandoverzicht | Rapportage, Money Manual, beleggingsplan (alleen planning, K-B) |
| Voeding | Vandaag · Dagboek · Recepten · Plannen · Boodschappen | Vandaag met voedingswaarden | Productzoeker/barcode, receptdetail, planner, afgeleide boodschappenlijst |
| Sport | Overzicht · Activiteiten · Planning | Weekoverzicht | Activiteitdetail, sportprofiel |
| Kracht | Training · Schema's · Oefeningen · Records | Lopende of volgende training | Trainingsregistratie, oefeningdetail, voortgang |
| Duur | Trainingen · Import · Analyse | Laatste trainingen | FIT/TCX/GPX-import, kaart, hartslagzones, tussentijden |
| SIDEQUEST | Quests · Beloningen · Voortgang | Actieve quests | Quest-detail, XP/punten, beloning inwisselen |
| Lichaam & Dagboek | Vandaag · Metingen · Dagboek · Profiel | Vandaag | Metingentrend, dagboekentry met stemming, zoeken |

De exacte schermen volgen de bestaande modules; geen scherm verdwijnt, alleen de navigatie wordt per app gescheiden. Alle bovenstaande schermen krijgen in de bijlage een wireframe voor mobiel, tablet en desktop.

## 7. Patronen voor tabellen, kaarten, grafieken en formulieren

- **Kaarten:** één onderwerp per kaart, kop 15 px, maximaal één primaire actie.
- **Tabellen:** sticky kop op desktop; op mobiel kaartlijst met de twee belangrijkste kolommen; bedragen rechts uitgelijnd met tabelcijfers.
- **Grafieken:** vaste kleur per reeks, waarde en eenheid altijd zichtbaar als tekst (tabelalternatief voor schermlezers), geen informatie alleen via kleur.
- **Formulieren:** labels boven velden, verplichte velden benoemd (geen alleen-sterretje), foutmelding naast het veld in gewone taal, primaire actie rechtsonder/volbreed op mobiel.

## 8. Toestanden

| Toestand | Ontwerp |
|---|---|
| Leeg | `EmptyState`: uitleg in één zin, één primaire actie ("Voeg je eerste doel toe") |
| Laden | `Skeleton` of `LoadingState` met label; lokaal normaal < 300 ms, geen spinner-flits |
| Fout | `ErrorBanner` met wat er misging en wat de gebruiker kan doen; geen technische details of gegevens in de melding |
| Succes | `Toast` of inline bevestiging |
| Bevestiging | `ConfirmAction` voor verwijderen, herstellen en overschrijven; noemt wat verloren gaat |
| Offline | Normaal gedrag; alleen functies met externe bron (weer, Open Food Facts, kaart) tonen een rustige melding |
| Kluis vergrendeld / sync (fase 6) | Aparte statusbalk in `AppShell`; schermen blijven ontworpen als lege plek tot P-6 |

## 9. Responsive gedrag

| Element | Mobiel | Tablet | Desktop |
|---|---|---|---|
| Navigatie | Onderbalk (max. 5) | Zijbalk ingeklapt (icoon) | Zijbalk volledig |
| Kaartraster | 1 kolom | 2 kolommen | 3–4 kolommen |
| Tabellen | Kaartlijst | Tabel met horizontale scroll | Volledige tabel |
| Formulieren | Volle breedte | Max. 640 px | Max. 640 px, twee kolommen waar logisch |
| Dialogen | Onder uit beeld (sheet) | Gecentreerd | Gecentreerd |

## 10. Gebruikersstromen (diagrammen: [STROOMDIAGRAMMEN.md](design/STROOMDIAGRAMMEN.md))

1. Dashboard → app openen → binnen de app werken → terug naar Dashboard.
2. App installeren (PWA) en direct in die app starten.
3. Item toevoegen: leeg → formulier (met validatie en concept) → bevestiging → lijst.
4. Verwijderen met bevestiging; herstel via back-up.
5. Back-up maken en herstellen (Dashboard), inclusief foutpad.
6. Training registreren (Kracht) en doorwerken naar Sport en SIDEQUEST via contracten.
7. Notion-importprofiel (alleen droogloop tot P-6).

## 11. Definition of Done fase 2 — stand

| Criterium | Stand |
|---|---|
| Dashboardontwerp compleet | Principes, schermlijst, tegels: beschreven; wireframe: **open** |
| Eigen ontwerp en navigatie per app | Beschreven (§ 4–6); wireframes `docs/design/<app>.html` voor alle tien apps |
| Alle belangrijke schermen en interacties | Startscherm, formulier en bevestiging per app als wireframe; overige detailschermen volgen de bestaande modules; stroomdiagrammen in `docs/design/STROOMDIAGRAMMEN.md` |
| Responsive gedrag | Vastgelegd (§ 9) |
| Lege/laad/fout/succes | Vastgelegd (§ 8) |
| Design tokens en componenten | Vastgelegd (§ 2–3); implementatie in fase 3 |
| Geen placeholderschermen | Door Kees te controleren op de wireframes |
| Goedkeuring Kees | **open** |

Fase 2 wordt pas gesloten na goedkeuring van de wireframes en dit document door Kees.
