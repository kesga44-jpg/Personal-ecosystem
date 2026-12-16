import type { LocalDatabaseConfig } from '@ecosystem/storage';
import { FINANCIEN_STORES } from './domain';
import { validateRuleVersion, type IncomeRuleVersion } from './incomeAllocation';

/** Eigen database van de module Financiën (ADR 0023 § 2, ADR 0027 § 2). */
const STORES = [...FINANCIEN_STORES, 'incomeRules'] as const;

export const databaseConfig = {
  appId: 'financien',
  databaseName: 'personal-ecosystem-financien',
  version: 2,
  stores: STORES,
  exportUpgrades: { 2: (stores) => ({ ...stores, incomeRules: [] }) },
  validateIncomingRecord(store, record) {
    if (store !== 'incomeRules') return;
    const version = record as typeof record & IncomeRuleVersion;
    if (version.id !== version.validFrom) throw new Error('Ingangsdatum en ID van de verdeelsleutel verschillen.');
    validateRuleVersion(version);
  },
  migrations: {
    1: (database: IDBDatabase) => {
      for (const store of FINANCIEN_STORES) database.createObjectStore(store, { keyPath: 'id' });
    },
    2: (database: IDBDatabase) => {
      database.createObjectStore('incomeRules', { keyPath: 'id' });
    }
  }
} satisfies LocalDatabaseConfig;
