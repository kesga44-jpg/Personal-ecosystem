import { useEffect, useState, type PropsWithChildren } from 'react';
import { PeLogin } from './PeLogin';
import type { PeAccount } from './peAccount';

type Account = Parameters<typeof PeLogin>[0]['account'] & Partial<Pick<PeAccount, 'restoreSession'>>;

/** Restore only verified sessions. The vault remains a separate security boundary. */
export function AccountGate({ account, children }: PropsWithChildren<{ account: Account | null }>) {
  const [verifiedAccount, setVerifiedAccount] = useState<Account | null>(null);
  const [checkedAccount, setCheckedAccount] = useState<Account | null>(null);

  useEffect(() => {
    let active = true;
    if (!account?.restoreSession) return;
    void account.restoreSession().then(
      (session) => { if (active && session) setVerifiedAccount(account); },
      () => { /* Invalid or unavailable session: require normal login. */ }
    ).finally(() => { if (active) setCheckedAccount(account); });
    return () => { active = false; };
  }, [account]);

  if (!account || verifiedAccount === account) return <>{children}</>;
  if (account.restoreSession && checkedAccount !== account) {
    return <main className="vault-screen"><p role="status">Sessie controleren…</p></main>;
  }
  return (
    <main className="vault-screen" style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px' }}>
      <PeLogin account={account} onVerified={() => setVerifiedAccount(account)} />
    </main>
  );
}
