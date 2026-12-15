/**
 * v3.1.0: letter drafts (SPEC 8.4) – one per conversation, kept on the server but readable only
 * by their writer: encrypted and authenticated with the vault key (XChaCha20-Poly1305, associated
 * data = own ID + peer ID, so the server can neither read a draft nor move it to another chat)
 * and padded to blocks of 4 KiB (the server learns only its rough size).
 */
import { DRAFT, LETTER } from '../constants.ts';
import { CONTEXTS } from './contexts.ts';
import { encodeFields, fromBase64Url, toBase64Url } from './encoding.ts';
import { sodium } from './sodium.ts';

/** What the writing field remembers: text, recipients, owl and the choices made by hand. */
export interface LetterDraft {
  readonly text: string;
  /** The peers the letter goes to (the chat's peer among them). */
  readonly recipients: readonly string[];
  readonly owlId: string | null;
  /** A rest picked by hand (hours), null = the preselection of the owl's kind. */
  readonly rest: number | null;
  /** ASCII mode chosen for this letter. */
  readonly mono: boolean;
  /** Planned arrival (null = as early as possible). */
  readonly arriveAt: number | null;
}

function ad(ownUserId: string, peerId: string): Uint8Array {
  return encodeFields(CONTEXTS.AD_DRAFT, ownUserId, peerId);
}

const ID = /^[A-Za-z0-9_-]{22}$/;

/** Only what the writing field can use – anything else in a decrypted draft is dropped. */
export function cleanDraft(value: unknown): LetterDraft | null {
  if (typeof value !== 'object' || value === null) return null;
  const draft = value as Record<string, unknown>;
  if (typeof draft['text'] !== 'string' || draft['text'].length > LETTER.LARGE_MAX_CHARS * 2)
    return null;
  const recipients = Array.isArray(draft['recipients'])
    ? draft['recipients']
        .filter((id): id is string => typeof id === 'string' && ID.test(id))
        .slice(0, LETTER.MAX_RECIPIENTS)
    : [];
  const owlId =
    typeof draft['owlId'] === 'string' && ID.test(draft['owlId']) ? draft['owlId'] : null;
  const rest =
    typeof draft['rest'] === 'number' &&
    (LETTER.REST_HOURS_CHOICES as readonly number[]).includes(draft['rest'])
      ? draft['rest']
      : null;
  const arriveAt =
    typeof draft['arriveAt'] === 'number' && Number.isFinite(draft['arriveAt'])
      ? draft['arriveAt']
      : null;
  return {
    text: draft['text'],
    recipients,
    owlId,
    rest,
    mono: draft['mono'] === true,
    arriveAt,
  };
}

export async function sealDraft(
  vaultKey: Uint8Array,
  ownUserId: string,
  peerId: string,
  draft: LetterDraft,
): Promise<string> {
  const s = await sodium();
  const plain = s.pad(new TextEncoder().encode(JSON.stringify(draft)), DRAFT.PADDED_BLOCK_BYTES);
  const nonce = s.randombytes_buf(24);
  const cipher = s.crypto_aead_xchacha20poly1305_ietf_encrypt(
    plain,
    ad(ownUserId, peerId),
    null,
    nonce,
    vaultKey,
  );
  const out = new Uint8Array(24 + cipher.length);
  out.set(nonce);
  out.set(cipher, 24);
  return toBase64Url(out);
}

/** The draft, or null if it cannot be opened (another key, another chat, damaged). */
export async function openDraft(
  vaultKey: Uint8Array,
  ownUserId: string,
  peerId: string,
  blob: string,
): Promise<LetterDraft | null> {
  const s = await sodium();
  try {
    const bytes = fromBase64Url(blob);
    if (bytes.length < 24 + 16) return null;
    const padded = s.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      bytes.subarray(24),
      ad(ownUserId, peerId),
      bytes.subarray(0, 24),
      vaultKey,
    );
    const plain = s.unpad(padded, DRAFT.PADDED_BLOCK_BYTES);
    return cleanDraft(JSON.parse(new TextDecoder().decode(plain)));
  } catch {
    return null;
  }
}
