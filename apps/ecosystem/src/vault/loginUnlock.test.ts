import { describe, it, expect } from 'vitest';
import { createVault } from './crypto';
import { createLoginUnlock } from './loginUnlock';

describe('login unlock', () => {
  it('allows one use for the intended account only', async () => {
    const password = 'synthetic-password-for-test';
    const { vault } = await createVault(password);
    const handoff = createLoginUnlock();
    try {
      expect(await handoff.prepare('alice', vault, password)).toBe(true);
      expect(handoff.consume('bob')).toBeUndefined();
      expect(handoff.consume('alice')).toBeUndefined();
      expect(await handoff.prepare('alice', vault, password)).toBe(true);
      expect(handoff.consume('alice')?.extractable).toBe(false);
      expect(handoff.consume('alice')).toBeUndefined();
      expect(await handoff.prepare('alice', vault, 'incorrect-password')).toBe(false);
      expect(handoff.consume('alice')).toBeUndefined();
    } finally { handoff.clear(); }
  });
});
