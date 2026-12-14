import { describe, expect, it, vi } from 'vitest';
import { openResources } from './openResources';

describe('openResources', () => {
  it('preserves order and leaves successful handles open', async () => {
    const a = { close: vi.fn() }, b = { close: vi.fn() };
    expect(await openResources([async () => a, async () => b])).toEqual([a, b]);
    expect(a.close).not.toHaveBeenCalled();
    expect(b.close).not.toHaveBeenCalled();
  });

  it('closes early and late successes after a rejection', async () => {
    const a = { close: vi.fn() }, b = { close: vi.fn() };
    let resolve!: (value: typeof b) => void;
    const late = new Promise<typeof b>((done) => { resolve = done; });
    const error = new Error('open failed');
    const pending = openResources([async () => a, async () => { throw error; }, () => late]);
    const assertion = expect(pending).rejects.toBe(error);
    resolve(b);
    await assertion;
    expect(a.close).toHaveBeenCalledTimes(1);
    expect(b.close).toHaveBeenCalledTimes(1);
  });

  it('continues cleanup when a close throws', async () => {
    const a = { close: vi.fn(() => { throw new Error('close'); }) }, b = { close: vi.fn() };
    await expect(openResources([async () => a, async () => b, async () => { throw new Error('open'); }])).rejects.toThrow('open');
    expect(b.close).toHaveBeenCalledTimes(1);
  });
});
