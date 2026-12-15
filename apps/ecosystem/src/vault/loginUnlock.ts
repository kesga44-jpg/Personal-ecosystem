import { unlockWithPassword, type VaultRecord } from './crypto';

/** A short-lived, single-use handoff. Never serialize this object or its key. */
export function createLoginUnlock() {
  let generation = 0;
  let pending: { userId: string; key: CryptoKey; expiresAt: number } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function clearPending(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  }
  return {
    async prepare(userId: string, vault: VaultRecord, password: string): Promise<boolean> {
      const attempt = ++generation;
      clearPending();
      try {
        const key = await unlockWithPassword(vault, password);
        if (attempt !== generation) return false;
        pending = { userId, key, expiresAt: Date.now() + 120_000 };
        timer = setTimeout(() => { if (attempt === generation) clearPending(); }, 120_000);
        return true;
      } catch {
        return false;
      }
    },
    consume(userId: string): CryptoKey | undefined {
      const value = pending;
      pending = undefined;
      generation += 1;
      return value?.userId === userId && value.expiresAt > Date.now() ? value.key : undefined;
    },
    clear(): void {
      generation += 1;
      pending = undefined;
    }
  };
}
