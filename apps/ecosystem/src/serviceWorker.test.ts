import { afterEach, describe, expect, it, vi } from 'vitest';
import { installableApps } from './installableApps';
import { registerAppServiceWorker, serviceWorkerPath } from './serviceWorker';

describe('service worker per app', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('geeft elke app een eigen pad; het dashboard houdt /sw.js', () => {
    const paths = installableApps.map(serviceWorkerPath);
    expect(new Set(paths).size).toBe(10);
    expect(paths).toContain('/sw.js');
    expect(serviceWorkerPath(installableApps.find((app) => app.id === 'groei')!)).toBe('/groei/sw.js');
  });

  it('registreert alleen de service worker van de geopende app met eigen scope', async () => {
    const register = vi.fn(async () => ({ waiting: null, addEventListener: vi.fn(), installing: null }));
    vi.stubGlobal('navigator', { serviceWorker: { register, controller: null, addEventListener: vi.fn() } });
    await registerAppServiceWorker('quest');
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith('/quest/sw.js', { scope: '/quest/' });
    await registerAppServiceWorker('backup');
    expect(register).toHaveBeenLastCalledWith('/sw.js', { scope: '/' });
  });

  it('vraagt bij een wachtende update bevestiging en activeert die pas na akkoord', async () => {
    const waiting = { postMessage: vi.fn() };
    const register = vi.fn(async () => ({ waiting, addEventListener: vi.fn(), installing: null }));
    vi.stubGlobal('navigator', { serviceWorker: { register, controller: {}, addEventListener: vi.fn() } });
    await registerAppServiceWorker('groei', { confirmUpdate: () => false });
    expect(waiting.postMessage).not.toHaveBeenCalled();
    await registerAppServiceWorker('groei', { confirmUpdate: () => true });
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });

  it('doet niets zonder service-worker-ondersteuning', async () => {
    vi.stubGlobal('navigator', {});
    await expect(registerAppServiceWorker('groei')).resolves.toBeUndefined();
  });
});
