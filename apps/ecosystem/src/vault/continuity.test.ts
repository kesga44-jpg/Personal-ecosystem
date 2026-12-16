import { expect, it, vi } from 'vitest';
import { expireIdleActivity, forget, hasRecentActivity, recall, remember, touch } from './localData';

it('restores a non-exportable PE key only within its binding and idle window', async () => {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const id = await remember('owner/session/vault', key, 15);
  const restored = await recall('owner/session/vault', 15);
  expect(restored?.extractable).toBe(false);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new Uint8Array([42]));
  expect(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, restored!, encrypted))[0]).toBe(42);
  expect(await recall('owner/other/vault', 15)).toBeUndefined();
  expect(await recall('owner/session/vault', 0)).toBeDefined();
  await forget();
  touch(id!);
  expect(await recall('owner/session/vault', 15)).toBeUndefined();
});

it('shares activity across tabs, isolates a new session and respects logout', async () => {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(100000);
  try {
    const first = await remember('owner/session/vault', key, 15);
    expect(first).toBeTruthy();
    expect(await remember('owner/session/vault', key, 15)).toBe(first);
    clock.mockReturnValue(100000 + 14 * 60000);
    touch(first!);
    clock.mockReturnValue(100000 + 16 * 60000);
    await expireIdleActivity(first, 15);
    expect(hasRecentActivity(first, 15)).toBe(true);
    expect(await recall('owner/session/vault', 15)).toBeDefined();
    const next = await remember('owner/new/vault', key, 15);
    expect(next).not.toBe(first);
    await expireIdleActivity(first, 15);
    expect(await recall('owner/new/vault', 15)).toBeDefined();
    clock.mockReturnValue(100000 + 30 * 60000);
    touch(first!);
    clock.mockReturnValue(100000 + 31 * 60000);
    await expireIdleActivity(next, 15);
    touch(next!);
    expect(await recall('owner/new/vault', 15)).toBeUndefined();
  } finally {
    clock.mockRestore();
    await forget();
  }
});

it('restores a persistent key only for its original binding and honours switching back to timed locking', async () => {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const time = vi.spyOn(Date, 'now').mockReturnValue(50_000);
  try {
    await remember('owner/session/vault', key, 15);
    time.mockReturnValue(50_000 + 16 * 60_000);
    expect(await recall('owner/session/vault', 0)).toBeUndefined();
    await remember('owner/session/vault', key, 0);
    time.mockReturnValue(50_000 + 24 * 60 * 60_000);
    expect(await recall('owner/session/vault', 0)).toBeDefined();
    expect(await recall('another-owner/session/vault', 0)).toBeUndefined();
    expect(await recall('owner/session/changed-vault', 0)).toBeUndefined();
    expect(await recall('owner/session/vault', 15)).toBeUndefined();
    await forget();
    expect(await recall('owner/session/vault', 0)).toBeUndefined();
  } finally {
    time.mockRestore();
    await forget();
  }
});
