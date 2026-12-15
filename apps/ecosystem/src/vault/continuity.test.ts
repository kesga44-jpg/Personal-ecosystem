import { expect, it } from 'vitest';
import { forget, recall, remember, touch } from './localData';

it('restores a non-exportable PE key only within its binding and idle window', async () => {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const id = await remember('owner/session/vault', key);
  const restored = await recall('owner/session/vault', 15);
  expect(restored?.extractable).toBe(false);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new Uint8Array([42]));
  expect(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, restored!, encrypted))[0]).toBe(42);
  expect(await recall('owner/other/vault', 15)).toBeUndefined();
  expect(await recall('owner/session/vault', 0)).toBeUndefined();
  await forget();
  touch(id!);
  expect(await recall('owner/session/vault', 15)).toBeUndefined();
});
