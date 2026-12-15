import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { OnlineSessionVerifier } from './sessionAccess';

const clients = new WeakMap<SupabaseClient, { issuer: string; key: string; origin: string }>();
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);

function isPublicKey(key: string): boolean {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  const parts = key.split('.');
  if (parts.length !== 3 || !parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))) return false;
  try {
    const payload: unknown = JSON.parse(atob(parts[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as unknown;
    return !!payload && typeof payload === 'object' && 'role' in payload && payload.role === 'anon';
  } catch {
    return false;
  }
}

/**
 * De aanroepende app moet een afzonderlijk goedgekeurd
 * PE-endpoint en een publieke client key kiezen, nooit een service-role-key.
 */
export function createPeAuthClient(url: string, publishableKey: string, options: { persistSession?: boolean } = {}): SupabaseClient {
  const endpoint = new URL(url);
  if ((endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && loopback.has(endpoint.hostname))) ||
      endpoint.username || endpoint.password || endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
    throw new Error('Ongeldig PE-authenticatieendpoint.');
  }
  if (!isPublicKey(publishableKey)) {
    throw new Error('Een publieke PE-client key is vereist.');
  }
  const client = createClient(endpoint.origin, publishableKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: options.persistSession === true,
      storageKey: 'personal-ecosystem-auth-v1'
    }
  });
  clients.set(client, { issuer: `${endpoint.origin}/auth/v1`, origin: endpoint.origin, key: publishableKey });
  return client;
}

/** Maakt een client die uitsluitend het opgegeven token gebruikt, ongeacht latere sessiewisselingen. */
export function createPeTokenClient(client: SupabaseClient, token: string): SupabaseClient {
  const config = clients.get(client);
  if (!config || !token) throw new Error('Gebruik een PE-authclient met een actief token.');
  return createClient(config.origin, config.key, {
    accessToken: async () => token,
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false }
  });
}

/**
 * Bevestigt het exacte token zowel online bij Auth als cryptografisch via de SDK.
 * De sessie mag niet zijn veranderd tijdens de twee controles.
 */
export function peOnlineSessionVerifier(client: SupabaseClient): OnlineSessionVerifier {
  const config = clients.get(client);
  if (!config) throw new Error('Gebruik uitsluitend een afzonderlijke PE-authclient.');
  return async (token) => {
    if (!token) throw new Error('Een actieve PE-sessie is vereist.');
    const before = await client.auth.getSession();
    if (before.error || before.data.session?.access_token !== token) {
      throw new Error('De PE-sessie is gewijzigd of ontbreekt.');
    }
    const user = await client.auth.getUser(token);
    if (user.error || !user.data.user) throw new Error('De PE-sessie kon niet online worden bevestigd.');
    const verified = await client.auth.getClaims(token);
    if (verified.error || !verified.data) throw new Error('Het PE-token kon niet worden gecontroleerd.');
    const { claims } = verified.data;
    const after = await client.auth.getSession();
    if (after.error || after.data.session?.access_token !== token ||
        after.data.session.user.id !== user.data.user.id ||
        claims.sub !== user.data.user.id || claims.iss !== config.issuer ||
        !Number.isSafeInteger(claims.exp) || claims.exp !== after.data.session.expires_at ||
        (claims.aal !== 'aal1' && claims.aal !== 'aal2')) {
      throw new Error('De PE-sessie of tokenclaims zijn ongeldig of gewijzigd.');
    }
    return { userId: user.data.user.id, assurance: claims.aal === 'aal2' ? 'aal2' : 'aal1', expiresAt: claims.exp,
      ...(typeof claims.session_id === 'string' && claims.session_id ? { sessionId: claims.session_id } : {}) };
  };
}

/** Zet iedere aanvraag vast op één online gecontroleerd PE-account en één exact AAL2-token. */
export class PeAuthorizedRequests {
  private readonly verify: OnlineSessionVerifier;

  constructor(private readonly client: SupabaseClient, private readonly userId: string) {
    if (!userId) throw new Error('Een PE-account is vereist.');
    this.verify = peOnlineSessionVerifier(client);
  }

  private async checkedToken(): Promise<string> {
    const current = await this.client.auth.getSession();
    const token = current.data.session?.access_token;
    if (current.error || !token) throw new Error('De PE-sessie ontbreekt.');
    const verified = await this.verify(token);
    if (verified.userId !== this.userId || verified.assurance !== 'aal2') {
      throw new Error('Deze actie vereist de juiste PE-sessie met TOTP.');
    }
    return token;
  }

  async begin(): Promise<{ client: SupabaseClient; confirm(): Promise<void> }> {
    const token = await this.checkedToken();
    return {
      client: createPeTokenClient(this.client, token),
      confirm: async () => {
        if (await this.checkedToken() !== token) throw new Error('De PE-sessie is tijdens de actie gewijzigd.');
      }
    };
  }
}
