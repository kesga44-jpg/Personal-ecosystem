/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** '1' zet de P-6-kluis aan (alleen test- en ontwikkelbuilds tot P-6 is vrijgegeven). */
  readonly VITE_PE_VAULT?: string;
  /** Publiek PE-Supabase-endpoint voor de accountpoort in de kluisbuild; leeg = geen accountpoort. */
  readonly VITE_PE_AUTH_URL?: string;
  /** Publishable (anon) key van het PE-project; nooit een service-role-key. */
  readonly VITE_PE_AUTH_KEY?: string;
}
