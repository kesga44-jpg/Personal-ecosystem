/** Eigen database van de module Financiën (ADR 0023 § 2, ADR 0027 § 2). */
const ORIGINAL_STORES = [
  'transactions',
  'categories',
  'incomeSources',
  'budgets',
  'pots',
  'manual',
  'budgetScenarios',
  'investmentPlans',
  'investmentScenarios',
  'planNotes',
  'links'
] as const;

const STORES = [...ORIGINAL_STORES, 'incomeRules'] as const;

export const databaseConfig = {
  appId: 'financien',
  databaseName: 'personal-ecosystem-financien',
  version: 2,
  stores: STORES,
  migrations: {
    1: (database: IDBDatabase) => {
      for (const store of ORIGINAL_STORES) database.createObjectStore(store, { keyPath: 'id' });
    },
    2: (database: IDBDatabase) => {
      database.createObjectStore('incomeRules', { keyPath: 'id' });
    }
  }
} as const;
