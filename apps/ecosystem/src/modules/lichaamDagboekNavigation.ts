import type { NavigationItem } from '@ecosystem/ui';

/**
 * Lichaam & Dagboek is één app (ontwerp § 6) met twee modules en twee lokale databases. Beide modules
 * tonen dezelfde hoofdnavigatie; de andere module is een gewone link met paginanavigatie.
 */
export function lichaamDagboekNavigation(current: 'lichaam' | 'dagboek'): NavigationItem[] {
  const inLichaam = current === 'lichaam';
  return [
    inLichaam ? { to: '/', label: 'Vandaag', icon: '⌂' } : { to: '/lichaam', href: '/lichaam', label: 'Vandaag', icon: '⌂' },
    inLichaam ? { to: '/geschiedenis', label: 'Metingen', icon: '☰' } : { to: '/lichaam/geschiedenis', href: '/lichaam/geschiedenis', label: 'Metingen', icon: '☰' },
    inLichaam ? { to: '/dagboek', href: '/lichaam/dagboek', label: 'Dagboek', icon: '✎' } : { to: '/', label: 'Dagboek', icon: '✎' },
    inLichaam ? { to: '/instellingen', label: 'Profiel', icon: '♥' } : { to: '/lichaam/instellingen', href: '/lichaam/instellingen', label: 'Profiel', icon: '♥' }
  ];
}
