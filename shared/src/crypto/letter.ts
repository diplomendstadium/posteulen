/**
 * Letters between people (SPEC 5.8, 5.9; SPEC Anhang L.2):
 * sign (Ed25519, domain-separated, all fields) → pad (ISO 7816-4 to 4 096 / 16 384 bytes) →
 * encrypt (XChaCha20-Poly1305, random 256-bit letter key, bound associated data) →
 * wrap the letter key with HPKE for the recipient and for the sender – with X-Wing for everybody
 * whose quantum-safe key is known, otherwise with X25519 (SPEC 5.12).
 * Every check on receipt must pass, otherwise the content is not shown.
 */
import { CONTEXTS } from './contexts.ts';
import { decodeFields, encodeFields, fieldNumber, fieldText } from './encoding.ts';
import { unwrapKey, unwrapKeyHybrid, wrapFormat, wrapKey, wrapKeyHybrid } from './hpke.ts';
import { KEM_XWING, type KemKeys } from './kem.ts';
import { sodium } from './sodium.ts';
import { countCodePoints } from '../names.ts';
import { maxChars, paddedBytes, sanitizeLetterText, type Parchment } from '../text-rules.ts';
import { LETTER } from '../constants.ts';

export const LETTER_FORMAT = 1;
/**
 * v1.3: format 2 adds one signed field after the text – the font of this letter for both sides
 * (`mono`: a plain monospaced font for ASCII art, SPEC 8.4). Only letters written with that
 * option use format 2; all others stay format 1.
 */
export const LETTER_FORMAT_STYLED = 2;
export type LetterStyle = 'hand' | 'mono';
export type LetterKind = 'letter' | 'cover_gold' | 'cover_owl' | 'cover_chick';
export type LetterRole = 'recipient' | 'sender';
export const LETTER_KINDS: readonly LetterKind[] = [
  'letter',
  'cover_gold',
  'cover_owl',
  'cover_chick',
];

const NONCE_BYTES = 24;
const TAG_BYTES = 16;
const SIGNATURE_BYTES = 64;
const FIELD_COUNT = 9;
const FIELD_COUNT_STYLED = 10;

/** Exact ciphertext length per parchment – the server rejects anything else (SPEC 5.9). */
export function ciphertextBytes(parchment: Parchment): number {
  return NONCE_BYTES + paddedBytes(parchment) + TAG_BYTES;
}

/**
 * Padded size of a stored letter: the current size, or for large letters from before v0.3 the
 * old one (they were sealed with 16 KiB). Anything else is not a valid letter.
 */
function storedPaddedBytes(parchment: Parchment, ciphertextLength: number): number | null {
  if (ciphertextLength === ciphertextBytes(parchment)) return paddedBytes(parchment);
  const legacy = LETTER.LEGACY_LARGE_PADDED_BYTES;
  if (parchment === 'large' && ciphertextLength === NONCE_BYTES + legacy + TAG_BYTES) return legacy;
  return null;
}

export interface LetterMeta {
  readonly letterId: string;
  readonly senderId: string;
  readonly recipientId: string;
  /** Milliseconds since the epoch, assigned by the server (SPEC 5.8). */
  readonly sentAt: number;
  readonly kind: LetterKind;
  readonly parchment: Parchment;
}

export interface SealedLetter {
  readonly ciphertext: Uint8Array;
  readonly wrapRecipient: Uint8Array;
  readonly wrapSender: Uint8Array;
}

function body(meta: LetterMeta, text: string, style: LetterStyle): Uint8Array {
  const fields = [
    CONTEXTS.LETTER,
    style === 'mono' ? LETTER_FORMAT_STYLED : LETTER_FORMAT,
    meta.letterId,
    meta.senderId,
    meta.recipientId,
    meta.sentAt,
    meta.kind,
    meta.parchment,
    text,
  ] as const;
  return style === 'mono' ? encodeFields(...fields, 'mono') : encodeFields(...fields);
}

function associatedData(
  meta: Pick<LetterMeta, 'letterId' | 'senderId' | 'recipientId' | 'kind' | 'parchment'>,
): Uint8Array {
  return encodeFields(
    CONTEXTS.LETTER_AD,
    meta.letterId,
    meta.senderId,
    meta.recipientId,
    meta.kind,
    meta.parchment,
  );
}

function keyInfo(letterId: string, role: LetterRole): Uint8Array {
  return encodeFields(CONTEXTS.LETTER_KEY, letterId, role);
}

/** The procedure is part of `info` – a wrapping opens only as what it was made (SPEC 5.12). */
function hybridKeyInfo(letterId: string, role: LetterRole): Uint8Array {
  return encodeFields(CONTEXTS.LETTER_KEY_HYBRID, letterId, role, KEM_XWING);
}

/**
 * The X-Wing keys must be named, also when there is none: `null` is the caller's explicit
 * decision for X25519 alone. The caller has checked the recipient's key against the contact
 * vault (SPEC 5.7) – nothing here falls back by itself.
 */
export type SealKeys = {
  senderEd25519Secret: Uint8Array;
  senderX25519Public: Uint8Array;
  recipientX25519Public: Uint8Array;
  senderKemPublic: Uint8Array | null;
  recipientKemPublic: Uint8Array | null;
};

function wrapFor(
  role: LetterRole,
  letterId: string,
  x25519Public: Uint8Array,
  kemPublic: Uint8Array | null,
  letterKey: Uint8Array,
): Promise<Uint8Array> {
  return kemPublic === null
    ? wrapKey(x25519Public, keyInfo(letterId, role), letterKey)
    : wrapKeyHybrid(kemPublic, hybridKeyInfo(letterId, role), letterKey);
}

export async function sealLetter(
  meta: LetterMeta,
  text: string,
  keys: SealKeys,
  /** v1.3: `mono` – a plain monospaced font for this letter, for both sides (ASCII mode). */
  style: LetterStyle = 'hand',
): Promise<SealedLetter> {
  const clean = sanitizeLetterText(text).text;
  if (clean !== text.normalize('NFC')) throw new Error('text violates the text rules');
  if (countCodePoints(clean) > maxChars(meta.parchment)) throw new Error('text too long');
  if (meta.kind !== 'letter' && meta.parchment !== 'small')
    throw new Error('cover letters use small parchment');
  if (style === 'mono' && meta.kind !== 'letter') throw new Error('only letters can be mono');
  return sealUnchecked(meta, clean, keys, paddedBytes(meta.parchment), style);
}

/**
 * Without the text checks – only for tests that simulate a manipulated client (SPEC 5.9:
 * the receiver must check again) or a large letter from before v0.3 (`blockBytes`).
 */
export async function sealUnchecked(
  meta: LetterMeta,
  clean: string,
  keys: SealKeys,
  blockBytes: number = paddedBytes(meta.parchment),
  style: LetterStyle = 'hand',
): Promise<SealedLetter> {
  const s = await sodium();
  const content = body(meta, clean, style);
  const signature = s.crypto_sign_detached(
    encodeFields(CONTEXTS.LETTER_SIG, content),
    keys.senderEd25519Secret,
  );
  const plain = new Uint8Array(content.length + SIGNATURE_BYTES);
  plain.set(content);
  plain.set(signature, content.length);
  const padded = s.pad(plain, blockBytes);
  if (padded.length !== blockBytes) throw new Error('padding overflow');
  const letterKey = s.randombytes_buf(32);
  const nonce = s.randombytes_buf(NONCE_BYTES);
  const encrypted = s.crypto_aead_xchacha20poly1305_ietf_encrypt(
    padded,
    associatedData(meta),
    null,
    nonce,
    letterKey,
  );
  const ciphertext = new Uint8Array(NONCE_BYTES + encrypted.length);
  ciphertext.set(nonce);
  ciphertext.set(encrypted, NONCE_BYTES);
  const result = {
    ciphertext,
    wrapRecipient: await wrapFor(
      'recipient',
      meta.letterId,
      keys.recipientX25519Public,
      keys.recipientKemPublic,
      letterKey,
    ),
    wrapSender: await wrapFor(
      'sender',
      meta.letterId,
      keys.senderX25519Public,
      keys.senderKemPublic,
      letterKey,
    ),
  };
  letterKey.fill(0);
  return result;
}

export type OpenResult =
  | {
      readonly ok: true;
      readonly text: string;
      readonly sentAt: number;
      /** v1.3: the font chosen by the writer (format 2), otherwise handwriting. */
      readonly style: LetterStyle;
    }
  | { readonly ok: false; readonly reason: string };

/**
 * Opens a letter. `server` is what the server claims (metadata); `ownUserId` and the
 * sender's signing key come from the local account and the contact vault (SPEC 5.8).
 */
export async function openLetter(input: {
  readonly server: Pick<
    LetterMeta,
    'letterId' | 'senderId' | 'recipientId' | 'sentAt' | 'kind' | 'parchment'
  >;
  readonly role: LetterRole;
  readonly ownUserId: string;
  readonly ownX25519Secret: Uint8Array;
  readonly ownX25519Public: Uint8Array;
  /** The own X-Wing keys (null: only letters wrapped with X25519 can be opened). */
  readonly ownKem: KemKeys | null;
  /** All keys ever bound to the sender in the vault; old letters stay verifiable (SPEC 5.7). */
  readonly senderEd25519Publics: readonly Uint8Array[];
  readonly ciphertext: Uint8Array;
  readonly wrap: Uint8Array;
}): Promise<OpenResult> {
  const s = await sodium();
  const fail = (reason: string): OpenResult => ({ ok: false, reason });
  const { server } = input;
  const blockBytes = storedPaddedBytes(server.parchment, input.ciphertext.length);
  if (blockBytes === null) return fail('length');
  if (input.role === 'recipient' && server.recipientId !== input.ownUserId)
    return fail('not_for_me');
  if (input.role === 'sender' && server.senderId !== input.ownUserId) return fail('not_mine');
  let letterKey: Uint8Array;
  try {
    // Old letters stay readable; anything that is neither of the two known forms is refused.
    const format = wrapFormat(input.wrap);
    if (format === null || (format === 'hybrid' && input.ownKem === null)) return fail('key');
    letterKey =
      format === 'hybrid' && input.ownKem !== null
        ? await unwrapKeyHybrid(
            input.ownKem,
            hybridKeyInfo(server.letterId, input.role),
            input.wrap,
          )
        : await unwrapKey(
            input.ownX25519Secret,
            input.ownX25519Public,
            keyInfo(server.letterId, input.role),
            input.wrap,
          );
  } catch {
    return fail('key');
  }
  let padded: Uint8Array;
  try {
    padded = s.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      input.ciphertext.subarray(NONCE_BYTES),
      associatedData(server),
      input.ciphertext.subarray(0, NONCE_BYTES),
      letterKey,
    );
  } catch {
    return fail('decrypt');
  } finally {
    letterKey.fill(0);
  }
  try {
    const plain = s.unpad(padded, blockBytes);
    let { fields, rest } = decodeFields(plain, FIELD_COUNT);
    // v1.3: format 2 carries one more signed field (the font).
    const styled = fields[1] !== undefined && fieldNumber(fields[1]) === LETTER_FORMAT_STYLED;
    if (styled) ({ fields, rest } = decodeFields(plain, FIELD_COUNT_STYLED));
    if (rest.length !== SIGNATURE_BYTES) return fail('format');
    const content = plain.subarray(0, plain.length - SIGNATURE_BYTES);
    const signed = encodeFields(CONTEXTS.LETTER_SIG, content);
    if (
      !input.senderEd25519Publics.some((key) => s.crypto_sign_verify_detached(rest, signed, key))
    ) {
      return fail('signature');
    }
    const [context, format, letterId, senderId, recipientId, sentAt, kind, parchment, text, style] =
      fields.map((f, i) => (i === 1 || i === 5 ? fieldNumber(f) : fieldText(f)));
    if (context !== CONTEXTS.LETTER) return fail('format');
    if (format !== (styled ? LETTER_FORMAT_STYLED : LETTER_FORMAT)) return fail('format');
    if (styled && (style !== 'mono' || kind !== 'letter')) return fail('format');
    // The signed content must match what the server says (no forwarding, no relabelling).
    // v0.6.1: the send time, too – the server assigns it and the sender signs exactly that.
    if (
      letterId !== server.letterId ||
      senderId !== server.senderId ||
      sentAt !== server.sentAt ||
      kind !== server.kind ||
      parchment !== server.parchment
    ) {
      return fail('metadata');
    }
    if (recipientId !== server.recipientId) return fail('not_for_me');
    if (input.role === 'recipient' && recipientId !== input.ownUserId) return fail('not_for_me');
    const clean = sanitizeLetterText(String(text)).text;
    if (countCodePoints(clean) > maxChars(server.parchment)) return fail('too_long');
    return { ok: true, text: clean, sentAt: Number(sentAt), style: styled ? 'mono' : 'hand' };
  } catch {
    return fail('format');
  }
}

/**
 * Old stock (SPEC 5.8): the app once sealed the cover letter of a chick given away on its own as
 * `cover_owl`, while the server stored it as `cover_chick`. The kind is bound to the ciphertext,
 * so such a letter could not be opened by anyone. If – and only if – the content of a
 * `cover_chick` does not open, it is tried once more as `cover_owl`; every other check (signature,
 * IDs, send time, parchment, text rules) stays exactly the same.
 */
export async function openStoredLetter(
  input: Parameters<typeof openLetter>[0],
): Promise<OpenResult> {
  const opened = await openLetter(input);
  if (opened.ok || opened.reason !== 'decrypt' || input.server.kind !== 'cover_chick')
    return opened;
  const legacy = await openLetter({ ...input, server: { ...input.server, kind: 'cover_owl' } });
  // Neither kind opens it: the first reason is the true one. Any other failure is reported as is.
  return !legacy.ok && legacy.reason === 'decrypt' ? opened : legacy;
}
