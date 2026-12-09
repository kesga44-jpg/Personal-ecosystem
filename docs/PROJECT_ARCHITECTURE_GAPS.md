# PROJECT_ARCHITECTURE_GAPS — bestaand versus gewenst

Bewijs staat in [PROJECT_AUDIT.md](PROJECT_AUDIT.md) (FM-nummers, risico's R-xx). Taken staan in [PROJECT_CHECKLIST.md](PROJECT_CHECKLIST.md). Bestaande ADR's worden niet gewijzigd; waar een ADR botst met de visie is een **nieuwe** ADR nodig, na besluit van Kees.

Impact = wat er gebeurt als de gap niet wordt opgelost.

## 1. Ontbrekende functionaliteit

| ID | Gap | Impact | Taken |
|---|---|---|---|
| G-F1 | Quick Actions op Home ontbreken (FM-007) | Visie "snel registreren" niet haalbaar | F4-06 |
| G-F2 | Growth: Daily Planner, Projects, Experiments ontbreken (FM-103/105/108) | Groei-app incompleet | F5-03, F5-06 |
| G-F3 | Career & Business ontbreekt volledig (FM-401–413) | Hele app ontbreekt | F9-* |
| G-F4 | Research, References, globale kennis-zoek ontbreken (FM-505/508/512) | Kennis moeilijk terugvindbaar | F6-02–F6-04 |
| G-F5 | Projects & Experiences ontbreekt (FM-601–606) | Hele app ontbreekt | F10-* |
| G-F6 | Archive ontbreekt (FM-701–705) | Geen veilige afsluiting van items | F11-* |
| G-F7 | Micronutriënten, Recovery/Performance-model, Health Dashboard (FM-201/203/208/209) | Health-visie deels onbereikbaar | F8-03–F8-05 |
| G-F8 | Terugkerende uitgaven, inkomensontwikkeling, trends (FM-302/303/301) | Finance-dashboard zonder inzicht | F7-02, F7-03 |
| G-F9 | Welcome/Daily Focus-inhoud (begroeting, prioriteit, afspraken) (FM-001/002) | Home is geen cockpit | F4-03, F4-04 |

## 2. Ontbrekende architectuur

| ID | Gap | Impact | Taken |
|---|---|---|---|
| G-A1 | **Zelfstandige apps**: nu één origin, `scope: '/'`, één service worker (ADR 0020) | Apps blijven "tabs"; kernvereiste § 6 niet gehaald | F3-01–F3-05 |
| G-A2 | Geen generiek migratieraamwerk voor nieuwe modules | Dataverlies-risico bij schemawijziging | F2-09 |
| G-A3 | Archiefmodel (vlag per eigenaar-record) niet ontworpen | Risico op dubbele opslag | F11-01 |
| G-A4 | Gedeelde infrastructuur niet als losse packages geborgd | Apps niet los te bouwen | F3-08 |

## 3. Ontbrekende applicaties

Zie FM-4xx, FM-6xx, FM-7xx. Career & Business, Projects & Experiences en Archive hebben nog geen module. Health & Fitness en Growth & Kennis bestaan, maar verdeeld over meerdere installeerbare apps (G-A1, F8-07).

## 4. Ontbrekende zelfstandige PWA-functionaliteit

| ID | Gap | Impact | Taken |
|---|---|---|---|
| G-P1 | Per-app scope en service worker ontbreken | Installatie-identiteit en offline per app niet zelfstandig | F3-06, F3-07 |
| G-P2 | PNG-iconen (maskable, apple-touch) ontbreken | Slechte iOS-installatie | F3-06 |
| G-P3 | iOS/Android-installatie en opslag onbewezen (FM-805) | Onbekend dataverlies-risico | F13-01–F13-03 |
| G-P4 | `navigator.storage.persist()` niet gebruikt | Safari kan lokale data wissen | F13-02 |
| G-P5 | Offline-tests alleen Chromium, niet per app | Regressies onopgemerkt | F13-04, F13-05 |
| G-P6 | Navigatie tussen apps en terug naar Home ongedefinieerd | Verwarrende UX, mogelijk dubbel inloggen | F3-09 |

## 5. Ontbrekende integraties

| ID | Gap | Impact | Taken |
|---|---|---|---|
| G-I1 | Home-leescontracten tonen alleen tellers; visie vraagt waarden (ADR 0020 § 2) | Home onvolledig of ADR-conflict | F4-02, F12-01 |
| G-I2 | Cross-app links voor nieuwe apps ontbreken | Kennis/doelen/projecten niet gekoppeld | F12-02 |
| G-I3 | Consistentiecontrole na sync/restore ontbreekt | Verweesde links, dubbele eigenaars | F12-03 |

## 6. Ontbrekende gegevensmodellen

| ID | Gap | Taken |
|---|---|---|
| G-D1 | Career, Projects, Experiences, Milestones, Life Goals, Research, References | F9-01, F10-01, F6-02 |
| G-D2 | Eigenaarschap onbesloten: Journal (Dagboek vs Growth), Financial Goals, Skills | F5-07, F7-04, F9-01 |
| G-D3 | Kennis deelt IndexedDB met Groei | F6-06 |

## 7. Ontbrekende beveiligingsonderdelen

| ID | Gap | Impact | Taken |
|---|---|---|---|
| G-S1 | **P-6 niet aangesloten**: PeLogin, PeAccount, sessievernieuwing, TOTP in app (FM-809–811) | Geen verplichte account/MFA in productie (ADR 0030 niet afgedwongen) | F1-02, F1-03 |
| G-S2 | Vergrendeling koppelt niet aan sessiestatus (FM-813) | Kluis blijft open na sessieverlies | F1-04 |
| G-S3 | Kluis alleen in testbuild | Productie zonder versleuteling | F1-14 |
| G-S4 | Afmelden uitgeschakeld | Gebruiker kan niet veilig uitloggen | F1-06 |
| G-S5 | Accountverwijdering/export/herstelcode onduidelijk in `main` (FM-817) | Privacy-verplichting (ADR 0019/0029) | F1-07 |
| G-S6 | Live isolatie (P-5), P-4, P-2 hersteltest niet bewezen | Releasepoorten dicht | F1-10–F1-12 |

## 8. Ontbrekende tests

| ID | Gap | Taken |
|---|---|---|
| G-T1 | Geen E2E-keten login → TOTP → kluis → vergrendeling | F1-08 |
| G-T2 | Geen WebKit/Firefox, geen iOS/Android | F13-05, F13-01 |
| G-T3 | Sync-prestatie/limieten niet gemeten | F2-08 |
| G-T4 | Mogelijk flaky `vault/session.test.ts:33` | F0-07 |
| G-T5 | E2E-telling niet gereconcilieerd (86 vs 144) | F0-05 |

## 9. Technische schulden

| ID | Schuld | Taken |
|---|---|---|
| G-TD1 | STATUS.md en DATA_OWNERSHIP.md verouderd | F0-05, F0-06 |
| G-TD2 | Legacy workspaces in `build:all` | F3-12 |
| G-TD3 | 117 remote branches | F0-08 |
| G-TD4 | Cloudflare-previewbuilds falen op PR-branches | F0-09 |
| G-TD5 | Branch protection niet geverifieerd | F0-04 |

## 10. Geblokkeerde onderdelen

| ID | Onderdeel | Blokkade | Taken |
|---|---|---|---|
| G-B1 | Wealth (FM-306) | Scope-ADR (geen portefeuilleadministratie, K-B) | F7-05, F7-06 |
| G-B2 | Productie-auth en live sync (FM-820) | Goedkeuring Kees, P-6 | F1-13, F2-11, F2-12 |
| G-B3 | P-4 (FM-821) | Herbeoordeling na ADR 0032 | F1-10 |
| G-B4 | Echte Notion-import (FM-825) | P-6 + alle poorten + toestemming | F14-04, F14-05 |
| G-B5 | G-SPORT-overdracht (FM-822) | Afzonderlijke goedkeuring; Sport blijft in Samen Thuis | F8-02 |

## 11. Onderdelen die eerst moeten worden herontworpen

| ID | Onderdeel | Reden | Taken |
|---|---|---|---|
| G-R1 | App-structuur (één origin → zelfstandige apps) | Botst met ADR 0020/0005; spikes en nieuwe ADR | F3-01–F3-04 |
| G-R2 | Home-datacontracten | Botst met ADR 0020 § 2 | F4-02 |
| G-R3 | Sport/Kracht/Duur in PE | Botst met ADR 0002/G-SPORT | F8-02 |
| G-R4 | Health & Fitness verspreid over 3 apps | Eén app volgens visie | F8-07 |
| G-R5 | Finance: Financial Goals en Wealth-scope | Eigenaarschap | F7-04, F7-05 |
