import { describe, expect, it } from 'vitest';
import { datesOnly, enduranceTotalsOnly } from './projections';

describe('dashboard read contracts', () => {
  const date = '2026-12-13';
  it('retains dates only, even when source records contain private fields', () => {
    const body = [{ date, weightKg: 75, note: 'private' }];
    const journal = [{ date, mood: 3, text: 'private', gratitude: ['private'] }];
    const food = [{ date, product: 'private', kcal: 200 }];
    const strength = [{ date, sets: [{ weight: 40 }] }];
    for (const records of [body, journal, food, strength]) {
      expect(datesOnly(records)).toStrictEqual([{ date }]);
    }
  });
  it('retains only date, distance and duration for endurance', () => {
    const records = [{ date, distanceM: null, durationSec: 120, heartRate: 140, track: ['private'] }];
    expect(enduranceTotalsOnly(records)).toStrictEqual([{ date, distanceM: null, durationSec: 120 }]);
  });
  it('preserves empty collections', () => {
    expect(datesOnly([])).toEqual([]);
    expect(enduranceTotalsOnly([])).toEqual([]);
  });
});
