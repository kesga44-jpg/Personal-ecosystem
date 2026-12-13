import { expect, it } from 'vitest';
import { dailyInspiration } from './inspiration';
it('is stable for a day and rotates the following day', () => {
  expect(dailyInspiration('2026-12-13')).toEqual(dailyInspiration('2026-12-13'));
  expect(dailyInspiration('2026-12-13')).not.toEqual(dailyInspiration('2026-12-14'));
});
