import { MAX_CENTS, type Transaction } from './domain';

export interface IncomePotRule {
  name: string;
  percent: number;
  potId?: string;
  investmentPlanId?: string;
}
export const DEFAULT_INCOME_POTS: readonly IncomePotRule[] = [
  { name: 'Beleggen', percent: 10 },
  { name: 'Sparen', percent: 10 },
  { name: 'Persoonlijke ontwikkeling', percent: 10 },
  { name: 'Persoonlijke doelen', percent: 10 },
  { name: 'Vrij besteden', percent: 60 }
];

export function allocateIncome(amountCents: number, rules: readonly IncomePotRule[] = DEFAULT_INCOME_POTS) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0 || amountCents > MAX_CENTS) throw new Error('Ongeldig inkomen.');
  if (!Array.isArray(rules) || rules.some(rule => !rule || typeof rule.name !== 'string' || rule.name.length > 200)) {
    throw new Error('Ongeldige verdeelpotjes.');
  }
  const validTarget = (id: unknown) => id === undefined || (typeof id === 'string' && id.trim().length > 0 && id.length <= 200);
  if (rules.some(rule => !validTarget(rule.potId) || !validTarget(rule.investmentPlanId) || (rule.potId && rule.investmentPlanId))) {
    throw new Error('Kies maximaal één geldige koppeling per verdeelpot.');
  }
  const names = rules.map(rule => rule.name.trim().toLocaleLowerCase('nl-NL'));
  if (!rules.length || names.some(name => !name) || new Set(names).size !== names.length ||
      rules.some(rule => !Number.isInteger(rule.percent) || rule.percent < 0 || rule.percent > 100) ||
      rules.reduce((sum, rule) => sum + rule.percent, 0) !== 100) throw new Error('Potjes moeten uniek zijn en samen 100% vormen.');
  const jointCents = Math.round(amountCents * 75 / 100);
  const personalCents = amountCents - jointCents;
  const parts = rules.map((rule, index) => ({ ...rule, index, cents: Math.floor(personalCents * rule.percent / 100), remainder: personalCents * rule.percent % 100 }));
  const remaining = personalCents - parts.reduce((sum, part) => sum + part.cents, 0);
  const ranked = [...parts].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let i = 0; i < remaining; i++) ranked[i]!.cents++;
  return {
    jointCents,
    personalCents,
    pots: parts.map(({ index, remainder, ...pot }) => pot)
  };
}

export function allocationPotKey(pot: Pick<IncomePotRule, 'potId' | 'investmentPlanId' | 'name'>): string {
  if (pot.potId) return `pot:${pot.potId}`;
  if (pot.investmentPlanId) return `plan:${pot.investmentPlanId}`;
  return `name:${pot.name.trim().toLocaleLowerCase('nl-NL')}`;
}

export interface IncomeRuleVersion {
  validFrom: string;
  rules: IncomePotRule[];
}

/** Resolve by transaction date, not the date the report is opened. */
export function rulesForDate(date: string, versions: readonly IncomeRuleVersion[]): readonly IncomePotRule[] {
  return [...versions].filter(version => version.validFrom <= date)
    .sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0]?.rules ?? DEFAULT_INCOME_POTS;
}

export function validateRuleVersion(version: IncomeRuleVersion): void {
  if (typeof version.validFrom !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(version.validFrom) ||
      !Number.isFinite(Date.parse(version.validFrom)) ||
      new Date(version.validFrom).toISOString().slice(0, 10) !== version.validFrom) throw new Error('Ongeldige ingangsdatum.');
  allocateIncome(0, version.rules);
}

export function isUnclassifiedIncome(transaction: Transaction): boolean {
  return transaction.direction === 'in' && transaction.potId === null && transaction.incomeAllocationKind == null;
}

/** Berekent de verdeling per boeking. Bundelt potjes met dezelfde naam over meerdere regelversies. */
export function historicalIncomeReport(
  transactions: readonly Transaction[],
  versions: readonly IncomeRuleVersion[],
  kind: Transaction['kind'] = 'actual'
) {
  let incomeCents = 0, jointCents = 0, personalCents = 0;
  const pots = new Map<string, Omit<IncomePotRule, 'percent'> & { cents: number }>();
  for (const transaction of transactions) {
    if (transaction.kind !== kind || transaction.direction !== 'in' || transaction.potId !== null || transaction.incomeAllocationKind !== 'netto') continue;
    const allocation = allocateIncome(transaction.amountCents, rulesForDate(transaction.date, versions));
    incomeCents += transaction.amountCents;
    jointCents += allocation.jointCents;
    personalCents += allocation.personalCents;
    for (const pot of allocation.pots) {
      const key = allocationPotKey(pot);
      const previous = pots.get(key);
      const { percent: _percent, ...allocation } = pot;
      pots.set(key, {
        ...allocation,
        name: previous?.name ?? pot.name,
        cents: (previous?.cents ?? 0) + pot.cents
      });
    }
  }
  return { incomeCents, jointCents, personalCents, pots: [...pots.values()] };
}
