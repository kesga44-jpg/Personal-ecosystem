import type { ModuleId } from './modules';

/**
 * Personal Ecosystem als tien zelfstandige apps op één origin (ADR 0033).
 *
 * Dezelfde gegevens, dezelfde service worker en hetzelfde account (ADR 0030). Elke app krijgt een eigen
 * web-app-manifest met `id`, naam, kleur, start-URL en een `scope` gelijk aan het eigen pad; alleen het
 * dashboard heeft scope `/`. Padscope isoleert geen gegevens; dat blijft conventie en tests (ADR 0033 § 4).
 */
export type InstallableAppId = 'personal-ecosystem' | 'groei' | 'kennis' | 'financien' | 'voeding' | 'sport' | 'kracht' | 'duur' | 'sidequest' | 'lichaam-dagboek';

export interface InstallableApp {
  id: InstallableAppId;
  name: string;
  shortName: string;
  description: string;
  startPath: string;
  modules: readonly ModuleId[];
  color: string;
  /** Eén of twee tekens op het icoon. */
  glyph: string;
}

export const installableApps: readonly InstallableApp[] = [
  { id: 'personal-ecosystem', name: 'Personal Ecosystem', shortName: 'Ecosystem', description: 'Dashboard met de samenvatting van al je apps, herinneringen en back-up.', startPath: '/', modules: ['dashboard', 'backup'], color: '#397d71', glyph: 'PE' },
  { id: 'groei', name: 'Groei', shortName: 'Groei', description: 'Doelen, gewoontes, acties, vaardigheden en evaluaties.', startPath: '/groei', modules: ['groei'], color: '#5b5bd6', glyph: 'G' },
  { id: 'kennis', name: 'Kennis & Ontwikkeling', shortName: 'Kennis', description: 'Bronnen, highlights, inzichten en je leerprogramma.', startPath: '/kennis', modules: ['kennis'], color: '#3a6ea5', glyph: 'K' },
  { id: 'financien', name: 'Financiën', shortName: 'Financiën', description: 'Money Manual, budgetten, spaarpotten, rapportages en je beleggingsplan.', startPath: '/financien', modules: ['financien'], color: '#2f7d32', glyph: '€' },
  { id: 'voeding', name: 'Voeding', shortName: 'Voeding', description: 'Wat je eet, recepten en je persoonlijke maaltijdplanning.', startPath: '/voeding', modules: ['voeding'], color: '#c2571a', glyph: 'V' },
  { id: 'sport', name: 'Sport', shortName: 'Sport', description: 'Je sportactiviteiten en trainingsplanning.', startPath: '/sport', modules: ['sport'], color: '#1d6fb8', glyph: 'S' },
  { id: 'kracht', name: 'Kracht', shortName: 'Kracht', description: 'Krachttraining, oefeningen, schema\'s en records.', startPath: '/kracht', modules: ['kracht'], color: '#8a4b12', glyph: 'Kr' },
  { id: 'duur', name: 'Duur', shortName: 'Duur', description: 'Duurtrainingen met FIT-, TCX- en GPX-import en analyse.', startPath: '/duur', modules: ['duur'], color: '#0b7a8f', glyph: 'D' },
  { id: 'sidequest', name: 'SIDEQUEST', shortName: 'SIDEQUEST', description: 'Quests en beloningen; doelen en gewoontes staan in Groei.', startPath: '/quest', modules: ['quest'], color: '#a3329b', glyph: '✦' },
  { id: 'lichaam-dagboek', name: 'Lichaam & Dagboek', shortName: 'Lichaam', description: 'Je lichaam, gezondheid, stemming en dagboek.', startPath: '/lichaam', modules: ['lichaam', 'dagboek'], color: '#b3364b', glyph: 'L' }
];

export function installableAppFor(module: ModuleId): InstallableApp {
  return installableApps.find((app) => app.modules.includes(module)) ?? installableApps[0]!;
}

/** Scope van de app: eigen pad, of `/` voor het dashboard. */
export const appScope = (app: InstallableApp) => (app.startPath === '/' ? '/' : `${app.startPath}/`);
export const manifestPath = (app: InstallableApp) => `/manifests/${app.id}.webmanifest`;
export const iconPath = (app: InstallableApp) => `/icons/${app.id}.svg`;
export type PngIconKind = '192' | '512' | 'maskable-512';
/** PNG-iconen (nodig voor installatie op Chrome en iOS); gegenereerd met `npm run icons`, vast ingecheckt. */
export const pngIconPath = (app: InstallableApp, kind: PngIconKind) => `/icons/${app.id}-${kind}.png`;

/** Eigen startpagina per app: manifest, themakleur, icoon en titel staan al in de HTML (ook zonder uitgevoerde JavaScript, bv. bij installatie op iOS). */
export function appHtml(template: string, app: InstallableApp): string {
  const swap = (html: string, pattern: RegExp, replacement: string) => {
    if (!pattern.test(html)) throw new Error(`Sjabloon mist ${pattern}`);
    return html.replace(pattern, replacement);
  };
  let html = swap(template, /(<link rel="manifest" href=")[^"]*(")/, `$1${manifestPath(app)}$2`);
  html = swap(html, /(<meta name="theme-color" content=")[^"]*(")/, `$1${app.color}$2`);
  html = swap(html, /(<link rel="apple-touch-icon" href=")[^"]*(")/, `$1${pngIconPath(app, '192')}$2`);
  return swap(html, /<title>[^<]*<\/title>/, `<title>${app.name.replace('&', '&amp;')}</title>`);
}

export function webManifest(app: InstallableApp): Record<string, unknown> {
  return {
    id: appScope(app),
    name: app.name,
    short_name: app.shortName,
    description: app.description,
    lang: 'nl',
    start_url: appScope(app),
    scope: appScope(app),
    display: 'standalone',
    theme_color: app.color,
    background_color: '#f4f6f7',
    icons: [
      { src: iconPath(app), sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: pngIconPath(app, '192'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: pngIconPath(app, '512'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: pngIconPath(app, 'maskable-512'), sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };
}

const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** `maskable`: vol vlak zonder afronding en een kleiner symbool binnen de veilige zone (80%). */
export function appIconSvg(app: InstallableApp, maskable = false): string {
  const size = (app.glyph.length > 1 ? 24 : 32) * (maskable ? 0.7 : 1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64"${maskable ? '' : ' rx="18"'} fill="${app.color}"/>` +
    `<text x="32" y="33" fill="#fff" font-family="system-ui, sans-serif" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central">${escapeXml(app.glyph)}</text></svg>\n`;
}
