import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccountGate } from './AccountGate';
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
    fireEvent.click(await screen.findByRole('button', { name: 'Authenticator' }));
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
    fireEvent.click(await screen.findByRole('button', { name: 'Authenticator' }));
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
