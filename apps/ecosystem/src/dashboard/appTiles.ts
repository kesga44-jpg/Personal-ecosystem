import { appScope, installableApps, type InstallableApp } from '../installableApps';

/** Eén tegel per zelfstandige app op het dashboard (ADR 0033); het dashboard zelf is geen tegel. */
export interface AppTile {
  id: InstallableApp['id'];
  name: string;
  description: string;
  color: string;
  glyph: string;
  href: string;
}

export function appTiles(): AppTile[] {
  return installableApps
    .filter((app) => app.id !== 'personal-ecosystem')
    .map((app) => ({ id: app.id, name: app.name, description: app.description, color: app.color, glyph: app.glyph, href: appScope(app) }));
}
