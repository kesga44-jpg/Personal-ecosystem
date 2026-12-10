# Fase 3 — handmatige verificatie op apparaten

Doel: de openstaande punten uit [PROJECT_SPIKES_STANDALONE_PWA.md](PROJECT_SPIKES_STANDALONE_PWA.md) § 5 controleren op echte apparaten. Dit kan alleen de eigenaar doen. Gebruik alleen synthetische gegevens en een privé-omgeving; wijzig niets aan productie. Noteer per punt: apparaat, browserversie, resultaat (✅ / ❌) en opmerkingen.

Voorwaarde: de build staat op een HTTPS-URL (bijvoorbeeld een lokale tunnel of een preview) die je zelf beheert.

| # | Controle | Verwacht | Resultaat |
|---|---|---|---|
| 1 | Open `/groei/` in Chrome (Android of desktop) en installeer | Installatie wordt aangeboden; app opent standalone met Groei-naam en -icoon | |
| 2 | Installeer daarna `/kracht/` | Tweede, aparte app met eigen icoon; Groei blijft staan | |
| 3 | Open beide geïnstalleerde apps | Eigen scope: een link naar een andere app opent buiten het app-venster of in die app | |
| 4 | Safari iOS: "Zet op beginscherm" bij `/sport/` | Naam Sport, juist icoon (apple-touch-icon), opent zonder Safari-balk | |
| 5 | Voeg op iOS ook `/duur/` toe | Aparte tweede app | |
| 6 | Voeg op iOS gegevens toe in Sport (synthetisch), open dan Duur en terug | Gegevens blijven bewaard; noteer of ze ook in de geïnstalleerde app zichtbaar zijn of apart staan | |
| 7 | Vliegtuigmodus aan, open elke geïnstalleerde app | Start offline na eerste bezoek | |
| 8 | Chrome DevTools → Application → Service Workers | Per app één service worker met scope `/<app>/`; dashboard `/` | |
| 9 | Twee geïnstalleerde apps open: sla een record op in de ene, kijk in de andere (zelfde database) | Gedrag genoteerd; geen gegevensverlies | |
| 10 | Edge (desktop): installeer `/financien/` | Zelfde gedrag als Chrome | |
| 11 | Kluisbuild (alleen testomgeving): ontgrendel in app A, open app B | Noteer of opnieuw ontgrendeld moet worden | |

Uitkomsten die afwijken van ADR 0033 gaan als bevinding naar Kees; een architectuurwijziging vraagt een nieuw besluit (geen stilzwijgende aanpassing).
