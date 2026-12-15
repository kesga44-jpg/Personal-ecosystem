import { useMemo, type PropsWithChildren } from 'react';
import { AccountGate } from './AccountGate';
import { createPeAccountFromEnv } from './accountConfig';
import { VaultGate } from './VaultGate';

/** Ingang van de kluisbuild: eerst account + TOTP (indien geconfigureerd), daarna de lokale kluis. */
export function VaultEntry({ children }: PropsWithChildren) {
  const setup = useMemo(() => {
    try {
      return { account: createPeAccountFromEnv(import.meta.env), error: '' };
    } catch (cause) {
      return { account: null, error: cause instanceof Error ? cause.message : 'Ongeldige PE-accountconfiguratie.' };
    }
  }, []);

  if (setup.error) {
    return (
      <main className="vault-screen" role="alert" style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px' }}>
        <h1>Account niet beschikbaar</h1>
        <p>{setup.error}</p>
      </main>
    );
  }
  return (
    <AccountGate account={setup.account}>
      <VaultGate {...(setup.account ? { onSignOut: () => setup.account!.signOut() } : {})}>{children}</VaultGate>
    </AccountGate>
  );
}
