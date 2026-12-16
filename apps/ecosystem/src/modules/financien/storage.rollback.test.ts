// @vitest-environment node
import 'fake-indexeddb/auto';
import { openEncryptedLocalDatabase } from '@ecosystem/storage';
import { expect, it } from 'vitest';
import { decryptRecord, encryptRecord, randomItemId } from '../../vault/crypto';
import { DEFAULT_INCOME_POTS } from './incomeAllocation';
import { databaseConfig } from './storage';

it('reopens the upgraded vault and preserves income rules and classified transactions', async () => {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const options = { keyProvider: { getKey: () => key }, codec: { decryptRecord, encryptRecord, randomItemId } };
  const oldConfig = { ...databaseConfig, version: 1, stores: databaseConfig.stores.filter((store) => store !== 'incomeRules') };
  const transaction = { id: 'existing-income', direction: 'in', amountCents: 300000, incomeAllocationKind: 'netto' };
  const oldDatabase = await openEncryptedLocalDatabase(oldConfig, options);
  await oldDatabase.put('transactions', transaction);
  const oldBackup = await oldDatabase.exportData();
  oldDatabase.close();

  const upgraded = await openEncryptedLocalDatabase(databaseConfig, options);
  expect(await upgraded.list('transactions')).toEqual([transaction]);
  await upgraded.restore(oldBackup);
  expect(await upgraded.list('incomeRules')).toEqual([]);
  const rule = { id: '2026-12-01', validFrom: '2026-12-01', rules: [...DEFAULT_INCOME_POTS] };
  await upgraded.put('incomeRules', rule);
  upgraded.close();

  const rollback = await openEncryptedLocalDatabase(databaseConfig, options);
  try {
    expect(await rollback.list('incomeRules')).toEqual([rule]);
    expect(await rollback.list('transactions')).toEqual([transaction]);
    const backup = await rollback.exportData();
    expect(() => rollback.validateRestore(backup)).not.toThrow();
    expect(backup.stores.incomeRules).toEqual([rule]);
  } finally {
    rollback.close();
  }
});
