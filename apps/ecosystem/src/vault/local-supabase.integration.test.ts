// @vitest-environment node
import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { TOTP } from 'otpauth';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { LocalSupabaseSync, localSyncClient } from '../../../../tools/p5-integration/local-sync';
import { createVault, decryptRecord, encryptRecord, unlockWithRecoveryCode } from './crypto';
import { SessionAccess, type OnlineSessionVerifier } from './sessionAccess';
import { createPeAuthClient, peOnlineSessionVerifier } from './peAuth';
import { PeSyncTransport } from './peSyncTransport';
import { PeVaultTransport } from './peVaultTransport';
import { PeAccount } from './peAccount';
import { openEncryptedSyncAdapter } from './encryptedSyncAdapter';
import { openSyncJournal } from './syncJournal';
import { canonicalJson, emptySyncState, syncOnce, type LocalAdapter, type LocalRecord } from './sync';

const url = process.env.P5_LOCAL_URL;
const key = process.env.P5_LOCAL_PUBLISHABLE_KEY;

function device(initial: LocalRecord[] = []): LocalAdapter & { records: Map<string, LocalRecord> } {
  const records = new Map(initial.map((record) => [`${record.module}|${record.id}`, record]));
  return {
    records,
    async list() { return [...records.values()]; },
    async apply(record) {
      const id = `${record.module}|${record.id}`;
      if (record.value === null) records.delete(id);
      else records.set(id, record);
    },
    async applyIfUnchanged(record, expectedValue) {
      const id = `${record.module}|${record.id}`;
      if (canonicalJson(records.get(id)?.value ?? null) !== canonicalJson(expectedValue)) return false;
      if (record.value === null) records.delete(id);
      else records.set(id, record);
      return true;
    }
  };
}

describe('lokale Supabase syncadapter', () => {
  it('weigert externe endpoints', () => {
    expect(() => localSyncClient('https://example.invalid', 'x')).toThrow(/loopback/);
    expect(() => localSyncClient('http://localhost.example.invalid', 'x')).toThrow(/loopback/);
    expect(() => new LocalSupabaseSync(createClient('https://example.invalid', 'x'), 'synthetisch')).toThrow(/lokale synctestclient/);
  });

  it('weigert onveilige endpoints en niet-PE-authclients', () => {
    expect(() => createPeAuthClient('http://example.invalid', 'x')).toThrow('endpoint');
    expect(() => createPeAuthClient('http://localhost.example.invalid', 'x')).toThrow('endpoint');
    expect(() => createPeAuthClient('https://example.invalid/path', 'x')).toThrow('endpoint');
    expect(() => createPeAuthClient('https://example.invalid', 'sb_secret_example')).toThrow('publieke');
    const serviceKey = `e30.${btoa(JSON.stringify({ role: 'service_role' }))}.eA`;
    expect(() => createPeAuthClient('https://example.invalid', serviceKey)).toThrow('publieke');
    expect(() => peOnlineSessionVerifier(createClient('https://example.invalid', 'x'))).toThrow('PE-authclient');
  });

  it.skipIf(!url || !key)('maakt een PE-account, stelt TOTP in en meldt opnieuw aan', async () => {
    const client = createPeAuthClient(url!, key!);
    const account = new PeAccount(client);
    const credentials = { email: `p6-${randomUUID()}@example.invalid`, password: randomBytes(32).toString('base64url') };
    try {
      expect(await account.signUp(credentials)).toEqual({ emailConfirmationRequired: false });
      await expect(account.requireAccess()).rejects.toThrow('online bevestigde');
      expect(await account.factors()).toEqual([]);
      const factor = await account.enrollTotp();
      await expect(account.verifyTotp(factor.id, 'geen-code')).rejects.toThrow('zescijferige');
      const totp = new TOTP({ secret: factor.secret });
      const firstSession = await account.verifyTotp(factor.id, totp.generate());
      expect(await account.requireAccess()).toEqual(firstSession);
      await expect(account.enrollTotp()).rejects.toThrow('bestaande TOTP');
      await account.signOut();
      await expect(account.requireAccess()).rejects.toThrow('ontbreekt');
      await account.signIn(credentials);
      await expect(account.requireAccess()).rejects.toThrow('online bevestigde');
      expect((await account.factors()).map((item) => item.id)).toContain(factor.id);
      const nextSession = await account.verifyTotp(factor.id, totp.generate());
      expect(nextSession.userId).toBe(firstSession.userId);
      expect(await account.requireAccess()).toEqual(nextSession);
      const refreshedSession = await account.refreshSession();
      expect(refreshedSession.userId).toBe(nextSession.userId);
      expect(refreshedSession.expiresAt).toBeGreaterThanOrEqual(nextSession.expiresAt);
      expect(await account.requireAccess()).toEqual(refreshedSession);

      const getUser = client.auth.getUser.bind(client.auth);
      let start!: () => void;
      let finish!: () => void;
      const entered = new Promise<void>((resolve) => { start = resolve; });
      const blocked = new Promise<void>((resolve) => { finish = resolve; });
      const spy = vi.spyOn(client.auth, 'getUser').mockImplementation(async (token) => {
        start();
        await blocked;
        return getUser(token);
      });
      try {
        const verification = account.verifyTotp(factor.id, totp.generate());
        await entered;
        const logout = account.signOut();
        finish();
        await expect(verification).rejects.toThrow('gewijzigd');
        await logout;
        await expect(account.requireAccess()).rejects.toThrow('ontbreekt');
      } finally {
        finish();
        spy.mockRestore();
      }
    } finally {
      await account.signOut();
    }
  }, 30_000);

  it.skipIf(!url || !key)('bevestigt de exacte PE-sessie en TOTP online', async () => {
    const client = createPeAuthClient(url!, key!);
    const credentials = { email: `p6-${randomUUID()}@example.invalid`, password: randomBytes(32).toString('base64url') };
    const signup = await client.auth.signUp(credentials);
    expect(signup.error).toBeNull();
    expect(signup.data.session).not.toBeNull();
    const access = new SessionAccess();
    const verify = peOnlineSessionVerifier(client);
    const transport = new PeSyncTransport(client, signup.data.user!.id);
    const vaultTransport = new PeVaultTransport(client, signup.data.user!.id);
    await expect(access.confirmOnline(signup.data.session!.access_token, verify)).rejects.toThrow('aal2');
    await expect(transport.pull(0)).rejects.toThrow('TOTP');
    await expect(vaultTransport.read()).rejects.toThrow('TOTP');
    const factor = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'synthetische test' });
    expect(factor.error).toBeNull();
    const challenge = await client.auth.mfa.challenge({ factorId: factor.data!.id });
    expect(challenge.error).toBeNull();
    const verified = await client.auth.mfa.verify({
      factorId: factor.data!.id,
      challengeId: challenge.data!.id,
      code: new TOTP({ secret: factor.data!.totp.secret }).generate()
    });
    expect(verified.error).toBeNull();
    const token = verified.data!.access_token;
    await access.confirmOnline(token, verify);
    expect(await access.requireAccess(token)).toMatchObject({ userId: signup.data.user!.id });
    await expect(verify(signup.data.session!.access_token)).rejects.toThrow('gewijzigd');
    expect(await vaultTransport.read()).toBeNull();
    const { vault, recoveryCode, dek } = await createVault('synthetisch kluiswachtwoord');
    const realGetUser = client.auth.getUser.bind(client.auth);
    let checks = 0;
    const spy = vi.spyOn(client.auth, 'getUser').mockImplementation(async (token) => {
      checks += 1;
      if (checks === 2) throw new Error('synthetische verbindingsfout');
      return realGetUser(token);
    });
    try {
      await expect(vaultTransport.create(vault)).rejects.toThrow('uitkomst is mogelijk onbekend');
    } finally {
      spy.mockRestore();
    }
    expect(await vaultTransport.read()).toEqual(vault);
    await expect(vaultTransport.create(vault)).rejects.toThrow('mogelijk onbekend');
    const reopened = await unlockWithRecoveryCode((await vaultTransport.read())!, recoveryCode);
    const proof = await encryptRecord(dek, 'groei', 'abcdefghijklmnopqrstuv', 1, { value: 'synthetisch' });
    expect(await decryptRecord(reopened, proof)).toEqual({ value: 'synthetisch' });
    const synthetic = device([
      { module: 'groei', id: 'local-1', value: { text: 'proef 1' } },
      { module: 'groei', id: 'local-2', value: { text: 'proef 2' } },
      { module: 'groei', id: 'local-3', value: { text: 'proef 3' } }
    ]);
    expect((await syncOnce({ dek, local: synthetic, server: transport, state: emptySyncState() })).pushed).toBe(3);
    const pulled = await transport.pull(0);
    expect(pulled.items).toHaveLength(3);
    const old = pulled.items[0]!;
    const payload = await decryptRecord(dek, old) as { id: string; value: unknown };
    const update = await encryptRecord(dek, old.module, old.itemId, 2, payload);
    expect((await transport.put(update, 1)).ok).toBe(true);
    expect((await transport.put(update, 1)).ok).toBe(false);
    await expect(new PeSyncTransport(client, randomUUID()).pull(0)).rejects.toThrow('juiste PE-sessie');
    const other = createPeAuthClient(url!, key!);
    const otherSignup = await other.auth.signUp({
      email: `p6-${randomUUID()}@example.invalid`, password: randomBytes(32).toString('base64url')
    });
    expect(otherSignup.error).toBeNull();
    const otherFactor = await other.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'synthetische test' });
    expect(otherFactor.error).toBeNull();
    const otherChallenge = await other.auth.mfa.challenge({ factorId: otherFactor.data!.id });
    expect(otherChallenge.error).toBeNull();
    const otherVerified = await other.auth.mfa.verify({
      factorId: otherFactor.data!.id, challengeId: otherChallenge.data!.id,
      code: new TOTP({ secret: otherFactor.data!.totp.secret }).generate()
    });
    expect(otherVerified.error).toBeNull();
    expect(await new PeSyncTransport(other, otherSignup.data.user!.id).pull(0)).toEqual({ items: [], cursor: 0 });
    expect(await new PeVaultTransport(other, otherSignup.data.user!.id).read()).toBeNull();
    await expect(new PeVaultTransport(other, signup.data.user!.id).read()).rejects.toThrow('juiste PE-sessie');
    expect((await other.auth.signOut({ scope: 'local' })).error).toBeNull();
    expect((await client.auth.signOut({ scope: 'local' })).error).toBeNull();
    access.close();
    await expect(transport.pull(0)).rejects.toThrow('ontbreekt');
    await expect(verify(token)).rejects.toThrow('gewijzigd');
    await expect(access.requireAccess(token)).rejects.toThrow('online bevestigde');
  }, 30_000);

  it.skipIf(!url || !key)('herstelt een onderbroken ronde met echte lokale opslag en PE-transport', async () => {
    const queues = new Map<string, Promise<void>>();
    vi.stubGlobal('indexedDB', new IDBFactory());
    vi.stubGlobal('navigator', {
      locks: {
        request: async (name: string, _options: LockOptions, operation: () => Promise<unknown>) => {
          const previous = queues.get(name) ?? Promise.resolve();
          let release!: () => void;
          const current = new Promise<void>((resolve) => { release = resolve; });
          queues.set(name, previous.then(() => current));
          await previous;
          try { return await operation(); } finally { release(); }
        }
      }
    });
    const client = createPeAuthClient(url!, key!);
    let adapter: Awaited<ReturnType<typeof openEncryptedSyncAdapter>> | undefined;
    let journal: Awaited<ReturnType<typeof openSyncJournal>> | undefined;
    try {
      const signup = await client.auth.signUp({
        email: `p6-${randomUUID()}@example.invalid`, password: randomBytes(32).toString('base64url')
      });
      expect(signup.error).toBeNull();
      const userId = signup.data.user!.id;
      const factor = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'synthetische test' });
      expect(factor.error).toBeNull();
      const challenge = await client.auth.mfa.challenge({ factorId: factor.data!.id });
      expect(challenge.error).toBeNull();
      const verification = await client.auth.mfa.verify({
        factorId: factor.data!.id, challengeId: challenge.data!.id,
        code: new TOTP({ secret: factor.data!.totp.secret }).generate()
      });
      expect(verification.error).toBeNull();
      const { vault, dek } = await createVault('synthetisch kluiswachtwoord');
      await new PeVaultTransport(client, userId).create(vault);
      const server = new PeSyncTransport(client, userId);
      const config = { appId: 'groei', databaseName: 'synthetic-e2e-sync', version: 1, stores: ['items'], migrations: {} };
      const keyProvider = { getKey: () => dek };
      adapter = await openEncryptedSyncAdapter([config], keyProvider);
      journal = await openSyncJournal(userId, keyProvider);
      await journal.initialize();
      const id = JSON.stringify(['items', 'synthetisch']);
      const original = { module: 'groei', id, value: { id: 'synthetisch', text: 'eerste waarde' } };
      const changed = { ...original, value: { id: 'synthetisch', text: 'nieuwe waarde' } };
      await adapter.apply(original);
      expect((await journal.run({ local: adapter, server })).pushed).toBe(1);
      await adapter.apply(changed);
      const local = adapter;
      await expect(journal.run({
        local,
        server: {
          pull: (cursor) => server.pull(cursor),
          async put(item, expectedVersion) {
            const result = await server.put(item, expectedVersion);
            expect(result.ok).toBe(true);
            await local.apply(original);
            throw new Error('synthetisch verlies van schrijfbevestiging');
          }
        }
      })).rejects.toThrow('schrijfbevestiging');
      expect((await journal.read()).inProgress).toBe(true);
      journal.close();
      journal = await openSyncJournal(userId, keyProvider);
      const recovered = await journal.recover({ local, server });
      expect(recovered.conflicts).toMatchObject([{ module: 'groei', id, local: original.value, server: changed.value }]);
      expect(await local.list()).toEqual([original]);
      await journal.resolve({ local, module: 'groei', id, choice: 'local' });
      expect((await journal.run({ local, server })).pushed).toBe(1);
      expect((await server.pull(0)).items[0]!.version).toBe(3);
    } finally {
      journal?.close();
      adapter?.close();
      try {
        const signedOut = await client.auth.signOut({ scope: 'local' });
        if (signedOut.error) throw signedOut.error;
      } finally {
        vi.unstubAllGlobals();
      }
    }
  }, 30_000);

  it.skipIf(!url || !key)('synchroniseert alleen synthetische gegevens met lokale Auth en P-5', async () => {
    const client = localSyncClient(url!, key!);
    const email = `p6-${randomUUID()}@example.invalid`;
    const password = randomBytes(32).toString('base64url');
    const signup = await client.auth.signUp({ email, password });
    expect(signup.error).toBeNull();
    const id = signup.data.user!.id;
    const access = new SessionAccess();
    const verifySession: OnlineSessionVerifier = async (token) => {
      const session = await client.auth.getSession();
      const user = await client.auth.getUser(token);
      const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      const level = assurance.data?.currentLevel === 'aal2' ? 'aal2' : assurance.data?.currentLevel === 'aal1' ? 'aal1' : null;
      if (session.error || user.error || assurance.error || session.data.session?.access_token !== token ||
          session.data.session.user.id !== user.data.user?.id || !session.data.session.expires_at ||
          !level) {
        throw new Error('Lokale accountsessie kon niet worden bevestigd.');
      }
      return { userId: user.data.user.id, assurance: level, expiresAt: session.data.session.expires_at };
    };
    await expect(access.confirmOnline(signup.data.session!.access_token, verifySession)).rejects.toThrow('aal2');
    const server = new LocalSupabaseSync(client, id);
    await expect(server.pull(0)).rejects.toThrow(/aal2/);

    const factor = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'synthetische test' });
    expect(factor.error).toBeNull();
    const challenge = await client.auth.mfa.challenge({ factorId: factor.data!.id });
    expect(challenge.error).toBeNull();
    const code = new TOTP({ secret: factor.data!.totp.secret }).generate();
    const verify = await client.auth.mfa.verify({ factorId: factor.data!.id, challengeId: challenge.data!.id, code });
    expect(verify.error).toBeNull();
    await access.confirmOnline(verify.data!.access_token, verifySession);
    expect(await access.requireAccess(verify.data!.access_token)).toMatchObject({ userId: id });
    const wrapped = { iv: 'AAAAAAAAAAAAAAAA', wrapped: 'A'.repeat(64) };
    const vault = await client.schema('pe').from('vaults').insert({
      user_id: id, format: 1, kdf: 'PBKDF2-SHA-256', kdf_iterations: 600000,
      password_salt: 'AAAAAAAAAAAAAAAAAAAAAA==', recovery_salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
      wrapped_dek_password: wrapped, wrapped_dek_recovery: wrapped
    });
    expect(vault.error).toBeNull();

    const dek = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const laptop = device([
      { module: 'groei', id: 'synthetisch-1', value: { text: 'proef 1' } },
      { module: 'groei', id: 'synthetisch-2', value: { text: 'proef 2' } },
      { module: 'groei', id: 'synthetisch-3', value: { text: 'proef 3' } }
    ]);
    const phone = device();
    const first = await syncOnce({ dek, server, local: laptop, state: emptySyncState() });
    expect(first.pushed).toBe(3);
    const pulled = await server.pull(0);
    expect(pulled.items).toHaveLength(3);
    expect(pulled.cursor).toBe(3);
    expect(JSON.stringify(pulled)).not.toContain('synthetisch-');
    const second = await syncOnce({ dek, server, local: phone, state: emptySyncState() });
    expect(second.pulled).toBe(3);
    expect(phone.records.get('groei|synthetisch-2')?.value).toEqual({ text: 'proef 2' });

    const other = localSyncClient(url!, key!);
    const otherSignup = await other.auth.signUp({
      email: `p6-${randomUUID()}@example.invalid`, password: randomBytes(32).toString('base64url')
    });
    expect(otherSignup.error).toBeNull();
    const otherFactor = await other.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'synthetische test' });
    expect(otherFactor.error).toBeNull();
    const otherChallenge = await other.auth.mfa.challenge({ factorId: otherFactor.data!.id });
    expect(otherChallenge.error).toBeNull();
    const otherVerify = await other.auth.mfa.verify({
      factorId: otherFactor.data!.id,
      challengeId: otherChallenge.data!.id,
      code: new TOTP({ secret: otherFactor.data!.totp.secret }).generate()
    });
    expect(otherVerify.error).toBeNull();
    const otherServer = new LocalSupabaseSync(other, otherSignup.data.user!.id);
    expect(await otherServer.pull(0)).toEqual({ items: [], cursor: 0 });

    const stale = pulled.items[0]!;
    const payload = await decryptRecord(dek, stale) as { id: string };
    const update = await encryptRecord(dek, stale.module, stale.itemId, 2, { id: payload.id, value: 'server' });
    expect(await server.put(update, 1)).toEqual({ ok: true, seq: 4 });
    const conflict = await server.put(update, 1);
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) expect(conflict.current.version).toBe(2);
    await phone.apply({ module: 'groei', id: 'synthetisch-2', value: null });
    const deletion = await syncOnce({ dek, server, local: phone, state: second.state });
    expect(deletion.pushed).toBe(1);
    const tombstones = await server.pull(3);
    expect(tombstones.items.some((record) => record.deleted)).toBe(true);
    await expect(new LocalSupabaseSync(client, randomUUID()).pull(0)).rejects.toThrow(/andere gebruiker/);
    expect((await client.auth.signOut({ scope: 'local' })).error).toBeNull();
    access.close();
    await expect(access.requireAccess(verify.data!.access_token)).rejects.toThrow('online bevestigde');
    await expect(server.pull(0)).rejects.toThrow(/testsessie/);
  }, 30_000);
});
