import { validateSession, validateSet, type Session, type SessionExercise } from '../../modules/kracht/domain';
import { KINDS } from '../../modules/kracht/exercises';
import type { ExistingImport } from './dryRun';
import type { MappedRow, ProfileDatabaseResult, TargetStores } from './groeiKennis';
import type { Lookups, TargetId } from './targets';

interface SetRow {
  id: string;
  exerciseId: string | null;
  exerciseLookup: string | null;
  reps: number | null;
  weightKg: number | null;
  seconds: number | null;
}

function assemble(
  values: Record<string, unknown>,
  sets: readonly SetRow[],
  exercises: ReadonlyMap<string, { name: unknown; kind: unknown }>
): Session {
  const blocks: SessionExercise[] = [];
  for (const set of sets) {
    const exerciseId = set.exerciseId ?? set.exerciseLookup;
    const exercise = exerciseId && exercises.get(exerciseId);
    if (!exerciseId || !exercise || typeof exercise.name !== 'string' || typeof exercise.kind !== 'string' ||
      !(KINDS as readonly string[]).includes(exercise.kind)) {
      throw new Error('Een oefening van een gekoppelde set is niet beschikbaar.');
    }
    const kind = exercise.kind as SessionExercise['kind'];
    const entry = { reps: set.reps, weightKg: set.weightKg, seconds: set.seconds };
    validateSet(entry, kind);
    const previous = blocks.at(-1);
    if (previous?.exerciseId === exerciseId) previous.sets.push(entry);
    else blocks.push({ exerciseId, name: exercise.name, kind, sets: [entry] });
  }

  const date = values.date;
  if (typeof date !== 'string') throw new Error('De datum van de training ontbreekt.');
  const { startedAt, finishedAt } = values;
  if ((startedAt === null) !== (finishedAt === null)) throw new Error('Koppel zowel start als einde of gebruik alleen de datum.');
  const dateOnly = `${date}T12:00:00.000Z`;
  const session: unknown = {
    id: values.id, name: values.name, date, templateId: null, exercises: blocks,
    startedAt: startedAt ?? dateOnly, finishedAt: finishedAt ?? dateOnly
  };
  validateSession(session);
  return session;
}

/** Fold linked rows into complete sessions. A set is never a separate stored record. */
export async function assembleStrengthWorkouts(
  results: ProfileDatabaseResult[],
  stores: TargetStores,
  lookups: Lookups,
  existing: readonly (ExistingImport & { target: TargetId })[],
  recordHash: (record: Record<string, unknown>) => Promise<string>
): Promise<void> {
  const setRows = results.filter(result => result.target.id === 'strengthSets').flatMap(result => result.rows);
  const workouts = results.filter(result => result.target.id === 'strengthWorkouts').flatMap(result => result.rows);
  if (!setRows.length && !workouts.length) return;

  const sets = new Map<string, { values: SetRow; row: MappedRow }>();
  for (const row of setRows) {
    if (!row.record) continue;
    const values = row.record as unknown as SetRow;
    sets.set(values.id, { row, values });
    row.record = null;
    row.status = 'overgeslagen';
    row.reason = 'Deze set is niet opgenomen in een geldige training.';
  }
  const exercises = new Map<string, { name: unknown; kind: unknown }>();
  for (const result of results.filter(result => result.target.id === 'exercises')) {
    for (const row of result.rows) {
      if (row.record && typeof row.record.id === 'string') {
        exercises.set(row.record.id, { name: row.record.name, kind: row.record.kind });
      }
    }
  }
  for (const exercise of lookups.exercises) exercises.set(exercise.id, { name: exercise.label, kind: exercise.kind });
  for (const exercise of stores.exercises ?? []) exercises.set(exercise.id, { name: exercise.name, kind: exercise.kind });

  const existingSessions = new Map(existing.filter(record => record.target === 'sessions').map(record => [record.recordId, record]));
  for (const workout of workouts) {
    if (!workout.record) continue;
    const values = workout.record;
    workout.record = null;
    const selected = (values.setIds as string[]).map(id => sets.get(id));
    try {
      if (selected.some(set => !set)) throw new Error('Een gekoppelde set ontbreekt of is ongeldig.');
      const complete = selected.map(set => set!);
      const session = assemble(values, complete.map(set => set.values), exercises);
      const old = existingSessions.get(session.id);
      if (old && await recordHash({ ...session }) !== old.origin.importedHash) {
        workout.status = 'conflict';
        workout.reason = 'De samengestelde training wijkt af van de eerder geïmporteerde training. Controleer ook de gekoppelde sets.';
        continue;
      }

      if (!old && stores.sessions?.some(record => record.date === session.date &&
        record.startedAt === session.startedAt && record.name === session.name)) {
        workout.status = 'conflict';
        workout.reason = 'Er bestaat al een training met dezelfde naam en start. Controleer of dit dezelfde training is.';
        continue;
      }

      workout.strengthExercises = session.exercises;
      if (!old) {
        workout.record = { ...session };
        workout.strengthSetOrigins = complete.map(set => set.row.row.origin);
        workout.reason = `${workout.strengthSetOrigins.length} gekoppelde sets in ${session.exercises.length} oefeningblokken.`;
      } else if (workout.status === 'bijgewerkt') {
        workout.status = old.currentHash === old.origin.importedHash ? 'ongewijzigd' : 'lokaal_gewijzigd';
        workout.reason = 'De samengestelde brontraining heeft dezelfde inhoud als bij de vorige import.';
      }
      for (const { row } of complete) {
        row.status = 'samengevoegd';
        row.reason = 'Gekoppeld aan één training. De set vormt geen los PE-record.';
      }
    } catch (cause) {
      workout.status = 'overgeslagen';
      workout.reason = cause instanceof Error ? cause.message : 'De training kon niet worden samengesteld.';
    }
  }
}
