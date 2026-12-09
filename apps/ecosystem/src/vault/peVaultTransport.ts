import type { SupabaseClient } from '@supabase/supabase-js';
import { MIN_ITERATIONS, type VaultRecord, type WrappedKey } from './crypto';
import { PeAuthorizedRequests } from './peAuth';

function wrapped(value: unknown): value is WrappedKey {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Partial<WrappedKey>;
  return typeof record.iv === 'string' && /^[A-Za-z0-9+/]{16}$/.test(record.iv) &&
    typeof record.wrapped === 'string' && /^[A-Za-z0-9+/]{64}$/.test(record.wrapped);
}

function validateVault(value: unknown): VaultRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Ongeldig PE-kluisrecord.');
  const vault = value as Partial<VaultRecord>;
  if (vault.format !== 1 || vault.kdf !== 'PBKDF2-SHA-256' ||
      typeof vault.iterations !== 'number' || !Number.isSafeInteger(vault.iterations) ||
      vault.iterations < MIN_ITERATIONS || vault.iterations > 10_000_000 ||
      typeof vault.passwordSalt !== 'string' || !/^[A-Za-z0-9+/]{22}==$/.test(vault.passwordSalt) ||
      typeof vault.recoverySalt !== 'string' || !/^[A-Za-z0-9+/]{22}==$/.test(vault.recoverySalt) ||
      !wrapped(vault.wrappedByPassword) || !wrapped(vault.wrappedByRecovery)) {
    throw new Error('Ongeldig PE-kluisrecord.');
  }
  return {
    format: 1, kdf: vault.kdf, iterations: vault.iterations,
    passwordSalt: vault.passwordSalt, recoverySalt: vault.recoverySalt,
    wrappedByPassword: { ...vault.wrappedByPassword }, wrappedByRecovery: { ...vault.wrappedByRecovery }
  };
}

/** Alleen ingepakte sleutels; niet aangesloten op de app of productie. */
export class PeVaultTransport {
  private readonly requests: PeAuthorizedRequests;
  constructor(client: SupabaseClient, private readonly userId: string) {
    this.requests = new PeAuthorizedRequests(client, userId);
  }

  async read(): Promise<VaultRecord | null> {
    const request = await this.requests.begin();
    const { data, error } = await request.client.schema('pe').from('vaults')
      .select('user_id,format,kdf,kdf_iterations,password_salt,recovery_salt,wrapped_dek_password,wrapped_dek_recovery')
      .eq('user_id', this.userId).maybeSingle();
    if (error) throw new Error('Het PE-kluisrecord kon niet worden opgehaald.');
    await request.confirm();
    if (data === null) return null;
    if (data.user_id !== this.userId) throw new Error('Het PE-kluisrecord hoort bij een ander account.');
    return validateVault({
      format: data.format, kdf: data.kdf, iterations: data.kdf_iterations,
      passwordSalt: data.password_salt, recoverySalt: data.recovery_salt,
      wrappedByPassword: data.wrapped_dek_password, wrappedByRecovery: data.wrapped_dek_recovery
    });
  }

  async create(vault: VaultRecord): Promise<void> {
    const clean = validateVault(vault);
    const request = await this.requests.begin();
    const { error } = await request.client.schema('pe').from('vaults').insert({
      user_id: this.userId, format: clean.format, kdf: clean.kdf, kdf_iterations: clean.iterations,
      password_salt: clean.passwordSalt, recovery_salt: clean.recoverySalt,
      wrapped_dek_password: clean.wrappedByPassword, wrapped_dek_recovery: clean.wrappedByRecovery
    });
    if (error) throw new Error('Het PE-kluisrecord kon niet worden aangemaakt; de uitkomst is mogelijk onbekend.');
    try {
      await request.confirm();
    } catch (cause) {
      throw new Error('De PE-sessie kon na het aanmaken niet worden bevestigd; de uitkomst is mogelijk onbekend.', { cause });
    }
  }
}
