import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureGlobalErrors, clearLog, createLogger, getLogEntries, redact } from './logger';

describe('lokaal logboek', () => {
  beforeEach(() => clearLog());

  it('verbergt gevoelige waarden, ook genest', () => {
    const log = createLogger('test');
    log.info('inloggen', { email: 'a@example.test', nested: { password: 'x', recoveryCode: 'y', naam: 'ok' }, token: 't' });
    const context = getLogEntries()[0]!.context as Record<string, unknown>;
    expect(context).toEqual({ email: '[verborgen]', nested: { password: '[verborgen]', recoveryCode: '[verborgen]', naam: 'ok' }, token: '[verborgen]' });
  });

  it('bewaart van een fout alleen naam en bericht, niet de stack', () => {
    createLogger('test').error('mislukt', new Error('kapot'));
    const cause = (getLogEntries()[0]!.context as { cause: Record<string, unknown> }).cause;
    expect(cause).toEqual({ name: 'Error', message: 'kapot' });
  });

  it('houdt maximaal 200 regels en kapt lange tekst af', () => {
    const log = createLogger('test');
    for (let index = 0; index < 250; index += 1) log.debug(`regel ${index}`);
    expect(getLogEntries()).toHaveLength(200);
    expect(getLogEntries()[0]!.message).toBe('regel 50');
    expect((redact('x'.repeat(400)) as string).length).toBe(301);
  });

  it('legt globale fouten en afgewezen beloftes vast en heft de koppeling op', () => {
    const target = new EventTarget() as unknown as Pick<Window, 'addEventListener' | 'removeEventListener'>;
    const stop = captureGlobalErrors(target);
    const dispatch = (type: string, init: object) => (target as unknown as EventTarget).dispatchEvent(Object.assign(new Event(type), init));
    dispatch('error', { error: new Error('boem') });
    dispatch('unhandledrejection', { reason: 'nee' });
    expect(getLogEntries().map((entry) => entry.message)).toEqual(['Onverwachte fout', 'Onverwerkte belofte']);
    stop();
    dispatch('error', { error: new Error('weer') });
    expect(getLogEntries()).toHaveLength(2);
  });

  it('meldt aan luisteraars', async () => {
    const { onLog } = await import('./logger');
    const listener = vi.fn();
    const off = onLog(listener);
    createLogger('a').warn('let op');
    off();
    createLogger('a').warn('stil');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
