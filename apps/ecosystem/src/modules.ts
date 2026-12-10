import type { ModuleLink } from '@ecosystem/ui';

/** Modules van Personal Ecosystem op één origin (ADR 0020). */
export type ModuleId = 'dashboard' | 'groei' | 'kennis' | 'financien' | 'sport' | 'quest' | 'lichaam' | 'kracht' | 'duur' | 'voeding' | 'dagboek' | 'backup';

interface ModuleDefinition {
  id: ModuleId;
  path: string;
  label: string;
  icon: string;
}

export const modules: readonly ModuleDefinition[] = [
  { id: 'dashboard', path: '/', label: 'Dashboard', icon: '⌂' },
  { id: 'groei', path: '/groei', label: 'Groei', icon: '◎' },
  { id: 'kennis', path: '/kennis', label: 'Kennis', icon: '❒' },
  { id: 'financien', path: '/financien', label: 'Financiën', icon: '€' },
  { id: 'sport', path: '/sport', label: 'Sport', icon: '↗' },
  { id: 'kracht', path: '/kracht', label: 'Kracht', icon: '▲' },
  { id: 'duur', path: '/duur', label: 'Duur', icon: '〰' },
  { id: 'quest', path: '/quest', label: 'SIDEQUEST', icon: '✦' },
  { id: 'lichaam', path: '/lichaam', label: 'Lichaam', icon: '♥' },
  { id: 'voeding', path: '/voeding', label: 'Voeding', icon: '◔' },
  { id: 'dagboek', path: '/lichaam/dagboek', label: 'Dagboek', icon: '✎' },
  { id: 'backup', path: '/back-up', label: 'Back-up', icon: '⇩' }
];

function isUnder(pathname: string, base: string): boolean {
  if (base === '/') return pathname === '/';
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** Bepaalt welke module bij een pad hoort. Alles wat niet bij een andere module hoort, is het dashboard. */
export function moduleForPath(pathname: string): ModuleId {
  // Dagboek hoort bij de app Lichaam & Dagboek (`/lichaam/dagboek`); het langste passende pad wint.
  const matches = modules.filter((module) => module.id !== 'dashboard' && isUnder(pathname, module.path));
  matches.sort((a, b) => b.path.length - a.path.length);
  return matches[0]?.id ?? 'dashboard';
}

/** Het app-root eindigt op `/`, zodat het binnen de scope van de eigen service worker en manifest valt (`/groei/`). */
const outsideOwnScope: readonly ModuleId[] = ['dashboard', 'backup'];
function appRootHref(module: ModuleDefinition): string {
  return outsideOwnScope.includes(module.id) ? module.path : `${module.path}/`;
}

/**
 * Zelfstandige apps (ADR 0033): het dashboard is het startpunt en toont alle apps; een andere app toont
 * alleen de weg terug naar het dashboard, zodat hij niet als tabblad van één generieke app aanvoelt.
 */
export function moduleLinksFor(active: ModuleId): ModuleLink[] {
  // Dagboek is geen eigen app: het staat in Lichaam & Dagboek en heeft dus geen eigen tegel of link.
  const visible = active === 'dashboard' || active === 'backup' ? modules.filter((module) => module.id !== 'dagboek') : modules.filter((module) => module.id === 'dashboard');
  return visible.map((module) => ({
    href: appRootHref(module),
    label: module.label,
    icon: module.icon,
    active: module.id === active
  }));
}

export function moduleUrl(id: 'sport' | 'quest', origin: string): string {
  const module = modules.find((candidate) => candidate.id === id);
  return `${origin}${module?.path ?? '/'}`;
}
