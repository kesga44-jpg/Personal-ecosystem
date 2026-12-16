import { VaultGate } from './VaultGate';
import { remember, forget } from './localData';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccountGate, useVerifiedAccountId, useLoginKey } from './AccountGate';
import { createVault, accountMaterial, unlockWithPassword } from './crypto';
import { bindVaultOwner, loadVaultRecord, saveVaultRecord } from './localData';
import { createPeAccountFromEnv } from './accountConfig';

afterEach(cleanup);

function fakeAccount() {
  return {
    signIn: vi.fn(async (_credentials: { email: string; password: string }) => {}),
    signUp: vi.fn(async (_credentials: { email: string; password: string }) => ({ emailConfirmationRequired: false })),
    factors: vi.fn(async () => [{ id: 'factor', name: 'Authenticator' }]),
    enrollTotp: vi.fn(async () => ({ id: 'factor', secret: 'SYNTHETICSECRET', uri: 'otpauth://totp/test' })),
    verifyTotp: vi.fn(async (_id: string, _code: string) => ({ userId: 'synthetic', expiresAt: Math.floor(Date.now() / 1000) + 3600 }))
  };
}

describe('AccountGate', () => {
  it.each(['synthetic', 'other'])('revalidates a peer rotation for %s without accepting a different account', async (userId) => {
    const account = {
      ...fakeAccount(),
      restoreSession: vi.fn(async () => ({ userId: 'synthetic', expiresAt: Date.now() / 1000 + 2 })),
      refreshSession: vi.fn(async () => { throw new Error('Token rotated'); }),
      revalidateSession: vi.fn(async (_expected: string) => ({ userId, expiresAt: Math.floor(Date.now() / 1000) + 3600 }))
    };
    render(<AccountGate account={account}><p>Kluisinhoud</p></AccountGate>);
    await waitFor(() => expect(account.revalidateSession).toHaveBeenCalledWith('synthetic'), { timeout: 2_500 });
    if (userId === 'synthetic') {
      expect(await screen.findByText('Kluisinhoud')).toBeTruthy();
      expect(account.signIn).not.toHaveBeenCalled();
    } else {
      await screen.findByRole('button', { name: 'Inloggen' });
      expect(screen.queryByText('Kluisinhoud')).toBeNull();
    }
  });

  it('rejects an expired session immediately on returning to the app', async () => {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const account = { ...fakeAccount(), restoreSession: vi.fn(async () => ({ userId: 'synthetic', expiresAt })) };
    render(<AccountGate account={account}><p>Kluisinhoud</p></AccountGate>);
    expect(await screen.findByText('Kluisinhoud')).toBeTruthy();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(expiresAt * 1000 + 1);
    try {
      fireEvent(window, new Event('pageshow'));
      await screen.findByRole('button', { name: 'Inloggen' });
      expect(screen.queryByText('Kluisinhoud')).toBeNull();
    } finally { clock.mockRestore(); }
  });

  it('closes restored access at expiry even without a refresh method', async () => {
    const account = { ...fakeAccount(), restoreSession: vi.fn(async () => ({
      userId: 'synthetic', expiresAt: Math.floor(Date.now() / 1000) + 2
    })) };
    render(<AccountGate account={account}><p>Kluisinhoud</p></AccountGate>);
    expect(await screen.findByText('Kluisinhoud')).toBeTruthy();
    await screen.findByRole('button', { name: 'Inloggen' }, { timeout: 5000 });
    expect(screen.queryByText('Kluisinhoud')).toBeNull();
  }, 10000);

  it('closes restored access on a shared sign-out event', async () => {
    let end: (() => void) | undefined;
    const account = { ...fakeAccount(), restoreSession: vi.fn(async () => ({
      userId: 'synthetic', expiresAt: Math.floor(Date.now() / 1000) + 3600
    })), onSessionEnded: (listener: () => void) => { end = listener; return () => { end = undefined; }; } };
    render(<AccountGate account={account}><p>Kluisinhoud</p></AccountGate>);
    expect(await screen.findByText('Kluisinhoud')).toBeTruthy();
    end?.();
    await screen.findByRole('button', { name: 'Inloggen' });
    expect(screen.queryByText('Kluisinhoud')).toBeNull();
  });

  it('delivers the login key only once after verified identity', async () => {
    vi.stubEnv('VITE_PE_AUTH_PERSIST_SESSION', '1');
    const password = 'synthetic-password-for-test';
    const account = fakeAccount();
    const { vault } = await createVault(password);
    saveVaultRecord(vault);
    bindVaultOwner('synthetic');
    const received = vi.fn();
    function Probe() {
      const owner = useVerifiedAccountId();
      const consume = useLoginKey();
      return <button onClick={() => received(owner, consume())}>Consume</button>;
    }
    try {
      render(<AccountGate account={account}><Probe /></AccountGate>);
      fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
      fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: password } });
      fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }));
      await screen.findByLabelText('Zescijferige code');
      expect(screen.queryByText('Consume')).toBeNull();
      fireEvent.change(screen.getByLabelText('Zescijferige code'), { target: { value: '123456' } });
      fireEvent.click(screen.getByRole('button', { name: 'Code controleren' }));
      const button = await screen.findByRole('button', { name: 'Consume' });
      fireEvent.click(button);
      fireEvent.click(button);
      expect(received.mock.calls[0]?.[0]).toBe('synthetic');
      expect(received.mock.calls[0]?.[1]?.extractable).toBe(false);
      expect(received.mock.calls[1]).toEqual(['synthetic', undefined]);
    } finally {
      vi.unstubAllEnvs();
      localStorage.removeItem('personal-ecosystem.vault.record');
      localStorage.removeItem('personal-ecosystem.vault.owner');
    }
  });

  it('herstelt een geldige sessie zonder opnieuw inloggen', async () => {
    const account = { ...fakeAccount(), restoreSession: vi.fn(async () => ({
      userId: 'synthetic', expiresAt: Math.floor(Date.now() / 1000) + 3600
    })) };
    render(<AccountGate account={account}><p>Kluisinhoud</p></AccountGate>);
    expect(await screen.findByText('Kluisinhoud')).toBeTruthy();
    expect(account.signIn).not.toHaveBeenCalled();
  });

  it('vraagt opnieuw om inloggen als geen sessie beschikbaar is', async () => {
    const account = { ...fakeAccount(), restoreSession: vi.fn(async () => null) };
    render(<AccountGate account={account}><p>Kluisinhoud</p></AccountGate>);
    expect(await screen.findByRole('button', { name: 'Inloggen' })).toBeTruthy();
    expect(screen.queryByText('Kluisinhoud')).toBeNull();
  });

  it('toont de kluis pas na aanmelden en TOTP-bevestiging', async () => {
    const account = fakeAccount();
    render(<AccountGate account={account}><p>Kluisinhoud</p></AccountGate>);
    expect(screen.queryByText('Kluisinhoud')).toBeNull();

    fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }));
    await screen.findByLabelText('Zescijferige code');
    expect(screen.queryByText('Kluisinhoud')).toBeNull();
    fireEvent.change(screen.getByLabelText('Zescijferige code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Code controleren' }));

    expect(await screen.findByText('Kluisinhoud')).toBeTruthy();
    expect(account.verifyTotp).toHaveBeenCalledWith('factor', '123456');
  });

  it('blijft gesloten wanneer de TOTP-code wordt geweigerd', async () => {
    const account = fakeAccount();
    account.verifyTotp.mockRejectedValue(new Error('Code onjuist.'));
    render(<AccountGate account={account}><p>Kluisinhoud</p></AccountGate>);
    fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }));
    await screen.findByLabelText('Zescijferige code');
    fireEvent.change(screen.getByLabelText('Zescijferige code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Code controleren' }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Code onjuist.'));
    expect(screen.queryByText('Kluisinhoud')).toBeNull();
  });

  it('opent zonder poort alleen als de accountconfiguratie bewust leeg is', () => {
    render(<AccountGate account={null}><p>Kluisinhoud</p></AccountGate>);
    expect(screen.getByText('Kluisinhoud')).toBeTruthy();
  });
});

describe('createPeAccountFromEnv', () => {
  it('geeft null zonder configuratie', () => {
    expect(createPeAccountFromEnv({})).toBeNull();
    expect(createPeAccountFromEnv({ VITE_PE_AUTH_URL: ' ', VITE_PE_AUTH_KEY: '' })).toBeNull();
  });

  it('weigert een onvolledige of onveilige configuratie', () => {
    expect(() => createPeAccountFromEnv({ VITE_PE_AUTH_URL: 'https://example.invalid' })).toThrow('onvolledig');
    expect(() => createPeAccountFromEnv({ VITE_PE_AUTH_KEY: 'sb_publishable_abc' })).toThrow('onvolledig');
    expect(() => createPeAccountFromEnv({ VITE_PE_AUTH_URL: 'http://example.invalid', VITE_PE_AUTH_KEY: 'sb_publishable_abc' })).toThrow('Ongeldig PE-authenticatieendpoint');
    expect(() => createPeAccountFromEnv({ VITE_PE_AUTH_URL: 'https://example.invalid', VITE_PE_AUTH_KEY: 'sb_secret_abc' })).toThrow('publieke PE-client key');
  });

  it('maakt een account met een geldig publiek endpoint en key', () => {
    expect(createPeAccountFromEnv({ VITE_PE_AUTH_URL: 'https://example.invalid', VITE_PE_AUTH_KEY: 'sb_publishable_abc' })).not.toBeNull();
  });
});

it('reopens the bound vault after restart and respects a manual lock on the next restart', async () => {
  const { vault, dek } = await createVault('synthetic-password-for-test');
  const account = {
    ...fakeAccount(),
    continuityId: 'original',
    restoreSession: vi.fn(async () => ({ userId: 'synthetic', expiresAt: Math.floor(Date.now() / 1000) + 3600 }))
  };
  const open = () => render(<AccountGate account={account}><VaultGate><p>PE inhoud</p></VaultGate></AccountGate>);
  try {
    saveVaultRecord(vault);
    bindVaultOwner('synthetic');
    await remember(JSON.stringify(['synthetic', 'original', vault]), dek);
    const first = open();
    await screen.findByText('PE inhoud', {}, { timeout: 5000 });
    first.unmount();
    const second = open();
    await screen.findByText('PE inhoud', {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: 'Vergrendelen' }));
    await screen.findByText('Kluis openen');
    second.unmount();
    open();
    await screen.findByText('Kluis openen');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Openen' })).toBeTruthy());
    expect(screen.queryByText('PE inhoud')).toBeNull();
  } finally {
    cleanup();
    await forget();
    localStorage.clear();
  }
}, 20000);

it('connects legacy data once and only exposes account controls after verification', async () => {
  const {vault}=await createVault('old-secret-12345');
  const secret=await accountMaterial('current-login-12345');
  const account={
    ...fakeAccount(),
    continuityId:'session',
    takeMaterial:vi.fn(()=>secret),
    restoreSession:vi.fn(async()=>({ userId:'synthetic',expiresAt:Math.floor(Date.now()/1000)+3600 }))
  };
  try {
    saveVaultRecord(vault);
    bindVaultOwner('synthetic');
    render(<AccountGate account={account}><VaultGate onSignOut={async()=>{}}><p>Welkom thuis</p></VaultGate></AccountGate>);
    fireEvent.change(await screen.findByLabelText('Vorig wachtwoord'),{target:{value:'old-secret-12345'}});
    fireEvent.click(screen.getByRole('button',{name:'Openen'}));
    await screen.findByText('Welkom thuis',{}, {timeout:5000});
    expect(screen.queryByText('Kluis open')).toBeNull();
    expect(screen.getByText('Account')).toBeTruthy();
    await expect(unlockWithPassword(loadVaultRecord()!,'current-login-12345')).resolves.toBeTruthy();
  } finally {cleanup();await forget();localStorage.clear();}
},15000);

it('starts recovery setup directly with verified account material on a new profile', async () => {
  localStorage.clear();
  const secret=await accountMaterial('current-login-12345');
  const account={
    ...fakeAccount(),
    continuityId:'session',
    takeMaterial:vi.fn(()=>secret),
    restoreSession:vi.fn(async()=>({ userId:'synthetic',expiresAt:Math.floor(Date.now()/1000)+3600 }))
  };
  try {
    render(<AccountGate account={account}><VaultGate onSignOut={async()=>{}}><p>Welkom thuis</p></VaultGate></AccountGate>);
    await screen.findByText('Bewaar je herstelcode',{}, {timeout:5000});
    expect(screen.queryByLabelText('Kluiswachtwoord')).toBeNull();
    expect(screen.queryByText('Welkom thuis')).toBeNull();
    expect(loadVaultRecord()).toBeNull();
  } finally {cleanup();localStorage.clear();}
},10000);
