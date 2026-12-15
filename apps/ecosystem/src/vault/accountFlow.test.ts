import { expect, it } from 'vitest';
import { accountMaterial, changePassword, createVault, encryptRecord, decryptRecord, unlockWithPassword, unlockWithRecoveryCode } from './crypto';

it('links existing encrypted data without changing the recovery key', async () => {
  const password = 'a-new-account-password';
  const secret = await accountMaterial(password);
  expect(secret.extractable).toBe(false);
  const old = await createVault('legacy-password');
  const item = await encryptRecord(old.dek, 'groei', 'test', 1, { n: 1 });
  const updated = await changePassword(old.vault, { password: 'legacy-password' }, secret);
  for (const key of [await unlockWithPassword(updated, password), await unlockWithRecoveryCode(updated, old.recoveryCode)]) {
    expect(await decryptRecord(key, item)).toEqual({ n: 1 });
  }
  await expect(accountMaterial('short')).rejects.toThrow();
}, 15000);
