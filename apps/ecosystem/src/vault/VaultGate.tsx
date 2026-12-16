import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PropsWithChildren } from 'react';
import { installDatabaseOpener } from '@ecosystem/storage';
import { Button, Card, ErrorBanner, Field, PageHeader } from '@ecosystem/ui';
import { ACTIVITY_KEY, VAULT_RECORD_KEY, VAULT_SETTINGS_KEY, remember, recall, forget, touch, expireIdleActivity, hasRecentActivity, subscribeToVaultStorage } from './localData';
import { useAccountMaterial, useContinuityId, useLoginKey, useVerifiedAccountId } from './AccountGate';
import { bindVaultOwner, loadVaultOwner } from './localData';
import { changePassword, type VaultRecord } from './crypto';
import { endLogoutBarrier, resumeInterruptedLogout } from './lifecycle';
import { encryptedOpener, exportPlaintextBackup, migrateModulesToEncrypted, plaintextRecordCounts, defaultOpeners, type ModuleMigrationReport } from './encryptedModules';
import { installLocalValueBackend } from '../localValues';
import { browserLogoutBarrier, defaultLocalDataDeletionAdapters, deletePersonalEcosystemLocalDataWithinLock, loadInactivityMinutes, loadVaultRecord, openSealedValues, PERSONAL_ECOSYSTEM_DATABASE_CONFIGS, saveInactivityMinutes, saveVaultRecord, type SealedValues } from './localData';
import { discardPendingInput, PendingInputError, savePendingInput } from '../pendingInput';
import { MAX_INACTIVITY_TIMEOUT_MINUTES, MIN_INACTIVITY_TIMEOUT_MINUTES, VaultSession, type RecoveryCodeSaveMethod } from './session';

/**
 * P-6, stap 5 (deel 1): kluis aanmaken en openen in de app (ADR 0029 § 1, ADR 0031 § 2 en § 3).
 *
 * - Sessieherstel vereist hetzelfde geverifieerde account, dezelfde sessie en dezelfde kluis.
 * - Zolang de kluis dicht is, wordt geen module geladen of getoond.
 * - Vergrendelen: handmatig of na een ingestelde periode van inactiviteit. Mislukt het opslaan van
 *   openstaande invoer, dan blijft de kluis open en kiest de gebruiker.
 *
 * Alleen actief in een build met `VITE_PE_VAULT=1`; productie blijft ongewijzigd tot P-6 is vrijgegeven.
 */
type Phase =
  | { name: 'starting' }
  | { name: 'setup' }
  | { name: 'recovery'; code: string; saved: RecoveryCodeSaveMethod | null }
  | { name: 'locked'; vault: VaultRecord }
  | { name: 'migrate'; vault: VaultRecord; counts: Record<string, number>; backedUp: boolean; reports: ModuleMigrationReport[] | null }
  | { name: 'unlocked'; vault: VaultRecord };

const configs = Object.values(PERSONAL_ECOSYSTEM_DATABASE_CONFIGS);
const totalOf = (counts: Record<string, number>) => Object.values(counts).reduce((sum, count) => sum + count, 0);

/** Zolang de kluis dicht is, valt er niets te lezen of te schrijven (geen onversleutelde terugval). */
const lockedValues = {
  get: () => null,
  set: () => { throw new Error('De kluis is vergrendeld.'); }
};

const INACTIVITY_CHOICES = [0, 5, 10, 15, 30, 45, 60].filter((minutes) => minutes === 0 || (minutes >= MIN_INACTIVITY_TIMEOUT_MINUTES && minutes <= MAX_INACTIVITY_TIMEOUT_MINUTES));

function message(cause: unknown): string {
  if (cause instanceof Error && cause.name === 'OperationError') return 'Dit wachtwoord of deze herstelcode klopt niet.';
  return cause instanceof Error ? cause.message : 'Onbekende fout.';
}

export function VaultGate({ children, onSignOut }: PropsWithChildren<{ onSignOut?: () => Promise<void> }>) {
  const userId = useVerifiedAccountId();
  const takeMaterial = useAccountMaterial();
  const material = useRef<CryptoKey | undefined>(undefined);
  const [checking, setChecking] = useState(true);
  const continuityId = useContinuityId();
  const binding = useCallback((vault: VaultRecord) => userId && continuityId
    ? JSON.stringify([userId, continuityId, vault]) : '', [userId, continuityId]);
  const consumeLoginKey = useLoginKey();
  const activityId = useRef<string | undefined>(undefined);
  const lifetime = useRef(0);
  const attemptedLoginUnlock = useRef(false);
  const [phase, setPhase] = useState<Phase>({ name: 'starting' });
  const [showAccount, setShowAccount] = useState(false);
  const barrier = useMemo(() => browserLogoutBarrier(), []);

  // Een afmelding die tijdens het wissen stopte, wordt eerst afgerond (P-6, ADR 0030 § 3), vóór er iets opent.
  useEffect(() => {
    let alive = true;
    void resumeInterruptedLogout({
      barrier,
      clearLocalPersonalEcosystemCache: () => deletePersonalEcosystemLocalDataWithinLock(defaultLocalDataDeletionAdapters()).then(() => undefined)
    })
      .then(() => {
        if (!alive) return;
        const owner = loadVaultOwner();
        if (owner !== null && owner !== userId) throw new Error('Deze lokale kluis hoort bij een ander account.');
        const vault = loadVaultRecord();
        setPhase(vault ? { name: 'locked', vault } : { name: 'setup' });
      })
      .catch((cause: unknown) => { if (alive) setError(message(cause)); });
    return () => { alive = false; };
  }, [barrier, userId]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockFailure, setLockFailure] = useState('');
  const [generation, setGeneration] = useState(0);
  const [lockMinutes, setLockMinutes] = useState(() => loadInactivityMinutes());
  const pendingVault = useRef<VaultRecord | null>(null);
  const sealedValues = useRef<SealedValues | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const session = useMemo(() => new VaultSession({
    prepareToLock: async (reason) => {
      await savePendingInput();
      await sealedValues.current?.flush();
      if (continuityId) {
        // An idle tab locks locally even when another tab is still active.
        const id = activityId.current;
        activityId.current = undefined;
        const clear = reason === 'inactivity' ? expireIdleActivity(id, loadInactivityMinutes()) : forget();
        await clear.catch(() => undefined);
      }
    },
    clearDecryptedState: () => {
      installDatabaseOpener(null);
      installLocalValueBackend(lockedValues);
      sealedValues.current = null;
      const current = phaseRef.current;
      if (current.name === 'unlocked' || current.name === 'migrate') setPhase({ name: 'locked', vault: current.vault });
      setGeneration((value) => value + 1);
    },
    onAutomaticLockFailure: (cause) => setLockFailure(message(cause)),
    inactivityTimeoutMinutes: loadInactivityMinutes()
  }), [continuityId]);

  useEffect(() => {
    if (phase.name !== 'unlocked') return;
    let last = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - last < 1000) return;
      last = now;
      session.recordActivity();
      if (activityId.current) touch(activityId.current);
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    for (const event of events) window.addEventListener(event, onActivity, { passive: true });
    return () => { for (const event of events) window.removeEventListener(event, onActivity); };
  }, [phase.name, session]);

  useEffect(() => subscribeToVaultStorage((key) => {
    if (key === VAULT_SETTINGS_KEY) {
      const minutes = loadInactivityMinutes();
      session.setInactivityTimeout(minutes);
      setLockMinutes(minutes);
    }
    const activityChanged = key === ACTIVITY_KEY && activityId.current && !hasRecentActivity(activityId.current, 0);
    if (activityChanged || key === VAULT_RECORD_KEY || key === null) {
      lifetime.current++;
      activityId.current = undefined;
      if (session.status !== 'locked') session.revoke();
      if (key === VAULT_RECORD_KEY || key === null) {
        try {
          const vault = loadVaultRecord();
          setPhase(vault ? { name: 'locked', vault } : { name: 'starting' });
        } catch (cause) {
          setPhase({ name: 'starting' });
          setError(message(cause));
        }
      }
    }
  }), [session]);

  async function changeLockMinutes(minutes: number, vault: VaultRecord) {
    saveInactivityMinutes(minutes);
    session.setInactivityTimeout(minutes);
    setLockMinutes(minutes);
    const currentBinding = binding(vault);
    if (currentBinding && session.isUnlocked) {
      activityId.current = await remember(currentBinding, session.getKey(), minutes);
    }
  }

  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }, []);

  /** Na openen: alle modules op versleutelde opslag; eerst overzetten als er nog onversleutelde records zijn. */
  const opened = useCallback(async (vault: VaultRecord) => {
    if (userId) {
      try { bindVaultOwner(userId); } catch (cause) { session.revoke(); throw cause; }
    }
    // Na een afgeronde afmelding mogen schrijven en sync pas weer na een nieuwe, geopende kluis.
    if (barrier.read() === 'cleared') endLogoutBarrier(barrier);
    installDatabaseOpener(encryptedOpener({ getKey: () => session.getKey() }));
    const values = await openSealedValues(() => session.getKey());
    if (!session.isUnlocked) return;
    sealedValues.current = values;
    installLocalValueBackend(values);
    const counts = await plaintextRecordCounts(configs);
    if (!session.isUnlocked) return;
    if (binding(vault)) {
      activityId.current = await remember(binding(vault), session.getKey()).catch(() => undefined);
      if (!session.isUnlocked) return;
    }
    attemptedLoginUnlock.current = true;
    setChecking(false);
    setPhase(totalOf(counts) > 0 ? { name: 'migrate', vault, counts, backedUp: false, reports: null } : { name: 'unlocked', vault });
  }, [session, barrier, userId, binding]);

  useEffect(() => {
    installLocalValueBackend(lockedValues);
    return () => {
      material.current = undefined;
      lifetime.current++;
      session.revoke();
      installDatabaseOpener(null);
      installLocalValueBackend(lockedValues);
    };
  }, [session]);

  useEffect(() => {
    if (phase.name === 'setup' && userId && onSignOut && !attemptedLoginUnlock.current) {
      attemptedLoginUnlock.current = true;
      const secret = takeMaterial();
      if (secret) void run(async () => {
        const created = await session.beginSetup(secret);
        pendingVault.current = created.vault;
        setPhase({ name: 'recovery', code: created.recoveryCode, saved: null });
      });
      setChecking(false);
      return;
    }
    if (phase.name !== 'locked' || attemptedLoginUnlock.current) return;
    attemptedLoginUnlock.current = true;
    const loginKey = consumeLoginKey();
    const candidate = takeMaterial();
    if (!userId || loadVaultOwner() !== userId || (!loginKey && !continuityId)) {
      material.current = candidate;
      setChecking(false);
      return;
    }
    const signal = lifetime.current;
    void run(async () => {
      try {
        const key = loginKey ?? await recall(binding(phase.vault), loadInactivityMinutes()).catch(() => undefined);
        if (signal !== lifetime.current) return;
        if (!key) { material.current = candidate; return; }
        if (loadVaultOwner() !== userId || JSON.stringify(loadVaultRecord()) !== JSON.stringify(phase.vault)) {
          throw new Error('De lokale kluis is gewijzigd. Open de kluis opnieuw.');
        }
        session.unlockWithSessionKey(key);
        await opened(phase.vault);
      } catch (cause) {
        session.revoke();
        throw cause;
      } finally { setChecking(false); }
    });
  }, [takeMaterial, onSignOut, phase, consumeLoginKey, userId, session, opened, run, continuityId, binding]);

  const lock = useCallback(async () => {
    setLockFailure('');
    try {
      await session.lock('manual');
    } catch (cause) {
      setLockFailure(cause instanceof PendingInputError ? cause.message : message(cause));
    }
  }, [session]);

  async function connect(proof: { password: string } | { recoveryCode: string }) {
    if (phase.name !== 'locked') return;
    const owner = loadVaultOwner();
    const previous = phase.vault;
    const next = material.current ? await changePassword(previous, proof, material.current) : previous;
    if ('password' in proof) await session.unlockWithPassword(previous, proof.password);
    else await session.unlockWithRecoveryCode(previous, proof.recoveryCode);
    try {
      if (owner !== loadVaultOwner() || (owner && owner !== userId) || JSON.stringify(previous) !== JSON.stringify(loadVaultRecord())) {
        throw new Error('De gegevens zijn gewijzigd. Heropen de app.');
      }
      if (next !== previous) saveVaultRecord(next);
      material.current = undefined;
      await opened(next);
    } catch (cause) {
      session.revoke();
      throw cause;
    }
  }

  if (phase.name === 'unlocked') {
    return (
      <>
        {onSignOut ? <details className="pe-account">
          <summary>Account</summary>
          <div>
            <strong>Account met Authenticator</strong>
            <a href="/back-up">Back-up en herstel</a>
            <label>Vergrendel na <select value={lockMinutes} onChange={(event) => {
              const minutes = Number(event.target.value);
              void run(() => changeLockMinutes(minutes, phase.vault));
            }}>{INACTIVITY_CHOICES.map(minutes => <option key={minutes} value={minutes}>{minutes === 0 ? 'Nooit' : `${minutes} min`}</option>)}</select></label>
            <Button disabled={busy} onClick={() => void lock()}>Vergrendelen</Button>
            <Button disabled={busy} onClick={() => void run(async () => {
              await session.lock('manual');
              await onSignOut();
            })}>Uitloggen</Button>
          </div>
        </details> : <div className="vault-bar" role="region" aria-label="Kluis" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'flex-end', padding: '6px 12px', fontSize: '0.85rem' }}>
          <span>Kluis open</span>
          <label>
            Automatisch vergrendelen na{' '}
            <select
              aria-label="Automatisch vergrendelen na"
              value={lockMinutes}
              onChange={(event) => {
                const minutes = Number(event.target.value);
                void run(() => changeLockMinutes(minutes, phase.vault));
              }}
            >
              {INACTIVITY_CHOICES.map((minutes) => <option key={minutes} value={minutes}>{minutes === 0 ? 'Nooit' : `${minutes} min`}</option>)}
            </select>
          </label>
          <Button variant="secondary" type="button" onClick={() => setShowAccount((value) => !value)}>{showAccount ? 'Kluisbeheer sluiten' : 'Kluis beheren'}</Button>
          <Button variant="secondary" type="button" onClick={() => void lock()}>Vergrendelen</Button>
        </div>}
        {!onSignOut && showAccount && (
          <VaultAccount
            onChangePassword={async (current, next, repeat) => {
              if (next !== repeat) throw new Error('De nieuwe wachtwoorden zijn niet gelijk.');
              const updated = await changePassword(phase.vault, { password: current }, next);
              saveVaultRecord(updated);
              setPhase({ name: 'unlocked', vault: updated });
            }}
          />
        )}
        {lockFailure && (
          <div role="alert" className="error-banner">
            <strong>{onSignOut ? 'Nog niet vergrendeld' : 'De kluis is nog open'}</strong>
            <span>{lockFailure}</span>
            <span>
              <Button type="button" variant="secondary" onClick={() => void lock()}>Opnieuw proberen</Button>{' '}
              <Button type="button" variant="danger" onClick={() => { discardPendingInput(); void lock(); }}>Invoer weggooien en vergrendelen</Button>
            </span>
          </div>
        )}
        <div key={generation}>{children}</div>
      </>
    );
  }

  if (phase.name === 'starting') {
    return <main className="vault-screen" style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px' }}><p role="status">Gegevens laden…</p>{error && <ErrorBanner message={error} />}{onSignOut && <Button type="button" variant="secondary" disabled={busy} onClick={() => void run(onSignOut)}>Uitloggen</Button>}</main>;
  }

  return (
    <main className="vault-screen" style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px' }}>
      {phase.name === 'setup' && onSignOut && !checking && !busy && <Card>
        <p>Log opnieuw in om dit apparaat te koppelen. Gebruik een accountwachtwoord van minimaal 12 tekens.</p>
        {error && <ErrorBanner message={error} />}
        <Button onClick={() => void run(onSignOut)}>Terug naar inloggen</Button>
      </Card>}
      {phase.name === 'setup' && !onSignOut && (
        <SetupForm
          busy={busy}
          error={error}
          onSubmit={(password, repeat) => run(async () => {
            if (password !== repeat) throw new Error('De wachtwoorden zijn niet gelijk.');
            const created = await session.beginSetup(password);
            pendingVault.current = created.vault;
            setPhase({ name: 'recovery', code: created.recoveryCode, saved: null });
          })}
        />
      )}
      {phase.name === 'recovery' && (
        <RecoveryStep
          code={phase.code}
          saved={phase.saved}
          busy={busy}
          error={error}
          onSaved={(method) => {
            session.acknowledgeRecoveryCodeSaved(method);
            setPhase({ ...phase, saved: method });
          }}
          onConfirm={(entered) => run(async () => {
            if (loadVaultRecord() || (loadVaultOwner() && loadVaultOwner() !== userId)) {
              throw new Error('Dit apparaat is inmiddels gekoppeld. Heropen de app.');
            }
            await session.confirmRecoveryCode(entered);
            const vault = pendingVault.current!;
            saveVaultRecord(vault);
            pendingVault.current = null;
            await opened(vault);
          })}
          onCancel={() => {
            session.cancelSetup();
            pendingVault.current = null;
            setError('');
            setPhase({ name: 'setup' });
          }}
        />
      )}
      {phase.name === 'migrate' && (
        <MigrationStep
          phase={phase}
          busy={busy}
          error={error}
          onBackup={() => run(async () => {
            const url = URL.createObjectURL(new Blob([await exportPlaintextBackup(configs)], { type: 'application/json' }));
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `personal-ecosystem-voor-versleuteling-${new Date().toISOString().slice(0, 10)}.json`;
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setPhase({ ...phase, backedUp: true });
          })}
          onMigrate={() => run(async () => {
            const reports = await migrateModulesToEncrypted(configs, defaultOpeners({ getKey: () => session.getKey() }));
            setPhase({ ...phase, counts: await plaintextRecordCounts(configs), reports });
          })}
          onContinue={() => setPhase({ name: 'unlocked', vault: phase.vault })}
          onLock={() => void lock()}
        />
      )}
      {phase.name === 'locked' && !checking && onSignOut && (
        <Button type="button" variant="secondary" disabled={busy} onClick={() => void run(onSignOut)}>Uitloggen</Button>
      )}
      {phase.name === 'locked' && checking && <p role="status">Account controleren…</p>}
      {phase.name === 'locked' && !checking && (
        <UnlockForm account={!!onSignOut} linking={!!material.current}
          busy={busy}
          error={error}
          onPassword={(password) => run(() => connect({ password }))}
          onRecoveryCode={(code) => run(() => connect({ recoveryCode: code }))}
        />
      )}
    </main>
  );
}

function SetupForm({ busy, error, onSubmit }: { busy: boolean; error: string; onSubmit(password: string, repeat: string): void }) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  return (
    <>
      <PageHeader eyebrow="Personal Ecosystem" title="Kluis aanmaken" description="Je gegevens worden versleuteld met een sleutel die alleen met je kluiswachtwoord of herstelcode te openen is." />
      <Card>
        <form onSubmit={(event: FormEvent) => { event.preventDefault(); onSubmit(password, repeat); }}>
          <Field label="Kluiswachtwoord" hint="Minimaal 12 tekens. Zonder dit wachtwoord of je herstelcode zijn je gegevens niet te openen.">
            <input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="Herhaal kluiswachtwoord">
            <input type="password" autoComplete="new-password" value={repeat} onChange={(event) => setRepeat(event.target.value)} />
          </Field>
          {error && <ErrorBanner message={error} />}
          <Button type="submit" disabled={busy}>{busy ? 'Bezig…' : 'Kluis aanmaken'}</Button>
        </form>
      </Card>
    </>
  );
}

function RecoveryStep({ code, saved, busy, error, onSaved, onConfirm, onCancel }: {
  code: string;
  saved: RecoveryCodeSaveMethod | null;
  busy: boolean;
  error: string;
  onSaved(method: RecoveryCodeSaveMethod): void;
  onConfirm(code: string): void;
  onCancel(): void;
}) {
  const [entered, setEntered] = useState('');
  const [copyError, setCopyError] = useState('');
  const download = () => {
    const url = URL.createObjectURL(new Blob([`Herstelcode Personal Ecosystem\n\n${code}\n\nBewaar deze code op een veilige plek, buiten dit apparaat.\n`], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'herstelcode-personal-ecosystem.txt';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onSaved('download');
  };
  return (
    <>
      <PageHeader eyebrow="Account beveiligen" title="Bewaar je herstelcode" description="Dit is de enige keer dat je hem ziet. Bewaar deze code voor herstel van je versleutelde gegevens." />
      <Card>
        <p><code aria-label="Herstelcode" style={{ fontSize: '1.15rem', letterSpacing: '0.05em', userSelect: 'all' }}>{code}</code></p>
        <p>
          <Button type="button" variant="secondary" onClick={download}>Downloaden</Button>{' '}
          <Button type="button" variant="secondary" onClick={() => { window.print(); onSaved('print'); }}>Afdrukken</Button>{' '}
          <Button type="button" variant="secondary" onClick={() => {
            setCopyError('');
            navigator.clipboard.writeText(code).then(() => onSaved('copy'), () => setCopyError('Kopiëren lukte niet. Download of druk de code af.'));
          }}>Kopiëren</Button>
        </p>
        {copyError && <ErrorBanner message={copyError} />}
        {saved && <p role="status">Herstelcode bewaard ({saved === 'download' ? 'gedownload' : saved === 'print' ? 'afgedrukt' : 'gekopieerd'}).</p>}
        <form onSubmit={(event: FormEvent) => { event.preventDefault(); onConfirm(entered); }}>
          <Field label="Typ de herstelcode ter controle" hint="Bevestig de code om verder te gaan.">
            <input value={entered} onChange={(event) => setEntered(event.target.value)} autoComplete="off" spellCheck={false} disabled={!saved} />
          </Field>
          {error && <ErrorBanner message={error} />}
          <Button type="submit" disabled={busy || !saved}>{busy ? 'Bezig…' : 'Kluis activeren'}</Button>{' '}
          <Button type="button" variant="secondary" onClick={onCancel}>Annuleren</Button>
        </form>
      </Card>
    </>
  );
}

function UnlockForm({ account, linking, busy, error, onPassword, onRecoveryCode }: { account: boolean; linking: boolean; busy: boolean; error: string; onPassword(password: string): void; onRecoveryCode(code: string): void }) {
  const [mode, setMode] = useState<'password' | 'recovery'>('password');
  const [value, setValue] = useState('');
  return (
    <>
      <PageHeader eyebrow="Personal Ecosystem" title={account ? linking ? 'Bestaande gegevens koppelen' : 'Account ontgrendelen' : 'Kluis openen'} description={linking ? 'Bevestig eenmalig je oude wachtwoord of herstelcode. Daarna gebruik je je accountwachtwoord.' : 'Bevestig je wachtwoord om verder te gaan.'} />
      <Card>
        <form onSubmit={(event: FormEvent) => { event.preventDefault(); (mode === 'password' ? onPassword : onRecoveryCode)(value); }}>
          {mode === 'password' ? (
            <Field label={account ? linking ? 'Vorig wachtwoord' : 'Accountwachtwoord' : 'Kluiswachtwoord'}>
              <input type="password" autoComplete="current-password" value={value} onChange={(event) => setValue(event.target.value)} />
            </Field>
          ) : (
            <Field label="Herstelcode">
              <input value={value} autoComplete="off" spellCheck={false} onChange={(event) => setValue(event.target.value)} />
            </Field>
          )}
          {error && <ErrorBanner message={error} />}
          <Button type="submit" disabled={busy || !value}>{busy ? 'Bezig…' : 'Openen'}</Button>{' '}
          <Button type="button" variant="secondary" onClick={() => { setMode(mode === 'password' ? 'recovery' : 'password'); setValue(''); }}>
            {mode === 'password' ? 'Met herstelcode openen' : 'Met wachtwoord openen'}
          </Button>
        </form>
      </Card>
    </>
  );
}

function MigrationStep({ phase, busy, error, onBackup, onMigrate, onContinue, onLock }: {
  phase: Extract<Phase, { name: 'migrate' }>;
  busy: boolean;
  error: string;
  onBackup(): void;
  onMigrate(): void;
  onContinue(): void;
  onLock(): void;
}) {
  const remaining = totalOf(phase.counts);
  const kept = phase.reports?.flatMap((report) => report.kept.map((record) => ({ ...record, appId: report.appId }))) ?? [];
  const migrated = phase.reports?.reduce((sum, report) => sum + report.migrated, 0) ?? 0;
  return (
    <>
      <PageHeader eyebrow="Kluis" title="Gegevens versleutelen" description="Op dit apparaat staan nog gegevens van vóór de versleuteling. Zet ze over voordat je de app gebruikt." />
      <Card>
        <p>Nog onversleuteld: <strong>{remaining}</strong> {remaining === 1 ? 'record' : 'records'}.</p>
        <ol>
          <li>Download eerst een back-up. Dat bestand is <strong>niet versleuteld</strong>; bewaar het veilig of verwijder het na controle.</li>
          <li>Zet daarna over. Elk record wordt versleuteld opgeslagen, teruggelezen en vergeleken; pas dan verdwijnt de onversleutelde versie.</li>
        </ol>
        {error && <ErrorBanner message={error} />}
        <p>
          <Button type="button" variant="secondary" disabled={busy} onClick={onBackup}>Back-up downloaden</Button>{' '}
          <Button type="button" disabled={busy || !phase.backedUp || remaining === 0} onClick={onMigrate}>{busy ? 'Bezig…' : 'Overzetten'}</Button>{' '}
          <Button type="button" variant="secondary" onClick={onLock}>Vergrendelen</Button>
        </p>
        {phase.reports && (
          <div role="status">
            <p>{migrated} {migrated === 1 ? 'record' : 'records'} versleuteld. {kept.length === 0 ? 'Alles is overgezet.' : `${kept.length} ${kept.length === 1 ? 'record bleef' : 'records bleven'} onversleuteld staan:`}</p>
            {kept.length > 0 && (
              <ul>{kept.map((record) => <li key={`${record.appId}/${record.store}/${record.id}`}>{record.appId} · {record.store} · {record.id}: {record.reason}</li>)}</ul>
            )}
          </div>
        )}
        {remaining === 0 && <Button type="button" onClick={onContinue}>Naar de app</Button>}
        {remaining > 0 && kept.length > 0 && (
          <p>
            De records hierboven blijven onversleuteld op dit apparaat staan en zijn in de app niet zichtbaar tot ze zijn overgezet.
            Je kunt het later opnieuw proberen.{' '}
            <Button type="button" variant="secondary" onClick={onContinue}>Toch naar de app</Button>
          </p>
        )}
      </Card>
    </>
  );
}

function VaultAccount({ onChangePassword }: { onChangePassword(current: string, next: string, repeat: string): Promise<void> }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  return (
    <section aria-label="Kluisbeheer" style={{ maxWidth: 640, margin: '0 auto', padding: '16px' }}>
      <Card title="Kluiswachtwoord wijzigen">
        <form onSubmit={(event: FormEvent) => {
          event.preventDefault();
          setBusy(true);
          setError('');
          setStatus('');
          onChangePassword(current, next, repeat)
            .then(() => { setStatus('Kluiswachtwoord gewijzigd. Je herstelcode blijft geldig.'); setCurrent(''); setNext(''); setRepeat(''); })
            .catch((cause: unknown) => setError(message(cause)))
            .finally(() => setBusy(false));
        }}>
          <Field label="Huidig kluiswachtwoord"><input type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} /></Field>
          <Field label="Nieuw kluiswachtwoord" hint="Minimaal 12 tekens."><input type="password" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} /></Field>
          <Field label="Herhaal nieuw kluiswachtwoord"><input type="password" autoComplete="new-password" value={repeat} onChange={(event) => setRepeat(event.target.value)} /></Field>
          {error && <ErrorBanner message={error} />}
          {status && <p role="status">{status}</p>}
          <Button type="submit" disabled={busy || !current || !next}>{busy ? 'Bezig…' : 'Wachtwoord wijzigen'}</Button>
        </form>
      </Card>
      <Card title="Gegevens meenemen">
        <p>Een export bevat al je PE-gegevens <strong>onversleuteld</strong>. Bewaar het bestand veilig.</p>
        <p><a href="/back-up">Naar Back-up en export</a></p>
      </Card>
    </section>
  );
}
