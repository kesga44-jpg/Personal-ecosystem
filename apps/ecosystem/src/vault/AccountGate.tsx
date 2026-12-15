import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { loadVaultRecord, loadVaultOwner } from './localData';
import { forget } from './localData';
import { PeLogin } from './PeLogin';
import type { PeAccount } from './peAccount';

type Account = Parameters<typeof PeLogin>[0]['account'] & Partial<Pick<PeAccount, 'takeMaterial' | 'continuityId' | 'restoreSession' | 'refreshSession' | 'revalidateSession' | 'onSessionEnded' | 'signOut'>>;

const MaterialContext = createContext<() => CryptoKey | undefined>(() => undefined);
export const useAccountMaterial = () => useContext(MaterialContext);
const ContinuityContext = createContext<string | undefined>(undefined);
export const useContinuityId = () => useContext(ContinuityContext);
const VerifiedAccountContext = createContext<string | null>(null);
const LoginKeyContext = createContext<() => CryptoKey | undefined>(() => undefined);
export const useLoginKey = () => useContext(LoginKeyContext);
export const useVerifiedAccountId = () => useContext(VerifiedAccountContext);

/** Restore only verified sessions. The vault remains a separate security boundary. */
export function AccountGate({ account, children }: PropsWithChildren<{ account: Account | null }>) {
  const loginKey = useRef<{ key: CryptoKey; expiresAt: number; record: string; userId: string } | undefined>(undefined);
  const consumeKey = useRef(() => { const value = loginKey.current; loginKey.current = undefined; try { return value && value.expiresAt > Date.now() && value.record === JSON.stringify(loadVaultRecord()) && value.userId === loadVaultOwner() ? value.key : undefined; } catch { return undefined; } }).current;
  useEffect(() => () => { loginKey.current = undefined; }, [account]);
  const [verified, setVerified] = useState<{ account: Account; userId: string; expiresAt: number } | null>(null);
  const [restart, setRestart] = useState(0);
  const [checkedAccount, setCheckedAccount] = useState<Account | null>(null);

  useEffect(() => {
    let active = true;
    if (!account?.restoreSession) return;
    void account.restoreSession().then(
      (session) => { if (active && session) setVerified({ account, userId: session.userId, expiresAt: session.expiresAt }); },
      () => { /* Invalid or unavailable session: require normal login. */ }
    ).finally(() => { if (active) setCheckedAccount(account); });
    return () => { active = false; };
  }, [account, restart]);

  useEffect(() => {
    return account?.onSessionEnded?.(() => { void forget().catch(() => undefined); loginKey.current = undefined; setVerified(null); });
  }, [account]);

  useEffect(() => {
    if (!verified || verified.account !== account) return;
    let active = true;
    const refresh = account.refreshSession?.bind(account);
    const remaining = verified.expiresAt * 1000 - Date.now();
    const delay = Math.max(0, remaining - Math.min(60_000, Math.max(1000, remaining / 2)));
    const timer = refresh ? window.setTimeout(() => {
      if (!active || Date.now() >= verified.expiresAt * 1000) return;
      void refresh().catch(async (cause: unknown) => {
        if (!active || !account.revalidateSession) throw cause;
        return account.revalidateSession(verified.userId);
      }).then(
        (session) => {
          if (!active) return;
          if (session.userId === verified.userId && session.expiresAt > verified.expiresAt) {
            setVerified({ account, userId: session.userId, expiresAt: session.expiresAt });
          } else {
            loginKey.current = undefined;
            setVerified(null);
          }
        },
        () => { if (active) { loginKey.current = undefined; setVerified(null); } }
      );
    }, delay) : undefined;
    const checkExpiry = () => {
      if (!active || Date.now() < verified.expiresAt * 1000) return;
      active = false;
      loginKey.current = undefined;
      setVerified(null);
      // A suspended tab may miss the refresh timer. Hide the vault before any network call.
      if (account.continuityId && account.restoreSession) {
        setCheckedAccount(null);
        setRestart((value) => value + 1);
      }
    };
    const expire = () => {
      if (!active) return;
      const left = verified.expiresAt * 1000 - Date.now();
      if (left > 0) expiry = window.setTimeout(expire, left);
      else checkExpiry();
    };
    let expiry = window.setTimeout(expire, Math.max(0, remaining));
    document.addEventListener('visibilitychange', checkExpiry);
    window.addEventListener('pageshow', checkExpiry);
    window.addEventListener('focus', checkExpiry);
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
      window.clearTimeout(expiry);
      document.removeEventListener('visibilitychange', checkExpiry);
      window.removeEventListener('pageshow', checkExpiry);
      window.removeEventListener('focus', checkExpiry);
    };
  }, [account, verified]);

  if (!account) return <>{children}</>;
  if (verified?.account === account && verified.expiresAt * 1000 > Date.now()) return <div key={verified.userId} style={{ display: 'contents' }}><VerifiedAccountContext.Provider value={verified.userId}><ContinuityContext.Provider value={account.continuityId}><LoginKeyContext.Provider value={consumeKey}><MaterialContext.Provider value={() => account.takeMaterial?.(verified.userId)}>{children}</MaterialContext.Provider></LoginKeyContext.Provider></ContinuityContext.Provider></VerifiedAccountContext.Provider></div>;
  if (account.restoreSession && checkedAccount !== account) {
    return <main className="vault-screen"><p role="status">Sessie controleren…</p></main>;
  }
  return (
    <main className="vault-screen" style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px' }}>
      <PeLogin account={account} onVerified={(session, key) => { loginKey.current = undefined; if (key) { try { loginKey.current = { key, expiresAt: Date.now() + 10_000, record: JSON.stringify(loadVaultRecord()), userId: session.userId }; } catch { /* Fall back to manual unlock. */ } } setVerified({ account, userId: session.userId, expiresAt: session.expiresAt }); }} />
    </main>
  );
}
