import { StrictMode, Suspense, lazy, useEffect, useState, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import '@ecosystem/ui/styles.css';
import '@ecosystem/hub/theme.css';
import './life.css';
import { Capture } from './Capture';
import { captureGlobalErrors, createLogger } from '@ecosystem/core';
import { ErrorBoundary, LoadingState, type ModuleLink } from '@ecosystem/ui';
import { moduleForPath, moduleLinksFor, type ModuleId } from './modules';
import { installableAppFor, manifestPath, pngIconPath } from './installableApps';
import { registerAppServiceWorker } from './serviceWorker';
import { REMINDERS_CHANGED } from './reminders/events';
import { CENTRAL_RESTORE_CHANNEL, CENTRAL_RESTORE_TAB_ID, recoverCentralRestoreAtStartup } from './restore';

const log = createLogger('ecosystem');
captureGlobalErrors(window, log);

// Oud adres van het dagboek (voor ADR 0033): Dagboek hoort nu bij Lichaam & Dagboek.
if (/^\/dagboek(\/|$)/.test(window.location.pathname)) {
  window.location.replace(`/lichaam${window.location.pathname}${window.location.search}${window.location.hash}`);
}

// Eén service worker per app, met eigen scope en cache (ADR 0033); alleen in productiebuilds.
if (import.meta.env.PROD) void registerAppServiceWorker(moduleForPath(window.location.pathname)).catch((cause: unknown) => log.warn('Service worker niet geregistreerd', { cause }));

// Elke module wordt pas geladen als je hem opent (ADR 0020, G-4).
const loaders: Record<ModuleId, () => Promise<{ default: ComponentType<{ links: ModuleLink[] }> }>> = {
  dashboard: () => import('./modules/dashboard'),
  groei: () => import('./modules/groei'),
  kennis: () => import('./modules/kennis'),
  financien: () => import('./modules/financien'),
  sport: () => import('./modules/sport'),
  kracht: () => import('./modules/kracht'),
  duur: () => import('./modules/duur'),
  quest: () => import('./modules/quest'),
  lichaam: () => import('./modules/lichaam'),
  voeding: () => import('./modules/voeding'),
  dagboek: () => import('./modules/dagboek'),
  backup: () => import('./BackupApp')
};

// Optie A: elke groep modules is los te installeren. Het manifest volgt de module die je opent.
function applyInstallableApp(module: ModuleId): void {
  const app = installableAppFor(module);
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', manifestPath(app));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', app.color);
  document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', pngIconPath(app, '192'));
}

applyInstallableApp(moduleForPath(window.location.pathname));

if (typeof BroadcastChannel === 'function') {
  const restoreChannel = new BroadcastChannel(CENTRAL_RESTORE_CHANNEL);
  restoreChannel.onmessage = (event: MessageEvent<{ sourceTabId?: string }>) => {
    if (event.data?.sourceTabId !== CENTRAL_RESTORE_TAB_ID) window.location.reload();
  };
}

const VAULT_MODE = import.meta.env.VITE_PE_VAULT === '1';
const lazyModules = Object.fromEntries(
  (Object.keys(loaders) as ModuleId[]).map((id) => [id, lazy(loaders[id])])
) as unknown as Record<ModuleId, ComponentType<{ links: ModuleLink[] }>>;

/**
 * P-6: de gegevenssleutel staat alleen in het geheugen (ADR 0031 § 2). In de kluisbuild wisselt een link
 * naar een andere module daarom binnen de pagina in plaats van met een herlaad; anders zou elke
 * modulewissel de kluis sluiten. De gewone build gebruikt volledige paginanavigatie bij modulewissels.
 */
function useActiveModule(): ModuleId {
  const [active, setActive] = useState<ModuleId>(() => moduleForPath(window.location.pathname));
  useEffect(() => applyInstallableApp(active), [active]);
  useEffect(() => {
    const onPopState = () => setActive(moduleForPath(window.location.pathname));
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || /^\/(manifests|icons|assets|api)\//.test(url.pathname)) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      if (!VAULT_MODE && moduleForPath(url.pathname) !== moduleForPath(window.location.pathname)) return;
      event.preventDefault();
      window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
      // De router van de module luistert naar popstate; zo volgt hij ook een link binnen dezelfde module.
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', onPopState);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return active;
}

/** Teller bij Dashboard in de modulebalk: aantal herinneringen (ADR 0022). Wordt pas na het laden van de module berekend. */
function Shell() {
  const active = useActiveModule();
  const ActiveModule = lazyModules[active];
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    const run = () => {
      void import('./reminders/input')
        .then((module) => module.countVisibleReminders())
        .then((next) => alive && setCount(next));
    };
    const first = window.setTimeout(run, 800);
    const interval = window.setInterval(() => document.visibilityState === 'visible' && run(), 5 * 60_000);
    const onVisible = () => document.visibilityState === 'visible' && run();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(REMINDERS_CHANGED, run);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(REMINDERS_CHANGED, run);
    };
  }, []);
  const links = moduleLinksFor(active).map((link) =>
    link.href === '/' && count > 0 ? { ...link, badge: count, badgeLabel: `${count} ${count === 1 ? 'herinnering' : 'herinneringen'}` } : link
  );
  return <><Capture/><ActiveModule key={active} links={links} /></>;
}

function RestoreRecoveryGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setReady(false);
    setError('');
    void recoverCentralRestoreAtStartup()
      .then(() => active && setReady(true))
      .catch((cause: unknown) => active && setError(cause instanceof Error ? cause.message : 'De herstelstatus kon niet worden gecontroleerd.'));
    return () => { active = false; };
  }, [attempt]);

  if (error) {
    return (
      <main style={{ maxWidth: 680, margin: '48px auto', padding: '0 16px' }}>
        <h1>Herstel van back-up vereist</h1>
        <p role="alert">{error}</p>
        <p>Je gegevens zijn geblokkeerd totdat de oorspronkelijke toestand is teruggezet. Wis je browsergegevens niet.</p>
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>Herstel opnieuw proberen</button>
      </main>
    );
  }
  if (!ready) return <main role="status" style={{ padding: 32 }}>Herstelstatus controleren…</main>;
  return <>{children}</>;
}

// P-6: de kluis staat alleen in builds met VITE_PE_VAULT=1 aan; productie verandert pas na vrijgave van P-6.
const VaultGate = import.meta.env.VITE_PE_VAULT === '1'
  ? lazy(() => import('./vault/VaultEntry').then((module) => ({ default: module.VaultEntry })))
  : null;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RestoreRecoveryGate>
      <ErrorBoundary onError={(error) => log.error('Renderfout', error)}>
        <Suspense fallback={<LoadingState />}>
          {VaultGate ? <VaultGate><Shell /></VaultGate> : <Shell />}
        </Suspense>
      </ErrorBoundary>
    </RestoreRecoveryGate>
  </StrictMode>
);
