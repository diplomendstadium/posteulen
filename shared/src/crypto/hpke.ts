/**
 * HPKE (RFC 9180, mode Base) for letter keys (SPEC 5.8, 5.12): HKDF-SHA256, ChaCha20-Poly1305 and
 * one of two KEMs.
 *
 * - X-Wing (X25519 with ML-KEM-768, quantum-safe): every wrapping for somebody whose X-Wing key is
 *   known. Output: procedure (1 byte) ‖ enc (1120 bytes) ‖ ciphertext (48 bytes).
 * - DHKEM(X25519, HKDF-SHA256): letters from before and to contacts who have not opened the app
 *   since the X-Wing keys exist. Output without an identifier: enc (32 bytes) ‖ ciphertext (48).
 *
 * The procedure is protected twice: HPKE binds the suite into its key schedule, and the caller
 * puts it into `info`. Whoever changes the first byte gets nothing opened.
 */
import { CipherSuite, HkdfSha256, KemId, type KemInterface } from '@hpke/core';
import { Chacha20Poly1305 } from '@hpke/chacha20poly1305';
import { DhkemX25519HkdfSha256 } from '@hpke/dhkem-x25519';
import {
  KEM_CIPHERTEXT_BYTES,
  KEM_PUBLIC_BYTES,
  KEM_SECRET_BYTES,
  KEM_XWING,
  type KemKeys,
} from './kem.ts';
import { sodium } from './sodium.ts';

const SEALED_KEY_BYTES = 48;
export const WRAPPED_KEY_BYTES = 32 + SEALED_KEY_BYTES;
export const HYBRID_WRAPPED_KEY_BYTES = 1 + KEM_CIPHERTEXT_BYTES + SEALED_KEY_BYTES;

/** hpke-js hands keys around as CryptoKey; WebCrypto knows no X-Wing, so the bytes travel along. */
interface RawKey {
  readonly type: 'public' | 'private';
  readonly raw: Uint8Array;
}
const asCryptoKey = (type: RawKey['type'], raw: Uint8Array): CryptoKey =>
  ({ type, raw }) satisfies RawKey as unknown as CryptoKey;
const rawOf = (key: CryptoKey): Uint8Array => (key as unknown as RawKey).raw;
const bytesOf = (key: ArrayBufferLike | ArrayBufferView): Uint8Array =>
  ArrayBuffer.isView(key)
    ? new Uint8Array(key.buffer, key.byteOffset, key.byteLength).slice()
    : new Uint8Array(key).slice();
const bufferOf = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer as ArrayBuffer;
const unsupported = (): never => {
  throw new Error('not supported by this KEM');
};

/** X-Wing of libsodium behind the KEM interface of hpke-js – only what sealing and opening need. */
const xwingKem: KemInterface = {
  id: KemId.XWing,
  secretSize: 32,
  encSize: KEM_CIPHERTEXT_BYTES,
  publicKeySize: KEM_PUBLIC_BYTES,
  privateKeySize: KEM_SECRET_BYTES,
  async deserializePublicKey(key) {
    return asCryptoKey('public', bytesOf(key));
  },
  async deserializePrivateKey(key) {
    return asCryptoKey('private', bytesOf(key));
  },
  async encap(params) {
    const s = await sodium();
    const { ciphertext, sharedSecret } = s.crypto_kem_xwing_enc(rawOf(params.recipientPublicKey));
    return { sharedSecret: bufferOf(sharedSecret), enc: bufferOf(ciphertext) };
  },
  async decap(params) {
    const s = await sodium();
    const key = 'privateKey' in params.recipientKey ? params.recipientKey.privateKey : null;
    if (!key) return unsupported();
    return bufferOf(s.crypto_kem_xwing_dec(bytesOf(params.enc), rawOf(key)));
  },
  serializePublicKey: unsupported,
  serializePrivateKey: unsupported,
  importKey: unsupported,
  generateKeyPair: unsupported,
  deriveKeyPair: unsupported,
};

function suiteWith(kem: KemInterface): CipherSuite {
  return new CipherSuite({ kem, kdf: new HkdfSha256(), aead: new Chacha20Poly1305() });
}
let classic: CipherSuite | undefined;
let hybrid: CipherSuite | undefined;
const classicSuite = (): CipherSuite => (classic ??= suiteWith(new DhkemX25519HkdfSha256()));
const hybridSuite = (): CipherSuite => (hybrid ??= suiteWith(xwingKem));

async function seal(
  s: CipherSuite,
  recipientPublic: Uint8Array,
  info: Uint8Array,
  key: Uint8Array,
): Promise<{ enc: Uint8Array; ciphertext: Uint8Array }> {
  const sender = await s.createSenderContext({
    recipientPublicKey: await s.kem.deserializePublicKey(
      recipientPublic as Uint8Array<ArrayBuffer>,
    ),
    info: info as Uint8Array<ArrayBuffer>,
  });
  const ciphertext = new Uint8Array(await sender.seal(key as Uint8Array<ArrayBuffer>));
  return { enc: new Uint8Array(sender.enc), ciphertext };
}

/** Wraps a letter key with X25519 only (SPEC 5.12: the recipient has no X-Wing key yet). */
export async function wrapKey(
  recipientPublic: Uint8Array,
  info: Uint8Array,
  key: Uint8Array,
): Promise<Uint8Array> {
  const { enc, ciphertext } = await seal(classicSuite(), recipientPublic, info, key);
  const out = new Uint8Array(WRAPPED_KEY_BYTES);
  out.set(enc);
  out.set(ciphertext, 32);
  return out;
}

/** Wraps a letter key with X-Wing. */
export async function wrapKeyHybrid(
  recipientPublic: Uint8Array,
  info: Uint8Array,
  key: Uint8Array,
): Promise<Uint8Array> {
  const { enc, ciphertext } = await seal(hybridSuite(), recipientPublic, info, key);
  const out = new Uint8Array(HYBRID_WRAPPED_KEY_BYTES);
  out[0] = KEM_XWING;
  out.set(enc, 1);
  out.set(ciphertext, 1 + KEM_CIPHERTEXT_BYTES);
  return out;
}

/** What a stored wrapping is – null: nothing this version knows, so nothing it opens. */
export function wrapFormat(wrapped: Uint8Array): 'classic' | 'hybrid' | null {
  if (wrapped.length === WRAPPED_KEY_BYTES) return 'classic';
  if (wrapped.length === HYBRID_WRAPPED_KEY_BYTES && wrapped[0] === KEM_XWING) return 'hybrid';
  return null;
}

export async function unwrapKey(
  recipientSecret: Uint8Array,
  recipientPublic: Uint8Array,
  info: Uint8Array,
  wrapped: Uint8Array,
): Promise<Uint8Array> {
  if (wrapped.length !== WRAPPED_KEY_BYTES) throw new Error('wrapped key has the wrong length');
  const s = classicSuite();
  const privateKey = await s.kem.deserializePrivateKey(recipientSecret as Uint8Array<ArrayBuffer>);
  const publicKey = await s.kem.deserializePublicKey(recipientPublic as Uint8Array<ArrayBuffer>);
  const recipient = await s.createRecipientContext({
    recipientKey: { privateKey, publicKey },
    enc: wrapped.slice(0, 32),
    info: info as Uint8Array<ArrayBuffer>,
  });
  return new Uint8Array(await recipient.open(wrapped.slice(32)));
}

export async function unwrapKeyHybrid(
  own: KemKeys,
  info: Uint8Array,
  wrapped: Uint8Array,
): Promise<Uint8Array> {
  if (wrapFormat(wrapped) !== 'hybrid') throw new Error('not an X-Wing wrapping');
  const s = hybridSuite();
  const recipient = await s.createRecipientContext({
    recipientKey: {
      privateKey: asCryptoKey('private', own.secretKey),
      publicKey: asCryptoKey('public', own.publicKey),
    },
    enc: wrapped.slice(1, 1 + KEM_CIPHERTEXT_BYTES),
    info: info as Uint8Array<ArrayBuffer>,
  });
  return new Uint8Array(await recipient.open(wrapped.slice(1 + KEM_CIPHERTEXT_BYTES)));
}
