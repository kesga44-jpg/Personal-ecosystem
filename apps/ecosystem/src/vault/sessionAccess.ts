export interface VerifiedSession {
  sessionId?: string;
  userId: string;
  assurance: 'aal1' | 'aal2';
  expiresAt: number;
}

/** The verifier must validate this exact token with the authentication server. */
export type OnlineSessionVerifier = (token: string) => Promise<VerifiedSession>;

interface ActiveSession {
  tokenHash: string;
  userId: string;
  expiresAt: number;
  lastCheckedAt: number;
}

async function hashToken(token: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * In-memory prototype only. The caller must lock the vault when access is refused and
 * validate renewed tokens online; this class does not connect to Auth or persist sessions.
 */
export class SessionAccess {
  private active: ActiveSession | null = null;
  private generation = 0;

  constructor(private readonly now: () => number = Date.now) {}

  close(): void {
    this.generation += 1;
    this.active = null;
  }

  async confirmOnline(token: string, verify: OnlineSessionVerifier): Promise<void> {
    this.close();
    const generation = this.generation;
    if (!token) throw new Error('Een actieve accountsessie is vereist.');
    const evidence = await verify(token);
    if (!evidence.userId || evidence.assurance !== 'aal2' || !Number.isSafeInteger(evidence.expiresAt)) {
      throw new Error('Een online bevestigde aal2-sessie is vereist.');
    }
    const tokenHash = await hashToken(token);
    const now = this.now();
    if (generation !== this.generation) throw new Error('De accountsessie is intussen gewijzigd.');
    if (!Number.isSafeInteger(now) || evidence.expiresAt * 1000 <= now || !Number.isSafeInteger(evidence.expiresAt * 1000)) {
      throw new Error('De accountsessie is verlopen of heeft een ongeldige eindtijd.');
    }
    this.active = { tokenHash, userId: evidence.userId, expiresAt: evidence.expiresAt, lastCheckedAt: now };
  }

  async requireAccess(token: string): Promise<{ userId: string; expiresAt: number }> {
    const active = this.active;
    if (!active || !token) {
      if (active) this.close();
      throw new Error('Een online bevestigde accountsessie is vereist.');
    }
    const tokenHash = await hashToken(token);
    if (active !== this.active) throw new Error('De accountsessie is intussen gewijzigd.');
    const now = this.now();
    if (!Number.isSafeInteger(now) || now < active.lastCheckedAt || now >= active.expiresAt * 1000 || tokenHash !== active.tokenHash) {
      this.close();
      throw new Error('De accountsessie is verlopen of gewijzigd; maak opnieuw online verbinding.');
    }
    active.lastCheckedAt = now;
    return { userId: active.userId, expiresAt: active.expiresAt };
  }
}
