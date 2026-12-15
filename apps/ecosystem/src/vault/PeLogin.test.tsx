import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PeLogin } from './PeLogin';

afterEach(cleanup);

function fakeAccount() {
  return {
    signIn: vi.fn(async (_credentials: { email: string; password: string }) => {}),
    signUp: vi.fn(async (_credentials: { email: string; password: string }) => ({ emailConfirmationRequired: false })),
    factors: vi.fn(async () => [] as { id: string; name: string }[]),
    enrollTotp: vi.fn(async () => ({ id: 'factor', secret: 'SYNTHETICSECRET', uri: 'otpauth://totp/test' })),
    verifyTotp: vi.fn(async (_id: string, _code: string) => ({ userId: 'synthetic', expiresAt: 123 }))
  };
}

describe('PE-aanmeldscherm', () => {
  it('annuleert de verificatie en meldt het gedeeltelijk aangemelde account af', async () => {
    const account = { ...fakeAccount(), signOut: vi.fn(async () => {}) };
    account.factors.mockResolvedValue([{ id: 'factor', name: 'Telefoon' }]);
    const onVerified = vi.fn();
    render(<PeLogin account={account} onVerified={onVerified} />);
    fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }));
    await screen.findByLabelText('Zescijferige code');
    fireEvent.click(screen.getByRole('button', { name: 'Terug naar inloggen' }));
    await screen.findByRole('button', { name: 'Inloggen' });
    expect(account.signOut).toHaveBeenCalledTimes(1);
    expect(onVerified).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Accountwachtwoord') as HTMLInputElement).value).toBe('');
  });

  it('toont instelsleutel alleen tijdens TOTP-instelling en geeft pas toegang na controle', async () => {
    const account = fakeAccount();
    const onVerified = vi.fn();
    render(<PeLogin account={account} onVerified={onVerified} />);
    fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Authenticator instellen' }));
    expect((await screen.findByLabelText('Authenticator-instelsleutel')).textContent).toBe('SYNTHETICSECRET');
    expect(onVerified).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Zescijferige code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Code controleren' }));
    await waitFor(() => expect(onVerified).toHaveBeenCalledWith({ userId: 'synthetic', expiresAt: 123 }));
    expect(screen.queryByLabelText('Authenticator-instelsleutel')).toBeNull();
    expect(account.verifyTotp).toHaveBeenCalledWith('factor', '123456');
  });

  it('houdt het scherm gesloten bij een verkeerde code en biedt bestaande factor aan', async () => {
    const account = fakeAccount();
    account.factors.mockResolvedValue([{ id: 'factor', name: 'Mijn authenticator' }]);
    account.verifyTotp.mockRejectedValue(new Error('Code onjuist.'));
    const onVerified = vi.fn();
    render(<PeLogin account={account} onVerified={onVerified} />);
    fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }));
    await screen.findByLabelText('Zescijferige code');
    fireEvent.change(screen.getByLabelText('Zescijferige code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Code controleren' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Code onjuist.');
    expect(onVerified).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Zescijferige code') as HTMLInputElement).value).toBe('');
  });

  it('laat bij meerdere authenticators de gebruiker kiezen', async () => {
    const account = fakeAccount();
    account.factors.mockResolvedValue([{ id: 'one', name: 'Telefoon' }, { id: 'two', name: 'Tablet' }]);
    render(<PeLogin account={account} onVerified={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }));
    expect(await screen.findByRole('button', { name: 'Telefoon' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tablet' }));
    fireEvent.change(screen.getByLabelText('Zescijferige code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Code controleren' }));
    await waitFor(() => expect(account.verifyTotp).toHaveBeenCalledWith('two', '123456'));
  });

  it('vraagt bij vereiste e-mailbevestiging opnieuw aan te melden', async () => {
    const account = fakeAccount();
    account.signUp.mockResolvedValue({ emailConfirmationRequired: true });
    render(<PeLogin account={account} onVerified={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Nieuw account' }));
    fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Account aanmaken' }));
    expect(await screen.findByText(/minimaal 12 tekens/)).toBeTruthy();
    expect(account.signUp).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch-lang' } });
    fireEvent.click(screen.getByRole('button', { name: 'Account aanmaken' }));
    expect((await screen.findByRole('status')).textContent).toContain('Bevestig eerst je e-mailadres');
    expect(account.factors).not.toHaveBeenCalled();
  });

  it('geeft geen toegangscallback nadat het scherm is verwijderd', async () => {
    const account = fakeAccount();
    account.factors.mockResolvedValue([{ id: 'factor', name: 'Mijn authenticator' }]);
    let resolve!: (session: { userId: string; expiresAt: number }) => void;
    account.verifyTotp.mockImplementation(() => new Promise((done) => { resolve = done; }));
    const onVerified = vi.fn();
    const { unmount } = render(<PeLogin account={account} onVerified={onVerified} />);
    fireEvent.change(screen.getByLabelText('E-mailadres'), { target: { value: 'synthetisch@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Accountwachtwoord'), { target: { value: 'synthetisch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }));
    await screen.findByLabelText('Zescijferige code');
    fireEvent.change(screen.getByLabelText('Zescijferige code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Code controleren' }));
    unmount();
    resolve({ userId: 'synthetic', expiresAt: 123 });
    await Promise.resolve();
    await Promise.resolve();
    expect(onVerified).not.toHaveBeenCalled();
  });
});
