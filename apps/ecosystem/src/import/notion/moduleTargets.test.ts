import { describe, expect, it } from 'vitest';
import { scanExport } from './exportScan';
import { mapProfileDatabases, type TargetStores } from './groeiKennis';
import type { DatabaseProfile } from './profile';

async function preview(profile: DatabaseProfile, csv: string, stores: TargetStores = {}) {
  const { databases } = await scanExport([{
    path: `Synthetic ${'a'.repeat(32)}_all.csv`, size: csv.length, text: async () => csv
  }]);
  const [result] = await mapProfileDatabases([{ database: databases[0]!, profile }], '2026-12-01',
    stores, {}, '2026-12-01T10:00:00Z');
  return result!.rows;
}

describe('uitgebreide Notion-importdoelen', () => {
  it('controleert de voedingsbasis en voedingswaarden van producten', async () => {
    const rows = await preview({
      target: 'products', columns: { name: 'Naam', basis: 'Eenheid', kcal: 'Kcal', protein: 'Eiwit', carbs: 'KH', fat: 'Vet' },
      values: { basis: { Vloeistof: '100ml' } }
    }, 'Naam,Eenheid,Kcal,Eiwit,KH,Vet\nTestproduct,Vloeistof,30,1,7,0\nOngeldig,Vloeistof,100,50,50,50\n');
    expect(rows[0]!.record).toMatchObject({
      name: 'Testproduct', basis: '100ml', per100: { kcal: 30, protein: 1, carbs: 7, fat: 0 }
    });
    expect(rows[1]).toMatchObject({ status: 'overgeslagen', record: null });
  });

  it('gebruikt de bestaande validatie voor eigen oefeningen', async () => {
    const rows = await preview({
      target: 'exercises', columns: { name: 'Naam', category: 'Groep', equipment: 'Materiaal', kind: 'Meetwijze' },
      values: { category: { A: 'core' }, equipment: { B: 'band' }, kind: { C: 'tijd' } }
    }, 'Naam,Groep,Materiaal,Meetwijze\nTest,A,B,C\nOngeldig,A,B,X\n');
    expect(rows[0]!.record).toMatchObject({ name: 'Test', category: 'core', equipment: 'band', kind: 'tijd', source: 'eigen', wger: null });
    expect(rows[1]).toMatchObject({ status: 'overgeslagen', record: null });
  });

  it('behoudt tijdzone en meeteenheden voor Duur en weigert een tijd zonder zone', async () => {
    const rows = await preview({
      target: 'workouts', columns: { title: 'Naam', date: 'Datum', startedAt: 'Start', sport: 'Sport', durationSec: 'Duur', distanceM: 'Afstand' },
      values: { sport: { Test: 'hardlopen' } }
    }, 'Naam,Datum,Start,Sport,Duur,Afstand\nLoop,2026-11-30,2026-11-30T00:15:00+01:00,Test,90,120.5\nGeen zone,2026-11-30,2026-11-30T00:15:00,Test,90,120\n');
    expect(rows[0]!.record).toMatchObject({
      date: '2026-11-30', startedAt: '2026-11-30T00:15:00+01:00', durationSec: 90, distanceM: 120.5, hasTrack: false
    });
    expect(rows[1]).toMatchObject({ status: 'overgeslagen', record: null });
  });

  it('neemt een afgeronde quest alleen over met de oorspronkelijke afrondingstijd', async () => {
    const rows = await preview({
      target: 'quests', columns: { title: 'Naam', target: 'Doel', progress: 'Stand', createdAt: 'Gemaakt', completedAt: 'Klaar' }, values: {}
    }, 'Naam,Doel,Stand,Gemaakt,Klaar\nTest,3,3,2026-10-25T10:00Z,2026-11-02T10:00Z\nOnvolledig,3,3,2026-10-25T10:00Z,\n');
    expect(rows[0]!.record).toMatchObject({
      status: 'completed', createdAt: '2026-10-25T10:00Z', completedAt: '2026-11-02T10:00Z', rewardPoints: 0
    });
    expect(rows[1]).toMatchObject({ status: 'overgeslagen', record: null });
  });

  it('behoudt losse dankbaarheidsregels en blokkeert een bestaande dagboekdatum', async () => {
    const profile: DatabaseProfile = {
      target: 'entries', columns: { date: 'Dag', mood: 'Score', gratitude: 'Dankbaarheid' }, values: {}
    };
    const csv = 'Dag,Score,Dankbaarheid\n2026-11-30,4,"Voorbeeld, met komma\nTweede regel"\n';
    const rows = await preview(profile, csv);
    expect(rows[0]!.record).toMatchObject({
      id: '2026-11-30', gratitude: ['Voorbeeld, met komma', 'Tweede regel'], mood: 4
    });
    const [existing] = await preview(profile, csv, { entries: [{ id: '2026-11-30' }] });
    expect(existing).toMatchObject({ status: 'conflict', record: null });
  });

  it('blokkeert twee lichaamsregistraties op dezelfde datum en controleert bloeddrukvelden', async () => {
    const rows = await preview({
      target: 'days', columns: { date: 'Dag', sleepHours: 'Slaap', systolic: 'Boven', diastolic: 'Onder' }, values: {}
    }, 'Dag,Slaap,Boven,Onder\n2026-11-30,7.5,,\n2026-11-30,7,,\n2026-11-28,,120,\n2026-11-29,8,,\n');
    expect(rows.slice(0, 3).map(row => [row.status, row.record])).toEqual([
      ['conflict', null], ['conflict', null], ['overgeslagen', null]
    ]);
    expect(rows[3]!.record).toMatchObject({ id: '2026-11-29', sleepHours: 8 });
  });
});
