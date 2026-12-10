import { appScope, installableAppFor, type InstallableApp } from './installableApps';
import type { ModuleId } from './modules';

/** Service worker van een app: het dashboard houdt `/sw.js` (scope `/`), elke andere app krijgt `<pad>/sw.js` met eigen scope en eigen caches. */
export const serviceWorkerPath = (app: InstallableApp) => `${appScope(app)}sw.js`;

interface RegisterOptions {
  confirmUpdate?: (message: string) => boolean;
  reload?: () => void;
}

/** Registreert alleen de service worker van de app die de gebruiker opent; overige apps blijven onaangeroerd. */
export async function registerAppServiceWorker(module: ModuleId, options: RegisterOptions = {}): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
  const app = installableAppFor(module);
  const confirmUpdate = options.confirmUpdate ?? ((message: string) => window.confirm(message));
  const reload = options.reload ?? (() => window.location.reload());
  const registration = await navigator.serviceWorker.register(serviceWorkerPath(app), { scope: appScope(app) });
  const offerUpdate = (worker: ServiceWorker | null) => {
    if (!worker || !navigator.serviceWorker.controller) return;
    if (!confirmUpdate(`Er is een bijgewerkte versie van ${app.name} beschikbaar. Nu vernieuwen?`)) return;
    navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
    worker.postMessage({ type: 'SKIP_WAITING' });
  };
  offerUpdate(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed') offerUpdate(installing);
    });
  });
  return registration;
}
