import { describe, expect, it, vi } from 'vitest';
import { VaultSession } from './session';
import { encryptRecord, decryptRecord, createVault } from './crypto';

describe('session key adoption', () => {
  it('opens existing records with a non-exportable key and revokes access', async () => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const record = await encryptRecord(key, 'test', 'record', 1, { value: 42 });
    const clearDecryptedState = vi.fn();
    const session = new VaultSession({ prepareToLock: async () => {}, clearDecryptedState });
    try {
      session.unlockWithSessionKey(key);
      expect(session.isUnlocked).toBe(true);
      await expect(decryptRecord(session.getKey(), record)).resolves.toEqual({ value: 42 });
    } finally {
      session.revoke();
    }
    expect(session.isUnlocked).toBe(false);
    expect(() => session.getKey()).toThrow();
    expect(clearDecryptedState).toHaveBeenCalledOnce();
  });

  it('does not reopen after revocation during password derivation', async () => {
    const { vault } = await createVault('synthetic-password-for-test');
    const session = new VaultSession({ prepareToLock: async () => {}, clearDecryptedState: vi.fn() });
    const pending = session.unlockWithPassword(vault, 'synthetic-password-for-test');
    session.revoke();
    await expect(pending).rejects.toThrow('ingetrokken');
    expect(session.isUnlocked).toBe(false);
    expect(() => session.getKey()).toThrow();
  });

  it('rejects exportable keys', async () => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const session = new VaultSession({ prepareToLock: async () => {}, clearDecryptedState: vi.fn() });
    expect(() => session.unlockWithSessionKey(key)).toThrow();
    expect(session.isUnlocked).toBe(false);
  });
});
