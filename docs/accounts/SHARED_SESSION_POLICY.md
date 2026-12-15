# Shared PE session — proposed migration

Scope: Hub, Sport, Sidequest, Lichaam, Dagboek, Voeding, Kracht, Duur, Groei and Financiën only. Coach and Samen Thuis remain independent.

## Target

- One password login for normal use; no routine separate vault password or TOTP prompt.
- Incorrect passwords never grant access. Recovery and suspicious activity require server-enforced verification; the client must not decide whether a session is trustworthy.
- Keep existing encrypted data and recovery material. Never persist plaintext passwords or exportable data keys.
- Preserve user isolation and explicit logout across the PE scope.

## Migration gates

1. Verify current automatic vault unlock tests and bind the one-time key to the exact vault record.
2. Inventory deployment origins and iOS standalone storage boundaries. Same-origin browser persistence alone is not cross-origin SSO or shared vault access.
3. Design server-enforced password-first authorization with a reviewed risk/step-up policy. Existing AAL2 checks in SessionAccess, PeAccount, PeAuthorizedRequests, db/pe/001_pe_schema.sql and SQL tests must remain intact until the replacement is tested together.
4. Require recent verification for account recovery, credential changes and destructive operations. Define session revocation and expiry behavior before changing SQL policies.
5. Test ordinary login, wrong password, suspicious login, recovery, cross-account denial, session expiry, logout and all ten apps on actual target devices. Verify Coach and Samen Thuis remain unaffected.
6. Enable only after review; no live migration or production flag changes in this draft.

## Current limitations

AAL2 is still required. Within a shared browser storage context, the app can restore a non-exportable key from IndexedDB for the same verified user, session and vault record during the idle window. Tabs share an activity identifier. An idle tab locks locally while an active tab can keep restoration available. Manual locking clears restoration. Independent installed contexts are not proven to share storage.

## Restart and installed-app design decision

Prefer one central installed PE shell for uninterrupted module navigation. Separate installed contexts need an explicit server-mediated session exchange and a reviewed device-bound key-unlock mechanism; do not transfer tokens or DEKs in URLs, BroadcastChannel messages or plaintext browser storage. A non-exportable CryptoKey persisted in IndexedDB is still usable by same-origin script and is not equivalent to a hardware-backed credential. Evaluate platform-backed user verification and recovery before enabling persistent vault access. Do not extend the existing bounded key lifetime or copy keys between independent storage contexts. Existing independent app icons and scopes remain unchanged.
