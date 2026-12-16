import { describe, expect, it } from 'vitest';
import { allocateIncome, incomeAllocationReport } from './incomeAllocation';
import type { Transaction } from './domain';

describe('income allocation', () => {
  it('splits 3000 euros into joint and personal pots', () => {
    const result = allocateIncome(300000);
    expect(result.jointCents).toBe(225000);
    expect(result.personalCents).toBe(75000);
    expect(result.pots.map(pot => pot.cents)).toEqual([7500, 7500, 7500, 7500, 45000]);
  });
  it('preserves every cent', () => {
    for (let amount = 0; amount < 1000; amount++) {
      const result = allocateIncome(amount);
      expect(result.jointCents + result.personalCents).toBe(amount);
      expect(result.pots.reduce((sum, pot) => sum + pot.cents, 0)).toBe(result.personalCents);
    }
  });
  it('accepts custom percentages and rejects invalid totals', () => {
    expect(allocateIncome(400, [{ name: 'Vrij', percent: 100 }]).pots[0]?.cents).toBe(100);
    expect(() => allocateIncome(400, [{ name: 'Vrij', percent: 99 }])).toThrow();
  });
  it('excludes expenses, planned income and pot withdrawals', () => {
    const base: Transaction = { id: 'a', date: '2026-12-01', amountCents: 400, direction: 'in', kind: 'actual', categoryId: null, category: '', counterparty: '', description: '', sourceId: null, potId: null, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' };
    const report = incomeAllocationReport([base, { ...base, id: 'b', direction: 'out' }, { ...base, id: 'c', kind: 'planned' }, { ...base, id: 'd', potId: 'pot' }]);
    expect(report.incomeCents).toBe(400);
    expect(report.personalCents).toBe(100);
  });
});
