import { describe, expect, it } from 'vitest';
import { allocateIncome, historicalIncomeReport } from './incomeAllocation';
import { createMemoryDatabase } from '@ecosystem/storage/testing';
import { databaseConfig } from './storage';
import type { Transaction } from './domain';

const salary: Transaction = { id: 'a', date: '2026-12-01', amountCents: 400, direction: 'in', kind: 'actual', categoryId: null, category: '', counterparty: '', description: '', sourceId: null, potId: null, incomeAllocationKind: 'netto', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' };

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
  it('applies new rules from their effective date without changing earlier allocations', () => {
    const report = historicalIncomeReport([
      salary,
      { ...salary, id: 'later', date: '2026-12-15' }
    ], [
      { validFrom: '2027-01-01', rules: [{ name: 'Sparen', percent: 100 }] },
      { validFrom: '2026-12-15', rules: [{ name: 'Beleggen', percent: 100 }] }
    ]);
    expect(report).toMatchObject({ incomeCents: 800, jointCents: 600, personalCents: 200 });
    expect(report.pots).toEqual([
      { name: 'Beleggen', cents: 110 },
      { name: 'Sparen', cents: 10 },
      { name: 'Persoonlijke ontwikkeling', cents: 10 },
      { name: 'Persoonlijke doelen', cents: 10 },
      { name: 'Vrij besteden', cents: 60 }
    ]);
  });
  it('keeps contributions linked to the same savings pot across rule changes', () => {
    const versions = [
      { validFrom: '2026-12-01', rules: [{ name: 'Sparen', percent: 100, potId: 'buffer' }] },
      { validFrom: '2026-12-15', rules: [{ name: 'Buffer aanvullen', percent: 100, potId: 'buffer' }] }
    ];
    const report = historicalIncomeReport([salary, { ...salary, id: 'later', date: '2026-12-15' }], versions);
    expect(report.pots).toEqual([{ name: 'Sparen', cents: 200, potId: 'buffer' }]);
    expect(() => allocateIncome(400, [{ name: 'Sparen', percent: 100, potId: '' }])).toThrow('koppeling');
  });
  it('attributes the investment amount to a separate destination, without changing the split', () => {
    const versions = [{ validFrom: '2026-12-01', rules: [{ name: 'Beleggen', percent: 100, investmentPlanId: 'plan-a' }] }];
    const report = historicalIncomeReport([salary], versions);
    expect(report.pots).toEqual([{ name: 'Beleggen', cents: 100, investmentPlanId: 'plan-a' }]);
    expect(() => allocateIncome(400, [{ name: 'Sparen', percent: 100, potId: 'buffer', investmentPlanId: 'plan-a' }])).toThrow('koppeling');
  });
  it('excludes expenses, planned income and pot withdrawals', () => {
    const transactions: Transaction[] = [
      salary,
      { ...salary, id: 'b', direction: 'out' },
      { ...salary, id: 'c', kind: 'planned' },
      { ...salary, id: 'd', potId: 'pot' },
      { ...salary, id: 'e', incomeAllocationKind: 'terugbetaling' },
      { ...salary, id: 'f', incomeAllocationKind: 'overboeking' },
      { ...salary, id: 'g', incomeAllocationKind: 'declaratie' },
      { ...salary, id: 'h', incomeAllocationKind: null }
    ];
    const report = historicalIncomeReport(transactions, []);
    expect(historicalIncomeReport(transactions, [], 'planned').incomeCents).toBe(400);
    expect(report.incomeCents).toBe(400);
    expect(report.personalCents).toBe(100);
  });
});

it('upgrades a version 1 backup and rejects malformed or ambiguous rule versions before restore', async () => {
  const db = createMemoryDatabase(databaseConfig);
  const backup = await db.exportData();
  const { incomeRules, ...stores } = backup.stores;
  expect(incomeRules).toEqual([]);
  expect(db.normalizeRestore({ ...backup, schemaVersion: 1, stores }).stores).toEqual(backup.stores);
  const rules = [{ name: 'Vrij', percent: 100 }];
  const valid = { id: '2026-12-01', validFrom: '2026-12-01', rules };
  const withRules = (records: unknown[]) => ({ ...backup, stores: { ...backup.stores, incomeRules: records } });
  expect(() => db.validateRestore(withRules([valid]))).not.toThrow();
  expect(() => db.validateRestore(withRules([{ ...valid, id: 'other' }]))).toThrow();
  expect(() => db.validateRestore(withRules([{ ...valid, rules: [{ name: 'Vrij', percent: 99 }] }]))).toThrow();
  expect(() => db.validateRestore(withRules([{ ...valid, rules: null }]))).toThrow();
  expect(() => db.validateRestore(withRules([valid, valid]))).toThrow();
});
