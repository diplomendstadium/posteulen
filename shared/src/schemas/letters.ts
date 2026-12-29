/** Request schemas for contacts, vault, letters and push (SPEC 6). */
import * as v from 'valibot';
import { LETTER } from '../constants.ts';
import { Base64Url, Id, ShortText } from './common.ts';
import { ArriveAt, OwlRef, Recipients, RestHours } from './owls.ts';

export const ContactRequest = v.strictObject({
  name: ShortText(100),
  /** The requested name, encrypted with the requester's vault key (shown only to them). */
  label: Base64Url(40, 600),
});

export const VaultPut = v.strictObject({
  version: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1_000_000)),
  blob: Base64Url(40, 8000),
});

export const LetterPrepare = v.strictObject({
  recipients: Recipients,
  parchment: v.picklist(['small', 'large']),
  owlId: OwlRef,
  /** v0.7: rest at each recipient (hours). */
  rest: RestHours,
  /** v1.5.1: planned arrival at the first recipient (missing: as early as possible). */
  arriveAt: ArriveAt,
});

export const LetterSend = v.strictObject({
  token: Id,
  items: v.pipe(
    v.array(
      v.strictObject({
        letterId: Id,
        ciphertext: Base64Url(5000, 88_000),
        wrapRecipient: Base64Url(107, 107),
        wrapSender: Base64Url(107, 107),
      }),
    ),
    v.minLength(1),
    v.maxLength(LETTER.MAX_RECIPIENTS),
  ),
  /**
   * v3.3.4: the conversation whose editor the letter was written in – its draft goes together
   * with the letter (SPEC 8.4). Missing (older apps): the only recipient's.
   */
  draftOf: v.optional(Id),
});

export const IdList = v.strictObject({
  ids: v.pipe(v.array(Id), v.minLength(1), v.maxLength(200)),
});

/**
 * v0.8.2: why the recipient's device could not show letters – the technical reason goes to the
 * admin's error log (SPEC 8.4, 13). The reasons of `openLetter` plus missing data or keys.
 */
export const UNREADABLE_REASONS = [
  'decrypt',
  'format',
  'key',
  'length',
  'metadata',
  'not_for_me',
  'not_mine',
  'signature',
  'too_long',
  'missing',
  'no_keys',
  'unsealed',
] as const;

export const UnreadableReport = v.strictObject({
  ids: v.pipe(v.array(Id), v.minLength(1), v.maxLength(200)),
  reason: v.optional(v.picklist(UNREADABLE_REASONS)),
});

export const PushSubscriptionInput = v.strictObject({
  endpoint: v.pipe(v.string(), v.maxLength(2000), v.startsWith('https://')),
  keys: v.strictObject({
    p256dh: Base64Url(80, 100),
    auth: Base64Url(16, 32),
  }),
});

export const PushAck = v.strictObject({ id: Id });

/** A plain-text letter to one's own bot (SPEC 10.1: not end-to-end encrypted). */
export const BotLetterSend = v.strictObject({
  botId: Id,
  owlId: OwlRef,
  parchment: v.picklist(['small', 'large']),
  text: v.pipe(v.string(), v.maxLength(LETTER.LARGE_MAX_CHARS * 2)),
});
