import type { EcosystemModuleLink } from '@ecosystem/core';
import { openLocalDatabase } from '@ecosystem/storage';
import { potProgress, type Pot, type Transaction } from '../financien/domain';
import { databaseConfig as financienConfig } from '../financien/storage';
import type { NutritionPlan } from '../voeding/planner';
import { databaseConfig as voedingConfig } from '../voeding/storage';

/**
 * Koppelingen naar een Groei-doel vanuit Financiën (spaarpotten) en Voeding (voedingsplannen).
 * De koppeling is eigendom van de module waar hij vandaan komt (ADR 0024 § 6); Groei leest hem alleen,
 * zodat het doel laat zien wat eraan bijdraagt. Spaarpotten tonen hun voortgang uit de werkelijke transacties.
 */
export interface GoalConnection {
  module: 'financien' | 'voeding';
  id: string;
  title: string;
  note: string;
  href: string;
}

const toGoal = (goalId: string) => (link: EcosystemModuleLink) =>
  link.to.module === 'groei' && link.to.id === goalId && (link.category === 'supports-goal' || link.category === 'tracks');

export function collectGoalConnections(
  goalId: string,
  data: {
    financienLinks: readonly EcosystemModuleLink[];
    pots: readonly Pot[];
    transactions: readonly Transaction[];
    voedingLinks: readonly EcosystemModuleLink[];
    plans: readonly Pick<NutritionPlan, 'id' | 'name' | 'from' | 'to'>[];
  }
): GoalConnection[] {
  const result: GoalConnection[] = [];
  const seen = new Set<string>();
  for (const link of data.financienLinks.filter(toGoal(goalId))) {
    if (link.from.module !== 'financien' || seen.has(`financien:${link.from.id}`)) continue;
    seen.add(`financien:${link.from.id}`);
    const pot = data.pots.find((item) => item.id === link.from.id);
    if (!pot) {
      result.push({ module: 'financien', id: link.from.id, title: 'Niet meer beschikbaar', note: 'Spaarpot', href: '/financien/spaarpotten' });
      continue;
    }
    const progress = potProgress(pot, data.transactions);
    result.push({ module: 'financien', id: pot.id, title: pot.name, note: `Spaarpot · ${progress.pct}% van het doelbedrag${pot.archived ? ' · gearchiveerd' : ''}`, href: '/financien/spaarpotten' });
  }
  for (const link of data.voedingLinks.filter(toGoal(goalId))) {
    if (link.from.module !== 'voeding' || seen.has(`voeding:${link.from.id}`)) continue;
    seen.add(`voeding:${link.from.id}`);
    const plan = data.plans.find((item) => item.id === link.from.id);
    result.push(plan
      ? { module: 'voeding', id: plan.id, title: plan.name, note: `Voedingsplan · ${plan.from} t/m ${plan.to}`, href: `/voeding/planning/${plan.id}` }
      : { module: 'voeding', id: link.from.id, title: 'Niet meer beschikbaar', note: 'Voedingsplan', href: '/voeding/planning' });
  }
  return result;
}

/** Leest de koppelingen uit de databases van Financiën en Voeding (alleen lezen). */
export async function loadGoalConnections(goalId: string): Promise<GoalConnection[]> {
  const [financien, voeding] = await Promise.all([openLocalDatabase(financienConfig), openLocalDatabase(voedingConfig)]);
  try {
    const [financienLinks, pots, transactions, voedingLinks, plans] = await Promise.all([
      financien.list<EcosystemModuleLink>('links'),
      financien.list<Pot>('pots'),
      financien.list<Transaction>('transactions'),
      voeding.list<EcosystemModuleLink>('links'),
      voeding.list<NutritionPlan>('nutritionPlans')
    ]);
    return collectGoalConnections(goalId, { financienLinks, pots, transactions, voedingLinks, plans });
  } finally {
    financien.close();
    voeding.close();
  }
}
