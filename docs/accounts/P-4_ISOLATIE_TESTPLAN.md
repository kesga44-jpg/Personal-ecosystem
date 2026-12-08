# P-4 — testplan voor afzonderlijke projecten

**Status:** voorstel; niets uitgevoerd en P-4 niet afgerond. Dit plan verleent geen toestemming voor een productietest of wijziging. PE heeft een eigen account en project volgens [ADR 0032](../adr/0032-eigen-pe-account-en-project.md). Het eerdere ISO-17-ontwerp ging uit van gedeelde Auth; de gevolgen voor andere apps die die Auth wel delen blijven afzonderlijk te beoordelen.

## Doel en grenzen

Toon vóór PE-livegang aan dat geldige PE-tokens geen toegang geven tot Samen Thuis en omgekeerd, ook niet via rechtstreeks aangeroepen API's, RPC's of Storage. Een leeg antwoord kan een RLS-filter zijn en is op zichzelf geen bewijs dat een buitenlands token wordt afgewezen. Lokale tests of verschillende projectnamen bewijzen de productiegrens niet.

Dit plan is eerst bedoeld voor een representatieve **niet-productieomgeving**. Voor een eventuele proef op beide productieprojecten is afzonderlijke toestemming nodig, ook voor tijdelijke synthetische accounts, MFA-factoren, canarygegevens, API-configuratie en opruimen. Wijzig Samen Thuis niet zonder afzonderlijk akkoord. Stel `pe` niet bloot aan de productie-API op basis van dit plan en voer de bestaande PE-migratie niet opnieuw uit.

## Voorbereiding vóór een proef

1. De eigenaar bevestigt per omgeving de twee verschillende projectreferenties, API- en Storage-endpoints en welke diensten en functies werkelijk bereikbaar zijn. Noteer geen verbindingsstrings of sleutelwaarden in het bewijs.
2. Inventariseer voor beide projecten de blootgestelde schema's, endpoints, `security definer`-RPC's, Storage-buckets en policies. Leg vast welke surfaces van de andere app onder de test vallen en welke niet bereikbaar of niet getest zijn. Een afgeschermd of ontbrekend endpoint bewijst geen isolatie van een endpoint dat later wordt aangezet.
3. Kies per getest project een gecontroleerde read-only canary met uitsluitend synthetische gegevens en een **positieve controle**: het eigen token kan de verwachte canary lezen. Gebruik voor Storage een expliciet privé testobject; gebruik voor RPC's alleen een specifiek beoordeelde read-only testfunctie zonder neveneffecten. Roep geen bestaande wijzigings- of verwijder-RPC's aan om toegang te testen.
4. Gebruik afzonderlijke synthetische accounts en sessies voor beide projecten. Voor PE is een aantoonbaar geldige `aal2`-sessie nodig; test waar relevant ook `aal1` en anoniem. Controleer elk token eerst bij de eigen Auth-dienst en controleer dat het nog niet is verlopen. Gebruik geen bestaande gebruikers of persoonsgegevens.
5. Maak vóór uitvoering een concreet uitvoer- en opruimscript of runbook met exacte endpoints, canary's, verwachte responsen en betrokken configuratiewijzigingen. Laat dat apart beoordelen. Test de werkwijze eerst niet-productief. Ontbreekt een veilige canary of positieve controle, stop dan; kies niet stilzwijgend een bestaand persoonlijk record.

Wachtwoorden, TOTP-geheimen, tokens, API-sleutels en response-inhoud met persoonsgegevens blijven op het apparaat van de uitvoerder. Zet ze niet in chat, issues, PR's, logs, screenshots of rapporten. Gebruik geen service-role-, database- of beheerderssleutel voor de API-proeven: die zou RLS kunnen omzeilen. Voorkom ook dat foutuitvoer of commandogeschiedenis geheimen vastlegt.

## Testmatrix

Gebruik steeds de normale publieke clientconfiguratie van het **doelproject**, met uitsluitend het aangegeven access token. Voer de positieve en negatieve controles dicht bij elkaar uit; verifieer bij een mislukte positieve controle eerst de omgeving in plaats van de negatieve controle groen te verklaren.

| Doel | Geldig token | Controle | Vereist |
|---|---|---|---|
| PE | PE `aal2` | Eigen canary's via elke afgesproken API-soort | Eigen canary bereikbaar; bevestigt dat de controle werkt |
| PE | Samen Thuis | Auth, PostgREST, elke afgesproken read-only RPC en privé Storage-object | Geen toegang; response en categorie vastleggen |
| Samen Thuis | Samen Thuis | Eigen canary's via elke afgesproken API-soort | Eigen canary bereikbaar; bevestigt dat de controle werkt |
| Samen Thuis | PE `aal2` | Auth, PostgREST, elke afgesproken read-only RPC en privé Storage-object | Geen toegang; response en categorie vastleggen |

Controleer daarnaast anonieme en ongeldige/verlopen tokens als negatieve controles, en PE `aal1` waar P-5 toegang met `aal2` vereist. Een netwerkfout, ontbrekend schema, ontbrekende functie, verkeerd endpoint, verlopen token of foutieve clientconfiguratie is **onbeslist**, geen geslaagde isolatietest. Een HTTP-succes met een lege lijst bewijst hoogstens dat deze canary niet zichtbaar was; onderzoek tokenvalidatie en autorisatie afzonderlijk en rapporteer geen algemene afwijzing.

Maak onderscheid tussen tokenafwijzing door Auth/API en een geaccepteerd token dat geen data ziet door RLS of Storage-policy. Controleer met de positieve canary en de eigen Auth-dienst welke situatie optreedt; meld beide expliciet. De proef toont uitsluitend de geteste configuratie, oppervlakken en momentopname aan, niet de veiligheid van alle toekomstige endpoints of alle niet-geteste RPC's.

## Stoppen, opruimen en bewijs

Stop bij onverwachte toegang, echte gegevens, onverklaarbare responses of ontbrekende positieve controles. Wijzig geen policies als snelle reparatie; meld alleen het testgeval en de foutcategorie zonder geheimen of responsegegevens. Testaccounts en canary's worden uitsluitend volgens het afzonderlijk goedgekeurde plan opgeruimd; bevestig die uitkomst zonder bestaande data of accounts aan te raken.

Het bewijs bevat datum, omgeving, gecontroleerde projectreferenties, versies/configuratie-identificatie, dekkingslijst, positieve en negatieve uitkomsten, onbesliste gevallen, opruimstatus en restrisico's. Geen tokens, persoonsgegevens of geheime waarden. P-4 blijft open totdat alle afgesproken surfaces zijn beoordeeld, uitkomsten en restrisico's zijn geaccepteerd en de eigenaar een besluit neemt over de toepasselijkheid van het oude ISO-17-ontwerp. P-5 en P-6 blijven aparte poorten.
