import { useState, type PropsWithChildren } from 'react';
import { PeLogin } from './PeLogin';

type Account = Parameters<typeof PeLogin>[0]['account'];

/**
 * P-6 (F1-02): aanmelden met TOTP (aal2) vóór de kluis opent (ADR 0030).
 * `account === null` betekent bewust geen accountpoort (alleen lokale testbuild).
 * Sessievernieuwing (F1-03) en vergrendelen bij sessieverlies (F1-04) volgen afzonderlijk:
 * deze poort controleert alleen het moment van openen.
 */
export function AccountGate({ account, children }: PropsWithChildren<{ account: Account | null }>) {
  const [verified, setVerified] = useState(false);
  if (!account || verified) return <>{children}</>;
  return (
    <main className="vault-screen" style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px' }}>
      <PeLogin account={account} onVerified={() => setVerified(true)} />
    </main>
  );
}
