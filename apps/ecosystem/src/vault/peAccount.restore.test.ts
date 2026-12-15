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
