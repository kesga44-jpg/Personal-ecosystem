# Stroomdiagrammen (fase 2)

Gebruikersstromen uit [PROJECT_DESIGN.md](../PROJECT_DESIGN.md) § 10. De diagrammen zijn Mermaid en worden op GitHub gerenderd.

## 1. Dashboard → app → terug

```mermaid
flowchart TD
  A[Dashboard /] --> B[Kies app-tegel]
  B --> C[Navigeer naar eigen pad, bijv. /groei]
  C --> D[Startscherm van de app met eigen schil en navigatie]
  D --> E[Werken binnen de app]
  E -->|Browser-terug| F[Vorig scherm in dezelfde app]
  E -->|Naar Dashboard| A
  F --> E
```

## 2. App installeren en starten

```mermaid
flowchart TD
  A[Open app in browser] --> B{Installeerbaar?}
  B -->|Ja| C[Knop Installeer app]
  B -->|Nee| Z[Blijft gewone webapp]
  C --> D[Browser toont installatieprompt]
  D -->|Akkoord| E[Icoon met eigen naam en kleur]
  D -->|Annuleren| Z
  E --> F[Start geïnstalleerde app op start_url]
  F --> G[Startscherm; navigatie binnen scope]
  G -->|Link buiten scope| H[Opent in browser of andere app]
```

## 3. Item toevoegen

```mermaid
flowchart TD
  A[Lijst] -->|Leeg| B[EmptyState met primaire actie]
  A -->|Niet leeg| C[Knop Nieuw]
  B --> D[Formulier]
  C --> D
  D --> E[Invullen; concept wordt bewaard]
  E --> F{Valideren}
  F -->|Fout| G[Foutmelding bij veld en samenvatting]
  G --> E
  F -->|Geldig| H[Opslaan in lokale opslag]
  H -->|Mislukt| I[ErrorBanner; invoer blijft bewaard]
  I --> E
  H -->|Gelukt| J[Toast Opgeslagen]
  J --> K[Terug naar lijst met nieuw item]
```

## 4. Verwijderen

```mermaid
flowchart TD
  A[Item of detail] --> B[Verwijderen]
  B --> C[ConfirmAction: noemt wat verloren gaat]
  C -->|Annuleren| A
  C -->|Bevestigen| D[Verwijder uit lokale opslag]
  D -->|Mislukt| E[ErrorBanner; item blijft]
  D -->|Gelukt| F[Toast; terug naar lijst]
  F --> G[Herstel alleen via back-up]
```

## 5. Back-up maken en herstellen (Dashboard)

```mermaid
flowchart TD
  A[Dashboard → Back-up] --> B{Actie}
  B -->|Back-up maken| C[Verzamel alle modules]
  C --> D[Exportbestand met controlegetal]
  D --> E[Download; laatste back-up bijgewerkt]
  B -->|Herstellen| F[Kies bestand]
  F --> G{Valideren formaat en controlegetal}
  G -->|Ongeldig| H[Foutmelding; niets gewijzigd]
  G -->|Geldig| I[ConfirmAction: huidige gegevens worden vervangen]
  I -->|Annuleren| A
  I -->|Bevestigen| J[Herstelcoördinator: vergrendeling en momentopname]
  J -->|Fout of onderbreking| K[Alles terugzetten; foutmelding]
  J -->|Gelukt| L[Teruglezen en bevestigen]
  L --> M[Succesmelding]
```

## 6. Training registreren (Kracht) en doorwerken

```mermaid
flowchart TD
  A[Kracht → Training] --> B[Kies schema of lege training]
  B --> C[Registreer sets: gewicht en herhalingen]
  C --> D[Training afronden]
  D --> E[Opslaan in Kracht-database]
  E --> F[Records bijwerken]
  E -. leescontract trainingsdagen .-> G[Sport toont activiteit]
  E -. leescontract, alleen als gekoppeld .-> H[SIDEQUEST: voortgang quest]
```

De stippellijnen zijn leescontracten; Kracht schrijft nooit in de database van Sport of SIDEQUEST.

## 7. Notion-importprofiel (alleen droogloop tot P-6)

```mermaid
flowchart TD
  A[Dashboard → Notion-import] --> B[Kies export van de eigenaar]
  B --> C[Herkenning en mapping]
  C --> D[Importprofiel bewerken]
  D --> E[Droogloop: rapport en afwijkingen]
  E --> F{Akkoord?}
  F -->|Nee| D
  F -->|Ja| G[Schrijven geblokkeerd tot P-6 en expliciet akkoord]
  G -->|Poort bereikt| H[Import door eigenaar in de app]
```
