import type { WeekStats } from './review';

/** Descriptive observations only, never infer behaviour from missing logs. */
export function weekObservations(last: WeekStats, before: WeekStats): string[] {
  const rows = [
    { label: 'Trainingsregistraties', current: last.workouts, previous: before.workouts },
    { label: 'Gewoontechecks', current: last.habitChecks, previous: before.habitChecks },
    { label: 'Voltooide quests', current: last.questsCompleted, previous: before.questsCompleted }
  ];
  return rows.filter(({ current, previous }) => current > 0 || previous > 0).map(({ label, current, previous }) =>
    `${label}: ${current} tegenover ${previous} in de week ervoor.`
  );
}
