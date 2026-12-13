import { describe, expect, it } from 'vitest';
import { weekObservations } from './insights';
import type { WeekStats } from './review';

const empty: WeekStats = { start: '2026-12-07', end: '2026-12-13', workouts: 0, activeMinutes: 0, habitChecks: 0, questsCompleted: 0, points: 0, journalDays: 0, bodyDays: 0, foodDays: 0 };
describe('weekObservations', () => {
  it('does not infer inactivity from empty records', () => {
    expect(weekObservations(empty, empty)).toEqual([]);
  });
  it('reports observed counts including a zero comparison', () => {
    expect(weekObservations({ ...empty, workouts: 3 }, empty)).toEqual(['Trainingsregistraties: 3 tegenover 0 in de week ervoor.']);
  });
  it('does not use private registration counts', () => {
    expect(weekObservations({ ...empty, journalDays: 5, bodyDays: 4, foodDays: 7 }, empty)).toEqual([]);
  });
});
