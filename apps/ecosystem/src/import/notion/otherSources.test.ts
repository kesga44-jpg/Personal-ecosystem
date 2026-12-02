import { describe, expect, it } from 'vitest';
import { parseDecimal, Unreadable } from './convert';
import { scanExport, type ExportEntry } from './exportScan';
import { mapProfileDatabases } from './groeiKennis';
import { emptyProfiles, parseProfiles, type DatabaseProfile } from './profile';
import type { Lookups } from './targets';

// Synthetic example export only; no real Notion data, names or values.
const SPORT = 'e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5';
const KRACHT = 'f6f6f6f6f6f6f6f6f6f6f6f6f6f6f6f6';
const HABITS = 'a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7';
const exportedAt = '2026-12-02';
const importedAt = '2026-12-02T12:00:00.000Z';
const entry = (path: string, content: string): ExportEntry => ({ path, size: content.length, text: async () => content });

const lookups: Lookups = {
  exercises: [
    { id: 'basis:voorbeeld-squat', label: 'Voorbeeldsquat', kind: 'gewicht' },
    { id: 'basis:voorbeeld-plank', label: 'Voorbeeldplank', kind: 'tijd' }
  ],
  habits: [{ id: 'h-lezen', label: 'Lezen' }, { id: 'h-stretch', label: 'Stretchen' }]
};

async function database(id: string, csv: string) {
  const scan = await scanExport([entry(`E/Bron ${id}_all.csv`, csv)]);
  return scan.databases[0]!;
}

describe('getallen met decimalen', () => {
  it('accepteert alleen een punt als decimaalteken', () => {
    expect(parseDecimal('12.5', 0, 100)).toBe(12.5);
    expect(parseDecimal('', 0, 100)).toBeNull();
    expect(() => parseDecimal('12,5', 0, 100)).toThrow(Unreadable);
    expect(() => parseDecimal('1,500', 0, 10000)).toThrow(Unreadable);
    expect(() => parseDecimal('101', 0, 100)).toThrow(Unreadable);
  });
});

describe('Sport: activiteiten', () => {
  const profile: DatabaseProfile = {
    target: 'activities',
    columns: { date: 'Dag', type: 'Wat', durationMinutes: 'Minuten', distanceKm: 'Km', notes: 'Naam' },
    values: { type: { Rennen: 'run', Fietsen: 'bike' } }
  };

  it('zet een rij om naar een activiteit op die dag en slaat onleesbare rijen over', async () => {
    const csv = 'Naam,Dag,Wat,Minuten,Km\nOchtendloop,"November 3, 2026",Rennen,32,5.2\nRit,2026/11/04,Fietsen,60,"21,5"\nZonder duur,2026/11/05,Rennen,,\nRoeien,2026/11/06,Roeien,20,\n';
    const [result] = await mapProfileDatabases([{ database: await database(SPORT, csv), profile }], exportedAt, {}, {}, importedAt, lookups);
    expect(result!.rows.map((row) => row.status)).toEqual(['nieuw', 'overgeslagen', 'overgeslagen', 'overgeslagen']);
    expect(result!.rows[0]!.record).toMatchObject({
      startedAt: '2026-11-03T12:00:00.000Z', type: 'run', durationMinutes: 32, distanceKm: 5.2, notes: 'Ochtendloop'
    });
    expect(result!.rows[0]!.row.origin).toMatchObject({ source: 'notion', databaseId: SPORT, mapper: 'notion-sport-activities@1' });
    expect(result!.rows[1]!.reason).toContain('Afstand (km): getal niet leesbaar');
    expect(result!.rows[2]!.reason).toContain('Sportapp-back-up bevat ongeldige activiteitgegevens');
    expect(result!.rows[3]!.reason).toContain('Soort: waarde niet gekoppeld');
  });
});

describe('Kracht: trainingen', () => {
  const profile: DatabaseProfile = {
    target: 'sessions',
    columns: { name: 'Naam', date: 'Dag', exercise: 'Oefening', sets: 'Sets', reps: 'Herh', weightKg: 'Kg', seconds: 'Sec' },
    values: { exercise: { Squat: 'basis:voorbeeld-squat', Plank: 'basis:voorbeeld-plank', Weg: 'basis:bestaat-niet' } }
  };

  it('maakt per rij één training met één oefening en het juiste soort sets', async () => {
    const csv = 'Naam,Dag,Oefening,Sets,Herh,Kg,Sec\nBenen,2026/11/10,Squat,3,8,60.5,\nCore,2026/11/11,Plank,2,,,45\nOnbekend,2026/11/12,Lunge,1,10,,\nWeg,2026/11/13,Weg,1,10,,\n';
    const [result] = await mapProfileDatabases([{ database: await database(KRACHT, csv), profile }], exportedAt, {}, {}, importedAt, lookups);
    expect(result!.rows.map((row) => row.status)).toEqual(['nieuw', 'nieuw', 'overgeslagen', 'overgeslagen']);
    expect(result!.rows[0]!.record).toMatchObject({
      date: '2026-11-10', name: 'Benen', templateId: null,
      exercises: [{ exerciseId: 'basis:voorbeeld-squat', name: 'Voorbeeldsquat', kind: 'gewicht', sets: [
        { reps: 8, weightKg: 60.5, seconds: null }, { reps: 8, weightKg: 60.5, seconds: null }, { reps: 8, weightKg: 60.5, seconds: null }
      ] }]
    });
    expect(result!.rows[1]!.record).toMatchObject({ exercises: [{ kind: 'tijd', sets: [{ reps: null, seconds: 45 }, { reps: null, seconds: 45 }] }] });
    expect(result!.rows[2]!.reason).toContain('Oefening: waarde niet gekoppeld');
    expect(result!.rows[3]!.reason).toContain('Oefening: gekoppeld record bestaat niet meer');
  });
});

describe('Groei: afvinkingen uit een Habit Tracker', () => {
  const profile: DatabaseProfile = {
    target: 'habitChecks',
    columns: { date: 'Dag' },
    values: { habits: { Lezen: 'h-lezen', Rek: 'h-stretch' } }
  };
  const csv = 'Naam,Dag,Lezen,Rek,Overig\nMa,2026/11/02,Yes,Yes,Yes\nDi,2026/11/03,Yes,No,No\nWo,2026/11/04,No,No,Yes\nNogmaals ma,2026/11/02,Yes,No,No\n';

  it('elk vinkje wordt één afvinking; een tweede import maakt geen dubbelen; niets wordt verwijderd', async () => {
    const stores = { habitChecks: [{ id: 'h-lezen:2026-11-03' }] };
    const [result] = await mapProfileDatabases([{ database: await database(HABITS, csv), profile }], exportedAt, stores, {}, importedAt, lookups);
    expect(result!.rows.map((row) => [row.status, row.reason])).toEqual([
      ['nieuw', '2 nieuwe afvinking(en), 0 al aanwezig.'],
      ['ongewijzigd', 'Alle afvinkingen staan er al.'],
      ['overgeslagen', 'Geen afvinkingen in deze rij.'],
      ['fout', 'Dezelfde gewoonte en dag staan meer dan eens in de export.']
    ]);
    expect(result!.rows[0]!.record).toEqual({ checks: [
      { id: 'h-lezen:2026-11-02', habitId: 'h-lezen', date: '2026-11-02' },
      { id: 'h-stretch:2026-11-02', habitId: 'h-stretch', date: '2026-11-02' }
    ] });
  });

  it('een gekoppelde gewoonte die niet meer bestaat, slaat de rij over', async () => {
    const gone: DatabaseProfile = { ...profile, values: { habits: { Lezen: 'h-weg' } } };
    const [result] = await mapProfileDatabases([{ database: await database(HABITS, csv), profile: gone }], exportedAt, {}, {}, importedAt, lookups);
    expect(result!.rows[0]).toMatchObject({ status: 'overgeslagen', reason: 'Een gekoppelde gewoonte bestaat niet meer.' });
  });
});

describe('importprofiel met koppelingen aan bestaande records', () => {
  it('laat ID’s van oefeningen en gewoontes toe, maar geen onbekende velden', () => {
    const profiles = {
      ...emptyProfiles(),
      databases: {
        [KRACHT]: { target: 'sessions', columns: { name: 'Naam', date: 'Dag', exercise: 'Oefening' }, values: { exercise: { Squat: 'basis:x' } } },
        [HABITS]: { target: 'habitChecks', columns: { date: 'Dag' }, values: { habits: { Lezen: 'h-1' } } }
      }
    };
    expect(parseProfiles(JSON.parse(JSON.stringify(profiles)))).toEqual(profiles);
    expect(() => parseProfiles({ ...profiles, databases: { [HABITS]: { target: 'habitChecks', columns: {}, values: { date: { x: 'y' } } } } })).toThrow('onbekende waarde');
  });
});
