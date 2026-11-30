import { describe, expect, it } from 'vitest';
import type { EcosystemModuleLink } from '@ecosystem/core';
import type { Pot, Transaction } from '../financien/domain';
import { collectGoalConnections } from './goalConnections';

const T = '2026-11-01T00:00:00.000Z';
const link = (id: string, module: 'financien' | 'voeding', from: string, to: string, category: EcosystemModuleLink['category'] = 'supports-goal'): EcosystemModuleLink =>
  ({ id, category, from: { module, id: from }, to: { module: 'groei', id: to }, createdAt: T, updatedAt: T });
const pot: Pot = { id: 'pot-1', name: 'Synthetische buffer', targetCents: 100_000, targetDate: null, note: '', archived: false, createdAt: T, updatedAt: T };
const tx = (id: string, amountCents: number, kind: 'actual' | 'planned' = 'actual'): Transaction => ({
  id, date: '2026-10-01', amountCents, direction: 'out', kind, categoryId: null, category: '', counterparty: '', description: '', sourceId: null, potId: 'pot-1', createdAt: T, updatedAt: T
});

describe('koppelingen naar een Groei-doel uit Financiën en Voeding', () => {
  it('toont spaarpotten met voortgang uit werkelijke transacties en voedingsplannen, alleen voor dit doel', () => {
    const result = collectGoalConnections('goal-1', {
      financienLinks: [link('l1', 'financien', 'pot-1', 'goal-1', 'tracks'), link('l2', 'financien', 'pot-2', 'goal-2')],
      pots: [pot],
      transactions: [tx('t1', 25_000), tx('t2', 50_000, 'planned')],
      voedingLinks: [link('l3', 'voeding', 'plan-1', 'goal-1')],
      plans: [{ id: 'plan-1', name: 'Synthetisch plan', from: '2026-11-01', to: '2026-11-07' }]
    });
    expect(result).toEqual([
      { module: 'financien', id: 'pot-1', title: 'Synthetische buffer', note: 'Spaarpot · 25% van het doelbedrag', href: '/financien/spaarpotten' },
      { module: 'voeding', id: 'plan-1', title: 'Synthetisch plan', note: 'Voedingsplan · 2026-11-01 t/m 2026-11-07', href: '/voeding/planning/plan-1' }
    ]);
  });

  it('toont een verwijderd record als niet meer beschikbaar en telt dubbele koppelingen één keer', () => {
    const result = collectGoalConnections('goal-1', {
      financienLinks: [link('l1', 'financien', 'weg', 'goal-1'), link('l2', 'financien', 'weg', 'goal-1', 'tracks')],
      pots: [],
      transactions: [],
      voedingLinks: [link('l3', 'voeding', 'plan-weg', 'goal-1')],
      plans: []
    });
    expect(result.map((item) => item.title)).toEqual(['Niet meer beschikbaar', 'Niet meer beschikbaar']);
  });

  it('negeert koppelingen van een andere soort of naar een andere module', () => {
    const other = { ...link('l1', 'financien', 'pot-1', 'goal-1'), category: 'mentions' as EcosystemModuleLink['category'] };
    expect(collectGoalConnections('goal-1', { financienLinks: [other], pots: [pot], transactions: [], voedingLinks: [], plans: [] })).toEqual([]);
  });
});
