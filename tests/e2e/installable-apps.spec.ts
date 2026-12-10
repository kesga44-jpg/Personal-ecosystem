import { expect, test } from '@playwright/test';

/** ADR 0033: each app has its own web app manifest on the same origin. */
const base = 'http://127.0.0.1:4177';
const routes = [
  ['/', 'personal-ecosystem', 'Personal Ecosystem', '/', '/'],
  ['/back-up', 'personal-ecosystem', 'Personal Ecosystem', '/', '/'],
  ['/groei', 'groei', 'Groei', '/groei/', '/groei/'],
  ['/kennis', 'kennis', 'Kennis & Ontwikkeling', '/kennis/', '/kennis/'],
  ['/financien', 'financien', 'Financiën', '/financien/', '/financien/'],
  ['/voeding', 'voeding', 'Voeding', '/voeding/', '/voeding/'],
  ['/sport', 'sport', 'Sport', '/sport/', '/sport/'],
  ['/kracht', 'kracht', 'Kracht', '/kracht/', '/kracht/'],
  ['/duur', 'duur', 'Duur', '/duur/', '/duur/'],
  ['/quest', 'sidequest', 'SIDEQUEST', '/quest/', '/quest/'],
  ['/lichaam/dagboek', 'lichaam-dagboek', 'Lichaam & Dagboek', '/lichaam/', '/lichaam/']
] as const;

for (const [route, appId, name, startUrl, scope] of routes) {
  test(`${route} biedt het manifest van ${name}`, async ({ page }) => {
    await page.goto(`${base}${route}`);
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', `/manifests/${appId}.webmanifest`);
    const response = await page.request.get(`${base}/manifests/${appId}.webmanifest`);
    expect(response.status()).toBe(200);
    const manifest = await response.json() as { name: string; start_url: string; scope: string; display: string; id: string; icons: { src: string }[] };
    expect(manifest).toMatchObject({ name, start_url: startUrl, scope, display: 'standalone' });
    const icon = await page.request.get(`${base}${manifest.icons[0]!.src}`);
    expect(icon.status()).toBe(200);
    expect(await icon.text()).toContain('<svg');
  });
}

test('de apps wisselen alleen van manifest, niet van origin (dezelfde opslag en hetzelfde account)', async ({ page }) => {
  await page.goto(`${base}/groei`);
  const manifests = new Set<string>();
  manifests.add((await page.locator('link[rel="manifest"]').getAttribute('href'))!);
  await page.goto(`${base}/`);
  manifests.add((await page.locator('link[rel="manifest"]').getAttribute('href'))!);
  expect(manifests.size).toBe(2);
  expect(await page.evaluate(() => window.location.origin)).toBe(base);
});

test('elke app heeft een eigen startpagina met het eigen manifest in de HTML, ook zonder JavaScript', async ({ request }) => {
  for (const [route, appId, name] of routes) {
    if (route === '/' || route === '/back-up' || route === '/lichaam/dagboek') continue;
    const response = await request.get(`${base}${route}/`);
    expect(response.status(), route).toBe(200);
    const html = await response.text();
    expect(html, route).toContain(`<link rel="manifest" href="/manifests/${appId}.webmanifest" />`);
    expect(html, route).toContain(`<title>${name.replace('&', '&amp;')}</title>`);
  }
});

test('elke app heeft een eigen service worker met eigen scope en cache-id', async ({ request }) => {
  for (const [route, appId] of routes) {
    if (route === '/' || route === '/back-up' || route === '/lichaam/dagboek') continue;
    const response = await request.get(`${base}${route}/sw.js`);
    expect(response.status(), route).toBe(200);
    const source = await response.text();
    expect(source, route).toContain(`pe-${appId}`);
    expect(source, route).toContain(`${route}/index.html`);
  }
  expect((await request.get(`${base}/sw.js`)).status()).toBe(200);
});
