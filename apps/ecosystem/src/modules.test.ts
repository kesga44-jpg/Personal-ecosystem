import { describe, expect, it } from 'vitest';
import { moduleForPath, moduleLinksFor, moduleUrl } from './modules';

describe('moduleForPath', () => {
  it('koppelt paden aan de juiste module', () => {
    expect(moduleForPath('/')).toBe('dashboard');
    expect(moduleForPath('/instellingen')).toBe('dashboard');
    expect(moduleForPath('/apps/sportapp')).toBe('dashboard');
    expect(moduleForPath('/sport')).toBe('sport');
    expect(moduleForPath('/sport/activiteiten')).toBe('sport');
    expect(moduleForPath('/quest')).toBe('quest');
    expect(moduleForPath('/quest/gewoontes')).toBe('quest');
    expect(moduleForPath('/lichaam')).toBe('lichaam');
    expect(moduleForPath('/lichaam/invoeren')).toBe('lichaam');
    expect(moduleForPath('/lichaam/dagboek/archief')).toBe('dagboek');
    expect(moduleForPath('/lichaam/dagboeken')).toBe('lichaam');
    expect(moduleForPath('/voeding/toevoegen')).toBe('voeding');
    expect(moduleForPath('/kracht/training')).toBe('kracht');
    expect(moduleForPath('/duur/activiteit/x')).toBe('duur');
    expect(moduleForPath('/krachtig')).toBe('dashboard');
    expect(moduleForPath('/back-up')).toBe('backup');
    expect(moduleForPath('/sporten')).toBe('dashboard');
    expect(moduleForPath('/groei')).toBe('groei');
  });

  it('verwart geen paden die alleen met dezelfde letters beginnen', () => {
    expect(moduleForPath('/sporten')).toBe('dashboard');
    expect(moduleForPath('/questions')).toBe('dashboard');
  });
});

describe('moduleLinksFor', () => {
  it('het dashboard toont alle apps en markeert alleen zichzelf', () => {
    const links = moduleLinksFor('dashboard');
    expect(links.map((link) => link.href)).toEqual(['/', '/groei/', '/kennis/', '/financien/', '/sport/', '/kracht/', '/duur/', '/quest/', '/lichaam/', '/voeding/', '/back-up']);
    expect(links.filter((link) => link.active).map((link) => link.href)).toEqual(['/']);
  });

  it('een andere app toont alleen de link terug naar het dashboard', () => {
    for (const id of ['sport', 'kracht', 'groei', 'quest', 'dagboek'] as const) {
      expect(moduleLinksFor(id).map((link) => link.href), id).toEqual(['/']);
    }
  });

  it('bouwt module-adressen op dezelfde origin', () => {
    expect(moduleUrl('sport', 'https://pe-hub.kesga44.workers.dev')).toBe('https://pe-hub.kesga44.workers.dev/sport');
    expect(moduleUrl('quest', 'https://pe-hub.kesga44.workers.dev')).toBe('https://pe-hub.kesga44.workers.dev/quest');
  });
});
