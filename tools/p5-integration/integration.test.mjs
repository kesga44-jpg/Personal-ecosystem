import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOTP } from 'otpauth';
import { createLocalAuthClient, createSyntheticCredentials } from '../p6-auth/local-auth.mjs';

const url = process.env.P5_LOCAL_URL;
const key = process.env.P5_LOCAL_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('De tijdelijke lokale API-configuratie ontbreekt.');
const client = () => createLocalAuthClient(url, key);
const pe = (c) => c.schema('pe');
const wrapped = { iv: 'AAAAAAAAAAAAAAAA', wrapped: 'A'.repeat(64) };
const vault = (userId) => ({
  user_id: userId, format: 1, kdf: 'PBKDF2-SHA-256', kdf_iterations: 600000,
  password_salt: 'AAAAAAAAAAAAAAAAAAAAAA==', recovery_salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
  wrapped_dek_password: wrapped, wrapped_dek_recovery: wrapped
});
const item = {
  p_module: 'groei', p_item_id: 'abcdefghijklmnopqrstuv', p_version: 1,
  p_expected_version: 0, p_iv: 'AAAAAAAAAAAAAAAA', p_ciphertext: 'synthetisch', p_deleted: false
};

function ok(result) {
  assert.ifError(result.error);
  return result.data;
}

function denied(result) {
  assert.equal(result.error?.code, '42501', 'verwacht een weigering door databasebevoegdheden of RLS');
}

async function account() {
  const c = client();
  const credentials = createSyntheticCredentials();
  const signup = ok(await c.auth.signUp(credentials));
  assert.ok(signup.user);
  assert.ok(signup.session);
  return { c, id: signup.user.id };
}

async function verifyTotp(c) {
  const enrollment = ok(await c.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'synthetische test' }));
  const challenge = ok(await c.auth.mfa.challenge({ factorId: enrollment.id }));
  const totp = new TOTP({ secret: enrollment.totp.secret });
  ok(await c.auth.mfa.verify({ factorId: enrollment.id, challengeId: challenge.id, code: totp.generate() }));
  assert.equal(ok(await c.auth.mfa.getAuthenticatorAssuranceLevel()).currentLevel, 'aal2');
}

test('Supabase Auth, PostgREST en P-5 beschermen synthetische accounts', async () => {
  const anon = client();
  const a = await account();
  const b = await account();
  denied(await pe(anon).from('vaults').select());
  denied(await pe(anon).rpc('put_item', item));
  denied(await pe(anon).rpc('delete_my_data'));
  assert.equal(ok(await a.c.auth.mfa.getAuthenticatorAssuranceLevel()).currentLevel, 'aal1');
  denied(await pe(a.c).from('vaults').insert(vault(a.id)));
  denied(await pe(a.c).rpc('put_item', item));
  denied(await pe(a.c).rpc('delete_my_data'));

  await verifyTotp(a.c);
  denied(await pe(a.c).from('vaults').insert(vault(b.id)));
  ok(await pe(a.c).from('vaults').insert(vault(a.id)));
  assert.deepEqual(ok(await pe(a.c).rpc('put_item', item)), { ok: true, seq: 1 });
  assert.equal(ok(await pe(a.c).from('items').select()).length, 1);
  assert.deepEqual(ok(await pe(b.c).from('vaults').select()), []);
  assert.deepEqual(ok(await pe(b.c).from('items').select()), []);
  denied(await pe(b.c).rpc('delete_my_data'));
  await verifyTotp(b.c);
  assert.deepEqual(ok(await pe(b.c).from('items').select()), []);
  assert.deepEqual(ok(await pe(b.c).from('vaults').select()), []);
  ok(await pe(b.c).from('vaults').update({ kdf_iterations: 700000 }).eq('user_id', a.id));
  denied(await pe(b.c).from('items').insert({}));
  ok(await pe(b.c).from('vaults').insert(vault(b.id)));
  assert.deepEqual(ok(await pe(b.c).rpc('put_item', item)), { ok: true, seq: 1 });
  const conflict = ok(await pe(b.c).rpc('put_item', item));
  assert.equal(conflict.ok, false);
  assert.equal(conflict.current.version, 1);
  assert.equal(ok(await pe(b.c).rpc('delete_my_data')), 2);
  assert.equal(ok(await pe(a.c).from('items').select()).length, 1);
  assert.equal(ok(await pe(a.c).from('vaults').select()).at(0).kdf_iterations, 600000);
  assert.equal(ok(await pe(a.c).rpc('delete_my_data')), 2);
  assert.deepEqual(ok(await pe(a.c).from('items').select()), []);
});
