/** Existing DATA_OWNERSHIP.md contracts; never retain source records. */
export function datesOnly(records: readonly { date: string }[]): { date: string }[] {
  return records.map(({ date }) => ({ date }));
}

export function enduranceTotalsOnly(records: readonly { date: string; distanceM: number | null; durationSec: number }[]) {
  return records.map(({ date, distanceM, durationSec }) => ({ date, distanceM, durationSec }));
}
