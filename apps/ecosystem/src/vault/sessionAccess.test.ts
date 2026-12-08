// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SessionAccess, type OnlineSessionVerifier } from './sessionAccess';

const verify: OnlineSessionVerifier = async () => ({ userId: 'synthetisch', assurance: 'aal2', expiresAt: 100 });

describe('lokale toegang tijdens een accountsessie', () => {
  it('vereist online verificatie en weigert aal1 of een verlopen sessie', async () => {
    const access = new SessionAccess(() => 50_000);
    await expect(access.requireAccess('test-token')).rejects.toThrow('online bevestigde');
    await expect(access.confirmOnline('test-token', async () => ({ userId: 'synthetisch', assurance: 'aal1', expiresAt: 100 }))).rejects.toThrow('aal2');
    await expect(access.confirmOnline('test-token', async () => ({ userId: 'synthetisch', assurance: 'aal2', expiresAt: 50 }))).rejects.toThrow('verlopen');
    await expect(access.requireAccess('test-token')).rejects.toThrow('online bevestigde');
  });

  it('laat alleen het online bevestigde token toe tot de exacte vervaltijd', async () => {
    let time = 50_000;
    const access = new SessionAccess(() => time);
    await access.confirmOnline('test-token', verify);
    expect(await access.requireAccess('test-token')).toEqual({ userId: 'synthetisch', expiresAt: 100 });
    time = 99_999;
    await expect(access.requireAccess('test-token')).resolves.toMatchObject({ userId: 'synthetisch' });
    time = 100_000;
    await expect(access.requireAccess('test-token')).rejects.toThrow('verlopen');
  });

  it('weigert een veranderd token en accepteert een vernieuwd token pas na online verificatie', async () => {
    const access = new SessionAccess(() => 50_000);
    await access.confirmOnline('eerste-token', verify);
    await expect(access.requireAccess('nieuw-token')).rejects.toThrow('gewijzigd');
    await expect(access.requireAccess('eerste-token')).rejects.toThrow('online bevestigde');
    await access.confirmOnline('nieuw-token', verify);
    await expect(access.requireAccess('nieuw-token')).resolves.toMatchObject({ userId: 'synthetisch' });
    await expect(access.requireAccess('')).rejects.toThrow('online bevestigde');
    await expect(access.requireAccess('nieuw-token')).rejects.toThrow('online bevestigde');
  });

  it('sluit toegang bij teruggedraaide klok of mislukte online verificatie', async () => {
    let time = 50_000;
    const access = new SessionAccess(() => time);
    await access.confirmOnline('test-token', verify);
    time = 49_999;
    await expect(access.requireAccess('test-token')).rejects.toThrow('verlopen of gewijzigd');
    time = 50_000;
    await access.confirmOnline('test-token', verify);
    await expect(access.confirmOnline('nieuw-token', async () => { throw new Error('offline'); })).rejects.toThrow('offline');
    await expect(access.requireAccess('test-token')).rejects.toThrow('online bevestigde');
  });

  it('heropent een afgesloten sessie niet als een oude verificatie later terugkomt', async () => {
    const access = new SessionAccess(() => 50_000);
    let complete!: (value: Awaited<ReturnType<OnlineSessionVerifier>>) => void;
    const pending = access.confirmOnline('test-token', () => new Promise((resolve) => { complete = resolve; }));
    access.close();
    complete({ userId: 'synthetisch', assurance: 'aal2', expiresAt: 100 });
    await expect(pending).rejects.toThrow('intussen gewijzigd');
    await expect(access.requireAccess('test-token')).rejects.toThrow('online bevestigde');
  });
});
