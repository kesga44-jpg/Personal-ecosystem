import { accountMaterial } from './crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { peOnlineSessionVerifier } from './peAuth';
import { SessionAccess } from './sessionAccess';

type AccountCredentials = { email: string; password: string };
type Factor = { id: string; name: string };

/**
 * TOTP-secrets worden uitsluitend aan de gebruiker getoond;
 * de caller moet schermtoegang blokkeren en de kluis sluiten zodra toegang vervalt.
 */
export class PeAccount {
  private readonly access = new SessionAccess();
  private readonly verify;
  private generation = 0;
  private queue: Promise<void> = Promise.resolve();

  private pendingMaterial?: { id: string; key: CryptoKey; until: number } | undefined;

  private async prepareMaterial(id: string | undefined, password: string, generation: number) {
    if (!id || password.length < 12) return;
    const key = await accountMaterial(password);
    this.assertCurrent(generation);
    const pending = { id, key, until: Date.now() + 180000 };
    this.pendingMaterial = pending;
    setTimeout(() => { if (this.pendingMaterial === pending) this.pendingMaterial = undefined; }, 180000);
  }

  takeMaterial(userId: string) {
    const value = this.pendingMaterial;
    this.pendingMaterial = undefined;
    return value && value.id === userId && value.until > Date.now() ? value.key : undefined;
  }

  private identity: { userId: string; sessionId: string } | undefined;

  get continuityId(): string | undefined {
    return this.persistent ? this.identity?.sessionId : undefined;
  }

  constructor(private readonly client: SupabaseClient, private readonly persistent = false) {
    this.verify = peOnlineSessionVerifier(client);
  }

  private run<T>(action: (generation: number) => Promise<T>): Promise<T> {
    const generation = this.generation;
    const operation = this.queue.then(async () => {
      this.assertCurrent(generation);
      return action(generation);
    });
    this.queue = operation.then(() => undefined, () => undefined);
    return operation;
  }

  private assertCurrent(generation: number): void {
    if (generation !== this.generation) throw new Error('De PE-accountsessie is intussen gewijzigd.');
  }

  private invalidate(): void {
    this.identity = undefined;
    this.pendingMaterial = undefined;
    this.generation += 1;
    this.access.close();
  }

  private async confirm(token: string, generation: number, expectedUser?: string) {
    let identity: typeof this.identity;
    await this.access.confirmOnline(token, async (candidate) => {
      const verified = await this.verify(candidate);
      this.assertCurrent(generation);
      if (expectedUser && verified.userId !== expectedUser) throw new Error('Het PE-account is gewijzigd.');
      if (verified.sessionId) identity = { userId: verified.userId, sessionId: verified.sessionId };
      return verified;
    });
    this.assertCurrent(generation);
    const result = await this.access.requireAccess(token);
    this.assertCurrent(generation);
    this.identity = identity;
    return result;
  }

  async signUp(credentials: AccountCredentials): Promise<{ emailConfirmationRequired: boolean }> {
    this.invalidate();
    return this.run(async (generation) => {
      const { data, error } = await this.client.auth.signUp(credentials);
      this.assertCurrent(generation);
      if (error || !data.user) throw new Error('Het PE-account kon niet worden aangemaakt.');
      if (data.session) await this.prepareMaterial(data.user.id, credentials.password, generation);
      return { emailConfirmationRequired: data.session === null };
    });
  }

  async signIn(credentials: AccountCredentials): Promise<void> {
    this.invalidate();
    return this.run(async (generation) => {
      const { data, error } = await this.client.auth.signInWithPassword(credentials);
      this.assertCurrent(generation);
      if (error || !data.session) throw new Error('Aanmelden bij het PE-account is mislukt.');
      await this.prepareMaterial(data.session.user?.id, credentials.password, generation);
    });
  }

  async factors(): Promise<Factor[]> {
    return this.run(async (generation) => {
      const { data, error } = await this.client.auth.mfa.listFactors();
      this.assertCurrent(generation);
      if (error || !data) throw new Error('De TOTP-factoren konden niet worden opgehaald.');
      return data.totp.filter((factor) => factor.status === 'verified')
        .map((factor) => ({ id: factor.id, name: factor.friendly_name ?? 'Authenticator' }));
    });
  }

  async enrollTotp(): Promise<{ id: string; secret: string; uri: string }> {
    return this.run(async (generation) => {
      const factors = await this.client.auth.mfa.listFactors();
      this.assertCurrent(generation);
      if (factors.error || !factors.data) throw new Error('De TOTP-factoren konden niet worden opgehaald.');
      if (factors.data.totp.some((factor) => factor.status === 'verified')) {
        throw new Error('Gebruik eerst een bestaande TOTP-factor.');
      }
      const { data, error } = await this.client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Personal Ecosystem' });
      this.assertCurrent(generation);
      if (error || !data?.id || !data.totp.secret || !data.totp.uri) throw new Error('TOTP instellen is mislukt.');
      return { id: data.id, secret: data.totp.secret, uri: data.totp.uri };
    });
  }

  async verifyTotp(factorId: string, code: string): Promise<{ userId: string; expiresAt: number }> {
    if (!factorId || !/^\d{6}$/.test(code)) throw new Error('Vul de zescijferige TOTP-code in.');
    return this.run(async (generation) => {
      this.access.close();
      const challenge = await this.client.auth.mfa.challenge({ factorId });
      this.assertCurrent(generation);
      if (challenge.error || !challenge.data) throw new Error('De TOTP-controle kon niet worden gestart.');
      const verified = await this.client.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code });
      this.assertCurrent(generation);
      if (verified.error || !verified.data?.access_token) throw new Error('De TOTP-code kon niet worden bevestigd.');
      return this.confirm(verified.data.access_token, generation);
    });
  }

  /** Restore only an online-verified AAL2 session; never trust browser storage alone. */
  async restoreSession(): Promise<{ userId: string; expiresAt: number } | null> {
    return this.run(async (generation) => {
      this.access.close();
      this.identity = undefined;
      let current = await this.client.auth.getSession();
      this.assertCurrent(generation);
      if (current.error || !current.data.session) return null;
      const expectedUser = current.data.session.user?.id;
      const expiresAt = current.data.session.expires_at;
      if (typeof expiresAt === 'number' && expiresAt * 1000 <= Date.now()) {
        const previousUser = current.data.session.user.id;
        const refreshed = await this.client.auth.refreshSession();
        this.assertCurrent(generation);
        if (refreshed.error || !refreshed.data.session || refreshed.data.session.user.id !== previousUser) return null;
        current = await this.client.auth.getSession();
        this.assertCurrent(generation);
        if (current.data.session?.user.id !== previousUser) return null;
      }
      const token = current.data.session?.access_token;
      if (current.error || !token) return null;
      return this.confirm(token, generation, expectedUser);
    });
  }

  async requireAccess(): Promise<{ userId: string; expiresAt: number }> {
    return this.run(async (generation) => {
      const session = await this.client.auth.getSession();
      this.assertCurrent(generation);
      if (session.error || !session.data.session) {
        this.access.close();
        throw new Error('De PE-sessie ontbreekt.');
      }
      const result = await this.access.requireAccess(session.data.session.access_token);
      this.assertCurrent(generation);
      return result;
    });
  }

  /** Refresh only while the previously verified AAL2 token is still valid. */
  async refreshSession(): Promise<{ userId: string; expiresAt: number }> {
    return this.run(async (generation) => {
      const current = await this.client.auth.getSession();
      this.assertCurrent(generation);
      const token = current.data.session?.access_token;
      if (current.error || !token) {
        this.access.close();
        throw new Error('De PE-sessie ontbreekt.');
      }

      // Require the exact previously verified token; a peer rotation must be handled separately.
      const previous = await this.access.requireAccess(token);
      this.assertCurrent(generation);
      const oldClaims = await this.client.auth.getClaims(token);
      this.assertCurrent(generation);
      const sessionId = oldClaims.data?.claims.session_id;
      if (oldClaims.error || typeof sessionId !== 'string' || !sessionId) {
        this.access.close();
        throw new Error('De PE-sessie kon niet worden gecontroleerd.');
      }

      const refreshed = await this.client.auth.refreshSession();
      this.assertCurrent(generation);
      const newToken = refreshed.data.session?.access_token;
      if (refreshed.error || !newToken) throw new Error('De PE-sessie kon niet worden vernieuwd.');

      await this.access.confirmOnline(newToken, async (candidate) => {
        const verified = await this.verify(candidate);
        this.assertCurrent(generation);
        const newClaims = await this.client.auth.getClaims(candidate);
        this.assertCurrent(generation);
        if (newClaims.error || newClaims.data?.claims.session_id !== sessionId || verified.userId !== previous.userId) {
          throw new Error('De vernieuwde PE-sessie hoort niet bij dezelfde gebruiker en sessie.');
        }
        return verified;
      });
      this.assertCurrent(generation);
      return this.access.requireAccess(newToken);
    });
  }

  /** Revalidate a peer-rotated token against the already verified account. */
  async revalidateSession(expectedUserId: string): Promise<{ userId: string; expiresAt: number }> {
    return this.run(async (generation) => {
      this.access.close();
      const current = await this.client.auth.getSession();
      this.assertCurrent(generation);
      const token = current.data.session?.access_token;
      const previous = this.identity;
      if (current.error || !token || !previous || previous.userId !== expectedUserId) throw new Error('De PE-sessie ontbreekt.');
      await this.access.confirmOnline(token, async (candidate) => {
        const verified = await this.verify(candidate);
        this.assertCurrent(generation);
        if (verified.userId !== expectedUserId || verified.sessionId !== previous.sessionId) throw new Error('Het PE-account is gewijzigd.');
        return verified;
      });
      this.assertCurrent(generation);
      return this.access.requireAccess(token);
    });
  }

  /** Observe sign-out across clients sharing the PE auth storage namespace. */
  onSessionEnded(listener: () => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (this.identity && session && session.user.id !== this.identity.userId)) {
        this.invalidate();
        listener();
      }
    });
    return () => data.subscription.unsubscribe();
  }

  async signOut(): Promise<void> {
    this.invalidate();
    return this.run(async () => {
      const { error } = await this.client.auth.signOut({ scope: 'local' });
      if (error) throw new Error('De PE-sessie kon niet worden beëindigd.');
    });
  }
}
