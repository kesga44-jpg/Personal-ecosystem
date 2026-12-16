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
