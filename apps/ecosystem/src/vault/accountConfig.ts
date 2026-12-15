import { PeAccount } from './peAccount';
import { createPeAuthClient } from './peAuth';

export interface PeAccountEnv {
  readonly VITE_PE_AUTH_URL?: string;
  readonly VITE_PE_AUTH_KEY?: string;
  readonly VITE_PE_AUTH_PERSIST_SESSION?: string;
}

/**
 * Leest het (publieke) PE-authendpoint en de publishable key uit de buildomgeving.
 * Beide leeg: geen accountpoort (lokale testbuild zoals vóór P-6). Eén van beide of een ongeldige
 * waarde: fout, zodat een verkeerde configuratie nooit stilzwijgend zonder account opent.
 */
export function createPeAccountFromEnv(env: PeAccountEnv): PeAccount | null {
  const url = env.VITE_PE_AUTH_URL?.trim() ?? '';
  const key = env.VITE_PE_AUTH_KEY?.trim() ?? '';
  if (!url && !key) return null;
  if (!url || !key) throw new Error('De PE-accountconfiguratie is onvolledig: stel zowel het endpoint als de publieke key in.');
  const persistSession = (env.VITE_PE_AUTH_PERSIST_SESSION ?? '1') === '1';
  return new PeAccount(createPeAuthClient(url, key, { persistSession }), persistSession);
}
