/**
 * Quantum-safe wrapping keys (SPEC 5.12, SPEC Anhang L.2): X-Wing – X25519 and ML-KEM-768
 * combined, so that a letter key stays closed as long as one of the two holds. Everything
 * cryptographic comes from libsodium; this file only names, derives and signs the keys.
 *
 * Every account has exactly one X-Wing key pair. Its 32-byte secret (the seed) is derived from
 * the vault key: every device of the account gets the same pair at the next start of the app,
 * without a new login, and the database holds no further secret. The public key is signed with
 * the Ed25519 identity key that contacts have already bound (SPEC 5.7).
 */
import { CONTEXTS } from './contexts.ts';
import { encodeFields, fromBase64Url, toBase64Url } from './encoding.ts';
import { hkdfSha256 } from './hkdf.ts';
import { sodium } from './sodium.ts';

/** Identifier of the procedure – stored with every key and every wrapping, never reused. */
export const KEM_XWING = 2;
export const KEM_PUBLIC_BYTES = 1216;
export const KEM_SECRET_BYTES = 32;
export const KEM_CIPHERTEXT_BYTES = 1120;
const SIGNATURE_BYTES = 64;

export interface KemKeys {
  readonly publicKey: Uint8Array;
  readonly secretKey: Uint8Array;
}

/** A public wrapping key as the server stores and delivers it. */
export interface KemRecord {
  readonly alg: number;
  readonly publicKey: string;
  readonly signature: string;
}

/** The key pair of an account – always the same for the same vault key. */
export async function deriveKemKeys(vaultKey: Uint8Array): Promise<KemKeys> {
  const s = await sodium();
  const seed = await hkdfSha256(vaultKey, CONTEXTS.KEM_SEED, KEM_SECRET_BYTES);
  const pair = s.crypto_kem_xwing_seed_keypair(seed);
  seed.fill(0);
  return { publicKey: pair.publicKey, secretKey: pair.privateKey };
}

function signedBytes(userId: string, alg: number, publicKey: Uint8Array): Uint8Array {
  return encodeFields(CONTEXTS.KEM_KEY_SIG, userId, alg, publicKey);
}

/** Signs the public key with the identity of the account: user ID and procedure are covered. */
export async function signKemKey(
  userId: string,
  ed25519Secret: Uint8Array,
  publicKey: Uint8Array,
): Promise<KemRecord> {
  const s = await sodium();
  const signature = s.crypto_sign_detached(
    signedBytes(userId, KEM_XWING, publicKey),
    ed25519Secret,
  );
  return {
    alg: KEM_XWING,
    publicKey: toBase64Url(publicKey),
    signature: toBase64Url(signature),
  };
}

/**
 * The public key of a record, or null if anything about it is wrong: an unknown procedure, a
 * wrong length, a signature of someone else, or a key nothing can be wrapped for.
 */
export async function verifiedKemKey(
  userId: string,
  ed25519Public: Uint8Array,
  record: KemRecord,
): Promise<Uint8Array | null> {
  const s = await sodium();
  if (record.alg !== KEM_XWING) return null;
  try {
    const publicKey = fromBase64Url(record.publicKey);
    const signature = fromBase64Url(record.signature);
    if (publicKey.length !== KEM_PUBLIC_BYTES || signature.length !== SIGNATURE_BYTES) return null;
    if (
      !s.crypto_sign_verify_detached(
        signature,
        signedBytes(userId, record.alg, publicKey),
        ed25519Public,
      )
    )
      return null;
    // libsodium refuses malformed ML-KEM keys and X25519 points of small order.
    s.crypto_kem_xwing_enc(publicKey);
    return publicKey;
  } catch {
    return null;
  }
}

/** The fingerprint of a record whose signature is valid, otherwise null (SPEC 5.7). */
export async function checkedKemFingerprint(
  userId: string,
  ed25519Public: string,
  record: KemRecord,
): Promise<string | null> {
  const publicKey = await verifiedKemKey(userId, fromBase64Url(ed25519Public), record);
  return publicKey === null ? null : kemFingerprint(record.alg, publicKey);
}

/** Fingerprint of a public key: what the contact vault remembers (the key itself has 1216 bytes). */
export async function kemFingerprint(alg: number, publicKey: Uint8Array): Promise<string> {
  const bytes = encodeFields(CONTEXTS.KEM_KEY_ID, alg, publicKey);
  return toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource)));
}
