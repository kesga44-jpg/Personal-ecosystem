import { encryptedDatabaseName, type LocalDatabaseConfig } from '@ecosystem/storage';

export const SYNC_JOURNAL_CONFIG: LocalDatabaseConfig = {
  appId: 'pe-sync',
  databaseName: 'personal-ecosystem-sync',
  version: 1,
  stores: ['journal'],
  migrations: {}
};

export const SYNC_JOURNAL_DATABASE_NAME = encryptedDatabaseName(SYNC_JOURNAL_CONFIG.databaseName);
