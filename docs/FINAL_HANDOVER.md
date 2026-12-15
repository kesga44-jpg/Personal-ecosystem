# Technische overdracht — december 2026

## Bevestigd
- MASTERY #311 gemerged; main commit a107956a3a692fc52b2aecc2f653a7e75e86790d, CI run 49379924034 success.
- Cloudflare build 5ae73d47-c853-4292-88be-786a34f669fd success; commitkoppeling niet afzonderlijk vastgesteld.
- CONNECTION, INTELLIGENCE, INTEGRATION, AUTOPILOT en MASTERY: 47 vervangen PR's gesloten.
- Eén productie-Worker pe-hub; 50 opgehaalde historische previewconfiguraties gecontroleerd met auto_build uit.
- 114 branches aangetroffen binnen negen projectprefixen. Niet verwijderd: connector ondersteunt geen branchverwijdering; squash-mergehistorie vereist inhoudelijke verificatie.

## Open acceptatie
- Zie [apparaatmatrix](MASTERY_DEVICE_ACCEPTANCE.md). Fysieke iPhone/iPad/desktop-tests en prestatiemetingen zijn niet uitgevoerd.
- Test alleen niet-destructieve navigatie op productie; gebruik geïsoleerde HTTPS-omgeving en synthetische gegevens voor herstel, syncconflicten en benchmarks.
- Apple Health/Fitdays: haalbaarheid, geen werkende import bevestigd. Polar: exportinstructies, echte bestanden nog te valideren.
- Gelekt-wachtwoordcontrole blijft een bekende waarschuwing; geen betaald abonnement geactiveerd.
- Live headers, volledige privacy-audit en representatieve gevulde workflows blijven afzonderlijke acceptatiepunten.

## Onderhoud
Behoud main en productiebuild. Verwijder historische branches alleen na verificatie van behouden wijzigingen. Geen nieuwe projecten of productiegegevens wijzigen zonder akkoord. Werk bij concrete defecten met kleine PR's, regressietests en groene CI. Geen volledige productacceptatie claimen voordat de open controles zijn uitgevoerd.

## Aanvulling na #313 en #314

De eerdere releasegegevens hierboven beschrijven de situatie bij #311. Daarna zijn #313 en #314 opgenomen in main (23c527c). Bij een geldige, geverifieerde accountsessie kan de kluis binnen het inactiviteitsvenster opnieuw openen. De niet-exporteerbare sleutel staat in IndexedDB en is gekoppeld aan gebruiker, sessie en kluisrecord. Handmatig vergrendelen en afmelden moeten herstel blokkeren. De controle op AAL2 blijft van kracht.

Test twee gelijktijdige tabbladen, heropenen binnen en buiten de tijdslimiet en afmelden op een gedeeld apparaat. Controleer apart of alle tien geïnstalleerde apps dezelfde opslag delen. Dat is op fysieke iOS-apparaten nog niet bevestigd. Coach en Samen Thuis blijven zelfstandig.
