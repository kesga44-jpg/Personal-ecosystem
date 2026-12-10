# PROJECT_ARCHITECTURE — fase 1: definitieve architectuur (voorstel)

Status: **voorstel, wacht op schriftelijke goedkeuring door Kees**. Besluit: [ADR 0033](adr/0033-zelfstandige-apps-op-een-origin.md). Bronnen: [PROJECT_AUDIT.md](PROJECT_AUDIT.md), [PROJECT_DATAMODEL_INVENTORY.md](PROJECT_DATAMODEL_INVENTORY.md), [PROJECT_SPIKES_STANDALONE_PWA.md](PROJECT_SPIKES_STANDALONE_PWA.md), [PROJECT_DEPENDENCIES.md](PROJECT_DEPENDENCIES.md).

## 1. App-register (voorstel)

Alle apps draaien op de Worker `pe-hub` (één origin), elk met eigen entrypoint, router-basename, schil, navigatie, startscherm en manifest met `scope` = pad.

| App | Pad | Modules / database | Opmerking |
|---|---|---|---|
| Personal Ecosystem (dashboard) | `/` | alleen samenvattingen via leescontracten; back-up | Verwijst naar de apps |
| Groei | `/groei` | `groei` · `personal-ecosystem-groei` | Deelt database met Kennis (ADR 0023 § 3) |
| Kennis & Ontwikkeling | `/kennis` | `kennis` · `personal-ecosystem-groei` | Incl. categorie Voetbal |
| Financiën | `/financien` | `financien` · `personal-ecosystem-financien` | Beleggingsplan = planning (K-B) |
| Voeding | `/voeding` | `voeding` · `personal-ecosystem-voeding` | K-D |
| Sport | `/sport` | `sport` · `personal-ecosystem-sport` | Legacy-workspace nog te migreren |
| Kracht | `/kracht` | `kracht` · `personal-ecosystem-kracht` | |
| Duur | `/duur` | `duur` · `personal-ecosystem-duur` | |
| SIDEQUEST | `/quest` | `quest` · `personal-ecosystem-sidequest` | Doelen en gewoontes komen uit Groei (K-A) |
| Lichaam & Dagboek | `/lichaam` | `lichaam`, `dagboek` · `-lichaam`, `-dagboek` | |

Afwijking van de huidige zeven installatie-identiteiten: Kennis, Kracht en Duur worden eigen apps, conform het masterplan. **Te bevestigen door Kees**; het alternatief is de huidige zeven te houden (Groei & Kennis en Sport met Kracht/Duur gebundeld).

## 2. Origin, URL en deployment

- Eén origin en één Worker `pe-hub`; SPA-fallback per entrypoint; Worker alleen voor `/api/*`.
- Geen wijziging van Cloudflare-productieconfiguratie in fase 1–5.
- Service worker per app met eigen cachenaam; geen gedeelde precache-botsing.

## 3. Gedeelde packages

| Package | Inhoud | Regel |
|---|---|---|
| `packages/core` | Domeintypes, leescontracten | Geen UI; geen IndexedDB-toegang buiten contracten |
| `packages/storage` | Opslaginterface, IndexedDB-implementatie, versleutelde variant, testadapter | Apps gebruiken alleen de interface |
| `packages/ui` | Design system, gedeelde componenten | Geen gegevenskoppelingen |

Regel: apps importeren niet uit elkaars `src`; dit wordt een architectuurtest (fase 3).

## 4. Datadomeinmatrix en eigenaarschap

| Domein | Eigenaar | Leest van (alleen via contract) |
|---|---|---|
| Doelen, gewoontes, acties, evaluaties | Groei | Kennis, Financiën (10/10), Voeding (bijdrage) |
| Bronnen, highlights, inzichten | Kennis | — |
| Transacties, budgetten, spaarpotten, plan | Financiën | — |
| Inname, recepten, planning | Voeding | — |
| Activiteiten | Sport | Duur, Kracht (samenvatting) |
| Krachttraining | Kracht | — |
| Duurtraining | Duur | — |
| Quests, XP, beloningen | SIDEQUEST | Groei (doelen/gewoontes), Sport (type/duur, standaard uit) |
| Metingen, profiel, dagboek | Lichaam & Dagboek | — |

Buiten scope en ongewijzigd: Samen Thuis, Coach, geen spelers- of teamgegevens, geen portefeuillegegevens (K-B), geen weekmenu of boodschappenlijsten (K-D). Geen automatische uitwisseling met Samen Thuis of Coach.

## 5. Opslag en lokale werking

- Opslaginterface in `packages/storage`; lokale implementatie IndexedDB (database per module), kleine waarden in localStorage.
- Apps werken volledig zonder account en zonder Supabase-verbinding; testen gebruiken de testadapter en synthetische data.
- Opslagmigraties per database, versie vastgelegd en getest (fase 3).

## 6. Account, kluis en synchronisatie

- Ongewijzigd uitgangspunt: eigen PE-account (ADR 0032), verplichte TOTP (ADR 0013/0030), kluis met wachtwoord en herstelcode (ADR 0021/0031), versiegecontroleerde sync met expliciete conflictoplossing.
- Account en sync zitten achter aparte interfaces; productieaansluiting pas na P-2, P-4, P-5 en P-6. Geen blokkade voor fase 3–5.
- Eén kluis en sessie op één origin; of een tweede geïnstalleerde app (nieuw venster) opnieuw moet ontgrendelen, staat als NEEDS VERIFICATION in de spike.

## 7. Koppelingen tussen apps

Alleen via leescontracten in `packages/core` met unit-tests, minimale velden en vermelding in `DATA_OWNERSHIP.md` (ADR 0020 § 2, ADR 0024). Bestaand: SIDEQUEST → Groei, Sport/Kracht/Duur → trainingsdagen, dashboardsamenvattingen.

## 8. Beveiliging, back-up, herstel, foutafhandeling

- Strikte CSP, geen inline scripts, geen `innerHTML`; eén-origin-risico (ADR 0020 G-1) blijft en wordt gemitigeerd met architectuurtests.
- Centrale back-up en herstelcoördinator ongewijzigd (ADR 0020 § 3); P-2 handmatig herstel blijft open.
- Foutafhandeling en logging gestructureerd in fase 3; geen gevoelige gegevens in logs.

## 9. Beoordeling bestaande ADR's

| ADR | Oordeel |
|---|---|
| 0005 | Blijft vervangen |
| 0020 | § 1 herzien door ADR 0033; § 2–5 actueel |
| 0023 | § 1 "geen tweede app" aangepast door ADR 0033; databasekeuzes actueel |
| 0024, 0026, 0027 | Actueel |
| 0013, 0017 | Actueel voor één origin; heropenen alleen bij optie B |
| 0021, 0030, 0031, 0032 | Actueel |
| Overige (0001–0004, 0006–0012, 0014–0016, 0018–0019, 0022, 0025, 0028–0029) | Niet inhoudelijk geraakt; volledige regel-voor-regelbeoordeling door Kees/ChatGPT bij F1-akkoord |

## 10. Open punten vóór akkoord

1. Bevestigen van de tien apps (§ 1) of de huidige zeven.
2. Verificatie van de browser-/iOS-aannames uit de spike § 5 in een prototype (fase 3, geen productiewijziging).
3. Schriftelijke goedkeuring van ADR 0033 en dit document door Kees.

## 11. Afhankelijkhedengrafiek

```
packages/core ← packages/storage ← apps/* (via interfaces)
packages/ui   ← apps/*
apps/dashboard → leescontracten (core) → samenvattingen
apps/<x> ✗ apps/<y>/src (verboden)
account/sync (P-6) ← storage-interface (geen terugwijzing naar fase 3–5)
```
