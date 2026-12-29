/**
 * The own X-Wing keys (SPEC 5.12): derived from the vault key whenever they are needed, kept in
 * memory only as long as the keys of the account themselves.
 */
import type { KemKeys } from '@posteulen/shared/crypto/kem.ts';

const derived = new WeakMap<Uint8Array, Promise<KemKeys>>();

export function ownKemKeys(keys: { readonly vaultKey: Uint8Array }): Promise<KemKeys> {
  const known = derived.get(keys.vaultKey);
  if (known) return known;
  const pending = import('@posteulen/shared/crypto/kem.ts').then(({ deriveKemKeys }) =>
    deriveKemKeys(keys.vaultKey),
  );
  derived.set(keys.vaultKey, pending);
  // A failed import (offline) is tried again next time.
  pending.catch(() => derived.delete(keys.vaultKey));
  return pending;
}
