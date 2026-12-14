# MAS-09 — Physical device acceptance

All results pending. Use an isolated HTTPS test environment and synthetic records only. Do not clear existing browser data or restore over real records. If no safe environment exists, defer destructive tests.

| Scenario | iPhone Safari / installed | iPad Safari / installed | Desktop Chrome / Edge |
|---|---|---|---|
| Login, unlock and module switch without unexpected lock | Pending | Pending | Pending |
| Install identity, icon, start URL and scope for each app | Pending | Pending | Pending |
| Back/forward, deep links, native anchors | Pending | Pending | Pending |
| Portrait, landscape, zoom, keyboard, safe areas | Pending | Pending | Pending |
| VoiceOver or keyboard focus and sorted table announcements | Pending | Pending | Pending |
| Offline reload after initial online load | Pending | Pending | Pending |
| Synthetic edit offline, reconnect, sync and conflict | Pending | Pending | Pending |
| Backup cancel, reselect same file, restore synthetic records | Pending | Pending | Pending |
| Dashboard load time and peak memory with representative synthetic dataset | Pending | Pending | Pending |
| Update prompt and reload without losing saved data | Pending | Pending | Pending |

Record device, OS/browser, commit/build, test dataset, expected/actual result and evidence. Measure dashboard before/after MAS-03 on the same device and dataset; repeat at least five times, report median and range, distinguish cold/warm runs. Do not record credentials or personal data in screenshots.

CI Chromium viewport coverage is not physical device acceptance. Production deployment, live sync and security verification remain separate gates. Owner approval required before declaring acceptance complete.
