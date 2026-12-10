// Genereert de PNG-iconen per app uit appIconSvg() met Chromium (Playwright); geen Sharp (zie packages/build-check).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { appIconSvg, installableApps, pngIconPath } from '../../apps/ecosystem/src/installableApps.ts';

const out = new URL('../../apps/ecosystem/public', import.meta.url).pathname;
mkdirSync(`${out}/icons`, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
const kinds = [['192', 192, false], ['512', 512, false], ['maskable-512', 512, true]];
for (const app of installableApps) {
  for (const [kind, size, maskable] of kinds) {
    await page.setViewportSize({ width: size, height: size });
    const svg = appIconSvg(app, maskable).replace('<svg ', `<svg width="${size}" height="${size}" `);
    await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
    writeFileSync(`${out}${pngIconPath(app, kind)}`, await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }));
  }
}
await browser.close();
console.log(`${installableApps.length * kinds.length} iconen geschreven`);
