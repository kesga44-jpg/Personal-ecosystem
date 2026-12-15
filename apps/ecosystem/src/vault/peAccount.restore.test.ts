import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PeAccount } from './peAccount';

const { verify } = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('./peAuth', () => ({ peOnlineSessionVerifier: () => verify }));

function setup(token: string | null = 'test-token') {
  verify.mockReset();
  const getSession = vi.fn(async () => ({
    data: { session: token ? { access_token: token } : null },
    error: null
  }));
  const account = new PeAccount({ auth: { getSession } } as unknown as SupabaseClient);
  return account;
}

describe('PE session restoration', () => {
  it('restores an online verified unexpired AAL2 session', async () => {
    const account = setup();
    const evidence = { userId: 'test-user', assurance: 'aal2', expiresAt: Math.floor(Date.now() / 1000) + 600 };
    verify.mockResolvedValue(evidence);
    await expect(account.restoreSession()).resolves.toEqual({ userId: evidence.userId, expiresAt: evidence.expiresAt });
    expect(verify).toHaveBeenCalledWith('test-token');
    await expect(account.requireAccess()).resolves.toMatchObject({ userId: evidence.userId });
  });

  it('does not restore a missing session', async () => {
    const account = setup(null);
    await expect(account.restoreSession()).resolves.toBeNull();
    expect(verify).not.toHaveBeenCalled();
    await expect(account.requireAccess()).rejects.toThrow();
  });

  it.each(['aal1', 'expired', 'offline'])('rejects %s evidence', async (kind) => {
    const account = setup();
    if (kind === 'offline') verify.mockRejectedValue(new Error('offline'));
    else verify.mockResolvedValue({
      userId: 'test-user',
      assurance: kind === 'aal1' ? 'aal1' : 'aal2',
      expiresAt: Math.floor(Date.now() / 1000) + (kind === 'expired' ? -60 : 600)
    });
    await expect(account.restoreSession()).rejects.toThrow();
    await expect(account.requireAccess()).rejects.toThrow();
  });
});

describe('PE peer session revalidation', () => {
  it.each(['same', 'other', 'replaced', 'aal1', 'offline'])('handles %s peer evidence', async (kind) => {
    const account = setup();
    const expiresAt = Math.floor(Date.now() / 1000) + 600;
    verify.mockResolvedValue({ userId: 'test-user', sessionId: 'original', assurance: 'aal2', expiresAt });
    await account.restoreSession();
    if (kind === 'offline') verify.mockRejectedValue(new Error('offline'));
    else verify.mockResolvedValue({ sessionId: kind === 'replaced' ? 'different' : 'original', userId: kind === 'other' ? 'other-user' : 'test-user', assurance: kind === 'aal1' ? 'aal1' : 'aal2', expiresAt });
    if (kind === 'same') {
      await expect(account.revalidateSession('test-user')).resolves.toEqual({ userId: 'test-user', expiresAt });
      await expect(account.requireAccess()).resolves.toMatchObject({ userId: 'test-user' });
    } else {
      await expect(account.revalidateSession('test-user')).rejects.toThrow();
      await expect(account.requireAccess()).rejects.toThrow();
    }
  });
});

describe('expired PE restart', () => {
  it.each(['test-user', 'another'])('checks the refreshed user %s before granting access', async (id) => {
    verify.mockReset();
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const fresh = { data: { session: { user: { id }, access_token: 'fresh', expires_at: expiresAt } }, error: null };
    const getSession = vi.fn().mockResolvedValueOnce({
      data: { session: { user: { id: 'test-user' }, access_token: 'old', expires_at: 1 } }, error: null
    }).mockResolvedValue(fresh);
    const refreshSession = vi.fn().mockResolvedValue(fresh);
    verify.mockResolvedValue({ userId: id, sessionId: 'original', assurance: 'aal2', expiresAt });
    const account = new PeAccount({ auth: { getSession, refreshSession } } as unknown as SupabaseClient, true);
    const restored = await account.restoreSession();
    expect(refreshSession).toHaveBeenCalledTimes(1);
    if (id === 'test-user') {
      expect(restored).toEqual({ userId: id, expiresAt });
      expect(verify).toHaveBeenCalledWith('fresh');
      expect(account.continuityId).toBe('original');
    } else {
      expect(restored).toBeNull();
      expect(account.continuityId).toBeUndefined();
      expect(verify).not.toHaveBeenCalled();
    }
  });
});
