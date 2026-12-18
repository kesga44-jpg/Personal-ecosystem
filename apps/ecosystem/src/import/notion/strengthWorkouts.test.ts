import { describe, expect, it } from 'vitest';
import { analyzeExport, type DryRunContext } from './analysis';
import { scanExport, type ExportEntry } from './exportScan';
import { mapProfileDatabases, recordHash, type TargetStores } from './groeiKennis';
import { emptyProfiles, type DatabaseProfile } from './profile';

const databaseIds = { workouts: 'a'.repeat(32), sets: 'b'.repeat(32), exercises: 'c'.repeat(32) };
const exercise = '1'.repeat(32);
const workout = '2'.repeat(32);
const rowIds = ['3'.repeat(32), '4'.repeat(32), '5'.repeat(32), '6'.repeat(32)];
const started = '2026-11-30T18:00:00+01:00';
const finished = '2026-11-30T19:00:00+01:00';
const now = '2026-12-01T10:00:00Z';
const makeLink = (name: string, id: string) => `${name} (https://www.notion.so/${name}-${id})`;
const exerciseLink = makeLink('Test', exercise);
const recommendedOrder = [1, 0, 2, 3];
const linked = recommendedOrder.map(index => makeLink(`Regel${index + 1}`, rowIds[index]!)).join(', ');
const entry = (path: string, data: string): ExportEntry => ({ path, size: data.length, text: async () => data });
const markdown = (title: string, fields: Record<string, string>) =>
  `# ${title}\n\n${Object.entries(fields).filter(([, value]) => value).map(([name, value]) => `${name}: ${value}`).join('\n')}\n`;

const profiles: Record<string, DatabaseProfile> = {
  [databaseIds.workouts]: {
    target: 'strengthWorkouts', columns: { name: 'Naam', date: 'Datum', startedAt: 'Start', finishedAt: 'Einde', setIds: 'Sets' }, values: {}
  },
  [databaseIds.sets]: {
    target: 'strengthSets', columns: { exerciseId: 'Relatie', exerciseLookup: 'Bestaand', reps: 'Aantal', weightKg: 'Gewicht', seconds: 'Tijd' },
    values: { exerciseLookup: { Plank: 'basis:voorbeeld-plank' } }
  },
  [databaseIds.exercises]: {
    target: 'exercises', columns: { name: 'Naam', category: 'Groep', equipment: 'Materiaal', kind: 'Meetwijze' },
    values: { category: { A: 'core' }, equipment: { B: 'halter' }, kind: { C: 'gewicht' } }
  }
};
const lookups = { exercises: [{ id: 'basis:voorbeeld-plank', label: 'Voorbeeldplank', kind: 'tijd' }], habits: [] };

async function fixture({ removed, invalid, shared, kilos = '32.5' }: {
  removed?: number; invalid?: boolean; shared?: boolean; kilos?: string;
} = {}) {
  const secondWorkoutStart = removed !== undefined ? '' : started;
  const sources: ExportEntry[] = [
    entry(`E/Training ${databaseIds.workouts}_all.csv`, 'Naam,Datum,Start,Einde,Sets\n' +
      `Proeftraining,2026-11-30,${started},${finished},"${linked}"\n` +
      (shared ? `Andere,2026-11-30,${secondWorkoutStart},${finished},"${linked}"\n` : '')),
    entry(`E/Training/Proeftraining ${workout}.md`, markdown('Proeftraining',
      { Datum: '2026-11-30', Start: started, Einde: finished, Sets: linked })),
    entry(`E/Oefening ${databaseIds.exercises}_all.csv`, 'Naam,Groep,Materiaal,Meetwijze\nTest,A,B,C\n'),
    entry(`E/Oefening/Test ${exercise}.md`, markdown('Test', { Groep: 'A', Materiaal: 'B', Meetwijze: 'C' }))
  ];
  if (shared) sources.push(entry(`E/Training/Andere ${'7'.repeat(32)}.md`, markdown('Andere',
    { Datum: '2026-11-30', Start: secondWorkoutStart, Einde: finished, Sets: linked })));
  const setFields: Record<string, string>[] = [
    { Relatie: exerciseLink, Bestaand: '', Aantal: '8', Gewicht: '30', Tijd: '' },
    { Relatie: exerciseLink, Bestaand: '', Aantal: '10', Gewicht: kilos, Tijd: '' },
    { Relatie: '', Bestaand: 'Plank', Aantal: invalid ? '6' : '', Gewicht: '', Tijd: '45' },
    { Relatie: exerciseLink, Bestaand: '', Aantal: '6', Gewicht: '35', Tijd: '' }
  ];
  const rows = setFields.flatMap((fields, index) => {
    if (index === removed) return [];
    const name = `Regel${index + 1}`;
    sources.push(entry(`E/Set/${name} ${rowIds[index]}.md`, markdown(name, fields)));
    return [`${name},${Object.values(fields).map(value => `"${value}"`).join(',')}`];
  });
  sources.push(entry(`E/Set ${databaseIds.sets}_all.csv`, `Naam,Relatie,Bestaand,Aantal,Gewicht,Tijd\n${rows.join('\n')}\n`));
  return scanExport(sources);
}

async function preview(scan = fixture(), stores: TargetStores = {}) {
  const { databases } = await scan;
  const results = await mapProfileDatabases(databases.map(database => ({ database, profile: profiles[database.databaseId]! })),
    '2026-12-01', stores, {}, now, lookups);
  return {
    sessions: results.find(result => result.target.id === 'strengthWorkouts')!.rows,
    sets: results.find(result => result.target.id === 'strengthSets')!.rows
  };
}

describe('gekoppelde Kracht-trainingen uit Notion', () => {
  it('bouwt één training op in de volgorde van de relatie en behoudt elke belasting en oefening', async () => {
    const { sessions, sets } = await preview();
    expect(sessions[0]).toMatchObject({
      status: 'nieuw', record: {
        startedAt: started, finishedAt: finished, exercises: [
          { name: 'Test', sets: [{ reps: 10, weightKg: 32.5, seconds: null }, { reps: 8, weightKg: 30, seconds: null }] },
          { exerciseId: 'basis:voorbeeld-plank', sets: [{ reps: null, weightKg: null, seconds: 45 }] },
          { name: 'Test', sets: [{ reps: 6, weightKg: 35, seconds: null }] }
        ]
      }
    });
    expect(sessions[0]!.strengthSetOrigins?.map(origin => origin.key.value)).toEqual(recommendedOrder.map(index => rowIds[index]));
    expect(sets.map(row => [row.status, row.record])).toEqual(Array.from({ length: 4 }, () => ['samengevoegd', null]));
  });

  it('blokkeert een hele training bij een ontbrekende, ongeldige of dubbel gekoppelde set', async () => {
    for (const [options, reason] of [
      [{ removed: 1 }, /Gekoppelde sets/],
      [{ invalid: true }, /tijd in seconden/],
      [{ shared: true }, /meer dan één training/],
      [{ shared: true, removed: 1 }, /meer dan één training/]
    ] as const) {
      const { sessions, sets } = await preview(fixture(options));
      expect(sessions.every(row => row.status === 'overgeslagen' && row.record === null && reason.test(row.reason))).toBe(true);
      expect(sets.every(row => row.status === 'overgeslagen' && row.record === null)).toBe(true);
    }
  });

  it('herkent een eerdere import en zet een wijziging in een gekoppelde set apart ter controle', async () => {
    const pastExercise = {
      id: 'mijn-oefening', name: 'Test', category: 'core', equipment: 'halter', kind: 'gewicht', source: 'eigen', wger: null
    };
    const scan = fixture();
    const before = await scan;
    const exerciseResult = (await mapProfileDatabases(
      before.databases.filter(database => database.databaseId === databaseIds.exercises)
        .map(database => ({ database, profile: profiles[database.databaseId]! })),
      '2026-12-01', {}, {}, now
    ))[0]!;
    const stores: TargetStores = {
      exercises: [{ ...pastExercise, origin: { ...exerciseResult.rows[0]!.row.origin, importedAt: now, importedHash: await recordHash(pastExercise) } }]
    };
    const { record, row } = (await preview(scan, stores)).sessions[0]!;
    const session = { ...record, id: 'mijn-training' };
    stores.sessions = [{ ...session, origin: { ...row.origin, importedAt: now, importedHash: await recordHash(session) } }];
    expect((await preview(scan, stores)).sessions[0]).toMatchObject({ status: 'ongewijzigd', record: null });
    expect((await preview(fixture({ kilos: '33' }), stores)).sessions[0]).toMatchObject({
      status: 'conflict', record: null, reason: expect.stringContaining('gekoppelde sets')
    });
  });

  it('toont de losse sets in de droogloop en telt ze niet als nieuwe PE-records', async () => {
    const context: DryRunContext = {
      products: [], recipes: [], recipeLines: [], stores: {}, lookups, excludedKeys: new Set(), tombstoneKeys: new Set()
    };
    const analyses = await analyzeExport(await fixture(), '2026-12-01', {
      [databaseIds.workouts]: 'notion-kracht-linked-sessions@1',
      [databaseIds.sets]: 'notion-kracht-set-rows@1',
      [databaseIds.exercises]: 'notion-kracht-exercises@1'
    }, { ...emptyProfiles(), databases: profiles }, context);
    expect(analyses.find(row => row.databaseId === databaseIds.workouts)?.rows[0]?.strengthExercises).toHaveLength(3);
    expect(analyses.find(row => row.databaseId === databaseIds.sets)?.statuses).toMatchObject({ nieuw: 0, samengevoegd: 4 });
  });
});
