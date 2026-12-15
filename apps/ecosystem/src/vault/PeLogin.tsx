import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Card, ErrorBanner, Field, PageHeader } from '@ecosystem/ui';
import { createLoginUnlock } from './loginUnlock';
import { loadVaultOwner, loadVaultRecord } from './localData';
import type { PeAccount } from './peAccount';

type Account = Pick<PeAccount, 'signIn' | 'signUp' | 'factors' | 'enrollTotp' | 'verifyTotp'> & Partial<Pick<PeAccount, 'signOut'>>;
type Factor = Awaited<ReturnType<Account['factors']>>[number];
type Enrollment = Awaited<ReturnType<Account['enrollTotp']>>;
type Phase =
  | { name: 'credentials' }
  | { name: 'factors'; factors: Factor[] }
  | { name: 'enrolled'; enrollment: Enrollment }
  | { name: 'verify'; factor: Factor };

/** Alleen het aanmeldscherm; de caller moet kluis en sessieverval afzonderlijk bewaken. */
export function PeLogin({ account, onVerified }: {
  account: Account;
  onVerified(session: { userId: string; expiresAt: number }, key?: CryptoKey): void;
}) {
  const [phase, setPhase] = useState<Phase>({ name: 'credentials' });
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const handoff = useRef(createLoginUnlock());
  const preparedRecord = useRef<string | null>(null);
  const alive = useRef(false);
  const pending = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; handoff.current.clear(); };
  }, []);

  async function run(action: () => Promise<void>): Promise<void> {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (cause) {
      handoff.current.clear();
      if (alive.current) setError(cause instanceof Error ? cause.message : 'De accountactie is mislukt.');
    } finally {
      pending.current = false;
      if (alive.current) setBusy(false);
    }
  }

  async function showFactors(selectSingle = false): Promise<void> {
    const factors = await account.factors();
    if (alive.current) {
      const factor = factors.length === 1 ? factors[0] : undefined;
      setPhase(selectSingle && factor ? { name: 'verify', factor } : { name: 'factors', factors });
    }
  }

  async function submitCredentials(event: FormEvent): Promise<void> {
    event.preventDefault();
    const credentials = { email, password };
    setPassword('');
    await run(async () => {
      if (mode === 'signUp') {
        if (credentials.password.length < 12) throw new Error('Gebruik minimaal 12 tekens voor je accountwachtwoord.');
        const result = await account.signUp(credentials);
        if (result.emailConfirmationRequired) {
          if (alive.current) {
            setMode('signIn');
            setNotice('Bevestig eerst je e-mailadres en meld je daarna aan.');
          }
          return;
        }
      } else {
        await account.signIn(credentials);
        if (alive.current) {
          preparedRecord.current = null;
          try {
            const owner = loadVaultOwner();
            const vault = loadVaultRecord();
            if (owner && vault && await handoff.current.prepare(owner, vault, credentials.password)) {
              preparedRecord.current = JSON.stringify(vault);
            }
          } catch {
            handoff.current.clear();
          }
        }
      }
      await showFactors(true);
    });
  }

  async function cancelVerification(): Promise<void> {
    handoff.current.clear();
    preparedRecord.current = null;
    setCode('');
    setPassword('');
    await run(async () => {
      await account.signOut?.();
      if (alive.current) setPhase({ name: 'credentials' });
    });
  }

  async function submitCode(event: FormEvent, factorId: string): Promise<void> {
    event.preventDefault();
    const entered = code;
    setCode('');
    await run(async () => {
      const session = await account.verifyTotp(factorId, entered);
      if (alive.current) {
        setPhase({ name: 'credentials' });
        let key = handoff.current.consume(session.userId);
        try {
          if (preparedRecord.current !== JSON.stringify(loadVaultRecord()) || loadVaultOwner() !== session.userId) key = undefined;
        } catch { key = undefined; }
        preparedRecord.current = null;
        if (key) onVerified(session, key); else onVerified(session);
      }
    });
  }

  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px' }}>
      <PageHeader eyebrow="Personal Ecosystem" title={mode === 'signIn' ? 'Welkom terug' : 'Maak je account aan'} description="Eén account voor je Personal Ecosystem." />
      <Card>
        {phase.name === 'credentials' && (
          <form onSubmit={(event) => void submitCredentials(event)}>
            <Field label="E-mailadres"><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
            <Field label="Accountwachtwoord"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'} required value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
            <label><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} /> Wachtwoord tonen</label>
            <Button type="submit" disabled={busy}>{busy ? 'Even geduld…' : mode === 'signIn' ? 'Inloggen' : 'Account aanmaken'}</Button>{' '}
            <Button type="button" variant="secondary" disabled={busy} onClick={() => { setPassword(''); setError(''); setNotice(''); setMode(mode === 'signIn' ? 'signUp' : 'signIn'); }}>
              {mode === 'signIn' ? 'Nieuw account' : 'Ik heb al een account'}
            </Button>
          </form>
        )}
        {phase.name === 'factors' && (
          <>
            <h2>Authenticator</h2>
            {phase.factors.length === 0 ? (
              <>
                <p>Stel eerst een authenticator in voor dit PE-account.</p>
                <Button type="button" disabled={busy} onClick={() => void run(async () => {
                  const enrollment = await account.enrollTotp();
                  if (alive.current) setPhase({ name: 'enrolled', enrollment });
                })}>Authenticator instellen</Button>
              </>
            ) : (
              <>
                <p>Kies je authenticator om verder te gaan.</p>
                {phase.factors.map((factor) => (
                  <p key={factor.id}><Button type="button" variant="secondary" disabled={busy} onClick={() => { setCode(''); setPhase({ name: 'verify', factor }); }}>{factor.name}</Button></p>
                ))}
              </>
            )}
          </>
        )}
        {(phase.name === 'enrolled' || phase.name === 'verify') && (
          <>
            <h2>{phase.name === 'enrolled' ? 'Authenticator instellen' : 'Authenticatorcode'}</h2>
            {phase.name === 'enrolled' && (
              <>
                <p>Voer deze instelsleutel in je authenticator in. Deel hem niet en bewaar hem niet in de chat.</p>
                <p><code aria-label="Authenticator-instelsleutel">{phase.enrollment.secret}</code></p>
              </>
            )}
            <form onSubmit={(event) => void submitCode(event, phase.name === 'enrolled' ? phase.enrollment.id : phase.factor.id)}>
              <Field label="Zescijferige code"><input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={code} onChange={(event) => setCode(event.target.value)} /></Field>
              <Button type="submit" disabled={busy}>Code controleren</Button>{' '}
              {phase.name === 'verify' && <Button type="button" variant="secondary" disabled={busy} onClick={() => void run(showFactors)}>Andere authenticator</Button>}
            </form>
          </>
        )}
        {phase.name !== 'credentials' && <p><Button type="button" variant="secondary" disabled={busy} onClick={() => void cancelVerification()}>Terug naar inloggen</Button></p>}
        {notice && <p role="status">{notice}</p>}
        {error && <ErrorBanner message={error} />}
      </Card>
    </main>
  );
}
