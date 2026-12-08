# ADR 0032 — Eigen PE-account en Supabase-project

- **Status:** keuze eigenaar 2026-12-08; uitvoering en verificatie vóór livegang nog open.
- **Besluit-ID:** B-35
- **Herziet:** de gedeelde PE/Samen Thuis-inlog en projectaanname in ADR 0021 en ADR 0030.
- **Laat ongewijzigd:** verplichte TOTP, eind-tot-eind-versleuteling, herstelcode, bestaande verwijdergrenzen en afzonderlijke toestemming voor productiewijzigingen.

## Context en keuze

De eigenaar heeft aangegeven dat Personal Ecosystem een afzonderlijk Supabase-account en -project gebruikt: PE `jcmmycxnzetscnexsoly`; Samen Thuis gebruikt `vwfuetxgapzfivydzhxc`. De eerdere architectuur ging uit van één gedeeld project en één Auth-identiteit. Op 2026-12-08 kiest de eigenaar voor een **eigen PE-appaccount, los van Samen Thuis**.

Supabase Auth is per project: een bestaand Samen Thuis-appaccount wordt niet automatisch een PE-account en een PE-login is geen gedeelde sessie. Dezelfde e-mail kan voor beide worden gebruikt, maar de accounts en wachtwoorden zijn afzonderlijk. Dit besluit vraagt geen inzage in e-mailadressen, wachtwoorden, sleutels of persoonsgegevens.

De bestaande lokale app blijft werken zoals nu tot P-6 en een afzonderlijke livegangvrijgave. Er wordt niets automatisch aangemaakt, gekoppeld, gemigreerd of verwijderd in de bestaande projecten. De huidige PE-app heeft nog geen productie-Auth- of synctransport.

## Poorten en bewijs

- **P-2:** de eigenaar identificeert de database achter de geslaagde back-up als het PE-project. De CI-hersteltest is geen volledig Supabase-herstel; Storage en de handmatige hersteltest met de eigenaarsleutel blijven open. Zie [P-2](../backups/P-2_STAPPENPLAN.md).
- **P-4:** de oude ISO-17-maatregel was ontworpen voor gedeelde Auth. Door afzonderlijke projecten moet de toepasbaarheid opnieuw worden beoordeeld; deze poort is niet automatisch gesloten. Verifieer vóór livegang de werkelijke projectgrenzen, configuratie en tokenwerking in beide richtingen met een afzonderlijk goedgekeurd [testplan](../accounts/P-4_ISOLATIE_TESTPLAN.md). Een wijziging in Samen Thuis vereist afzonderlijk akkoord.
- **P-5:** `pe` bestaat al in het PE-project. Catalogus-, functie- en rechtencontroles en lokale tests zijn uitgevoerd; live API-isolatie en overige productievoorwaarden zijn niet bewezen. De migratie niet opnieuw uitvoeren. Zie [P-5](../accounts/P-5_UITVOERING.md).
- **P-6:** ontwerp en implementeer PE-Auth, TOTP en synchronisatie tegen het eigen project; test eerst lokaal met synthetische gegevens. Productieconfiguratie, het blootstellen van `pe`, live testen en livegang vereisen afzonderlijke toestemming.

## Verwijderen

Het bestaande besluit blijft gelden: de PE-verwijderactie wist de PE-kluis en PE-records, maar verwijdert de Auth-login niet. Dat verandert niet automatisch doordat PE een eigen Auth-project krijgt. Samen Thuis en Coach blijven buiten bereik; een eventuele functie om ook de PE-login te verwijderen vergt een apart besluit en ontwerp.

## Grenzen

Projectsplitsing op zichzelf bewijst geen tokenisolatie of veilige configuratie. De historische verwijzingen naar “project A”, gedeelde Auth en dezelfde login in oudere documenten moeten in het licht van dit besluit worden gelezen. Er is geen wijziging aan Samen Thuis, Coach, productie-instellingen of bestaande gebruikers goedgekeurd.
