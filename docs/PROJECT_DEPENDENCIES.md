# PROJECT_DEPENDENCIES

Taakafhankelijkheden per taak staan in [PROJECT_CHECKLIST.md](PROJECT_CHECKLIST.md); golven en volgorde in [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md); voortgang in [PROJECT_STATUS.md](PROJECT_STATUS.md). Hieronder alleen het overzicht.

## 1. Technische afhankelijkheden

| Van | Naar | Reden |
|---|---|---|
| F1-02 PeLogin/PeAccount aansluiten | F1-03, F1-04, F1-06, F2-03 | sessie en sleutels nodig voor sessievernieuwing, vergrendeling, sync |
| F2-02 datamodelinventaris | F2-03, F2-09 | weten welke stores synchroniseren |
| F2-03 sync aansluiten | F2-04, F2-05, F2-06, F2-08 | UI, conflicten, back-up en prestaties bouwen erop |
| F2-09 migratieraamwerk | alle nieuwe modules (F5–F11) | veilige schemawijziging |
| F3-04 architectuurbesluit apps | F3-05–F3-13, F4-07, F8-07 | scope/SW/auth hangen af van keuze |
| F3-08 gedeelde infrastructuur | F3-05, F3-09 | apps hergebruiken auth/vault/UI |
| F4-02 leescontract-ADR | F4-03–F4-05, F12-01 | Home mag alleen via goedgekeurde contracten lezen |
| F9-01 / F10-01 / F11-01 ADR's | F9-*, F10-*, F11-* | eigenaarschap eerst vastleggen |

## 2. Functionele afhankelijkheden

- Growth (doelen, acties) → Knowledge-koppelingen (F6-05), Projects (F10), Career Goals (F9-02), Finance-doelen (F7-04).
- Projects → Archive (F11), Knowledge-koppeling aan projecten (F6-05).
- Nutrition/Meal Planner → Recipes; boodschappenlijstje is tijdelijk afgeleid (F8-06).
- Finance-inkomsten → Career Salary Development (F9-03) verwijst, kopieert niet.
- Alle apps → Home-leescontracten (F12-01).

## 3. Eigenaarschap (geen tweede bron van waarheid)

| Gegeven | Eigenaar | Anderen |
|---|---|---|
| Doel | Personal Growth | verwijzen via links |
| Training, lichaam, voeding | Health & Fitness | Home leest samenvatting |
| Financieel doel | te besluiten (F7-04) | — |
| Kennisitem | Knowledge & Development | links |
| Project | Projects & Experiences (F10-01) | links |
| Archiefstatus | vlag bij eigenaar-record (F11-01) | — |
| Huishoudfinanciën, portefeuille, weekmenu, boodschappen, huishoud-challenges | Samen Thuis (niet in PE) | RESTRICTED |
| Club/team/spelers | Coach | RESTRICTED |

## 4. Releasepoorten

| Poort | Status (volgens STATUS.md/ADR's) | Taken | Beslisser |
|---|---|---|---|
| P-1 | goedgekeurd | — | KEES |
| P-2 | gedeeltelijk: handmatige hersteltest en Storage open | F1-11, F2-07 | KEES |
| P-3 | uitgevoerd | — | KEES |
| P-4 | heroverwegen na ADR 0032 | F1-10 | KEES + CHATGPT |
| P-5 | schema bestaat; live isolatie onbewezen; migratie niet herhalen | F1-12 | KEES |
| P-6 | open; sessievernieuwing slechts bouwsteen | F1-02–F1-15 | KEES |
| G-SPORT | Sport blijft in Samen Thuis | F8-02 | KEES |
| A10 echte Notion-import | geblokkeerd tot P-6 + alle poorten | F14-04, F14-05 | KEES |
| Livegang | niet vrijgegeven | F1-14, F15-06 | KEES |

Goedkeuring nodig vóór: productieconfiguratie, externe databasewijziging, Cloudflare-productie, live sync-proef, echte import, GitHub Project aanmaken, PR openen, merge.

## 5. Parallel uitvoerbaar

Na akkoord F0-01: F0-04–F0-09 (documentatie/hygiëne), F1-02 en F2-02, F3-01 en F3-02 (spikes), F4-01 (ontwerpbrief), F5-01 (verificatie), F6-01/F7-01/F8-01 (gapanalyses), F13-02 (testprotocol), F13-05 (browsers). Applicatiefasen 5–11 kunnen parallel zodra F3-04 en F2-09 klaar zijn, maar niet vóór het bijbehorende eigenaarschaps-ADR. Volledige golfindeling: [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md).

## 6. Kritiek pad en blokkades

Kritiek pad (uit de takenset berekend): F1-01 → F1-02 → F2-03 → F2-05 → F2-11 → F2-12 → F1-14 → F1-15 → F14-04 → F14-05 → F15-01 → F15-06.

Kritieke blokkades:
1. Besluit zelfstandige-appsarchitectuur (F3-04) bepaalt bijna alle applicatiewerk.
2. P-6-aansluiting (F1-02) blokkeert sync, productie-auth en import.
3. Wealth-ADR (F7-05) en Sport-afbakening (F8-02) hangen aan Kees-besluiten.
4. Productiegoedkeuringen (F1-13, F1-14, F2-11, F15-03) liggen bij Kees.

## 7. Voorstel GitHub Project-board (niet aangemaakt)

Geen project aangemaakt of gewijzigd; bestaan van projecten is NEEDS VERIFICATION. Voorstel, alleen na goedkeuring (F0-03): één Project met velden **Status** (Open/Goedkeuring nodig/Geblokkeerd/Done), **Prioriteit** (P0–P3), **Fase** (0–15), **Applicatie**, **Verantwoordelijke** (KEES/COPILOT/CHATGPT), **Afhankelijkheden** (tekst of sub-issues), **Bewijs** (PR/commit/CI-link) en **Acceptatie**; weergaven per fase, status, prioriteit en verantwoordelijke. Eén issue per taak-ID uit de checklist. Zolang dit niet is goedgekeurd blijft `PROJECT_CHECKLIST.md` de enige bron voor afvinken, zodat er geen tweede administratie ontstaat.
