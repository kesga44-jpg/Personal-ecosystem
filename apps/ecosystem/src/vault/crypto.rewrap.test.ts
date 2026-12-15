import { describe, expect, it } from 'vitest';
import { createVault, changePassword, encryptRecord, decryptRecord, unlockWithPassword, unlockWithRecoveryCode } from './crypto';

describe('vault password migration', () => {
  it('preserves existing encrypted records and recovery access', async () => {
    const previous = 'old-vault-password-123';
    const next = 'new-account-password-456';
    const { vault, dek, recoveryCode } = await createVault(previous);
    const record = await encryptRecord(dek, 'test', 'record-1', 1, { value: 42 });
    const updated = await changePassword(vault, { password: previous }, next);
    expect(updated.wrappedByRecovery).toEqual(vault.wrappedByRecovery);
    await expect(decryptRecord(await unlockWithPassword(updated, next), record)).resolves.toEqual({ value: 42 });
    await expect(decryptRecord(await unlockWithRecoveryCode(updated, recoveryCode), record)).resolves.toEqual({ value: 42 });
    await expect(unlockWithPassword(updated, previous)).rejects.toThrow();
  }, 30000);

  it('does not migrate with an incorrect existing password', async () => {
    const { vault } = await createVault('old-vault-password-123');
    await expect(changePassword(vault, { password: 'incorrect' }, 'new-account-password-456')).rejects.toThrow();
  }, 30000);
});
