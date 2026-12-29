/**
 * Request schemas of the authentication endpoints (user and admin API). Sizes are checked
 * before anything reaches OPAQUE (DEPENDENCIES: opaque 1.1.0 leaks memory on malformed input).
 */
import * as v from 'valibot';
import { LETTER } from '../constants.ts';
import { LANGUAGES } from '../i18n.ts';
import { OWL_ORDERS } from '../game/owl-order.ts';
import { Base64Url, Id, ShortText } from './common.ts';

// Sizes for ristretto255 OPAQUE as produced by @serenity-kit/opaque (base64url, unpadded).
export const OpaqueRegistrationRequest = Base64Url(43, 43);
export const OpaqueRegistrationRecord = Base64Url(256, 256);
export const OpaqueStartLoginRequest = Base64Url(128, 128);
export const OpaqueFinishLoginRequest = Base64Url(86, 86);

const AltchaPayload = v.strictObject({
  challenge: v.strictObject({
    parameters: v.strictObject({
      algorithm: v.literal('SHA-256'),
      nonce: Base64Url(1, 200),
      salt: Base64Url(1, 200),
      cost: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10)),
      keyLength: v.pipe(v.number(), v.integer(), v.minValue(16), v.maxValue(64)),
      keyPrefix: v.pipe(v.string(), v.regex(/^[0-9a-f]{1,128}$/)),
      expiresAt: v.optional(v.pipe(v.number(), v.integer())),
    }),
    signature: v.pipe(v.string(), v.regex(/^[0-9a-f]{64,128}$/)),
  }),
  solution: v.strictObject({
    counter: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(2 ** 32 - 1)),
    derivedKey: v.pipe(v.string(), v.regex(/^[0-9a-f]{32,128}$/)),
    time: v.optional(v.number()),
  }),
});
export type AltchaPayloadInput = v.InferOutput<typeof AltchaPayload>;

export const KeyPackageSchema = v.strictObject({
  format: v.literal(1),
  wrappedMasterKey: Base64Url(96, 96),
  privateKeys: Base64Url(182, 182),
});

/** v3.3.5: the public X-Wing key of an account, signed with its identity (SPEC 5.12). */
export const KemKey = v.strictObject({
  alg: v.literal(2),
  publicKey: Base64Url(1622, 1622),
  signature: Base64Url(86, 86),
});

export const Home = v.strictObject({
  lat: v.pipe(v.number(), v.minValue(-90), v.maxValue(90)),
  lon: v.pipe(v.number(), v.minValue(-180), v.maxValue(180)),
});

export const RegisterStart = v.strictObject({
  name: ShortText(100),
  inviteCode: v.optional(ShortText(40)),
  altcha: AltchaPayload,
  registrationRequest: OpaqueRegistrationRequest,
});

export const RegisterFinish = v.strictObject({
  reservationId: Id,
  registrationRecord: OpaqueRegistrationRecord,
  ed25519Public: Base64Url(43, 43),
  x25519Public: Base64Url(43, 43),
  keyPackage: KeyPackageSchema,
  home: Home,
  /** v0.4: the view the account was created in; older clients send nothing (German). */
  language: v.optional(v.picklist(LANGUAGES)),
});

export const LoginStart = v.strictObject({
  name: ShortText(100),
  startLoginRequest: OpaqueStartLoginRequest,
  altcha: v.optional(AltchaPayload),
});

export const LoginFinish = v.strictObject({
  attemptId: Id,
  finishLoginRequest: OpaqueFinishLoginRequest,
});

/** v1.4.3: a code of the second factor: six digits or a backup code (SPEC 5.11). */
export const TwoFactorCode = v.pipe(v.string(), v.minLength(1), v.maxLength(32));

/** v1.4.3: re-authentication with the code of the second factor, if it is switched on. */
export const ReauthFinish = v.strictObject({
  attemptId: Id,
  finishLoginRequest: OpaqueFinishLoginRequest,
  code: v.optional(TwoFactorCode),
});

/** v1.4.3: the second step of a login with a second factor. */
export const LoginTwoFactor = v.strictObject({
  ticket: Id,
  code: TwoFactorCode,
});

export const TwoFactorSetup = v.strictObject({ token: Id });
export const TwoFactorEnable = v.strictObject({ code: TwoFactorCode });
export const TwoFactorDisable = v.strictObject({ token: Id });

export const ReauthStart = v.strictObject({
  purpose: v.picklist(['password', 'delete', 'two_factor']),
  startLoginRequest: OpaqueStartLoginRequest,
  altcha: v.optional(AltchaPayload),
});

export const PasswordStart = v.strictObject({
  token: Id,
  registrationRequest: OpaqueRegistrationRequest,
});

export const PasswordFinish = v.strictObject({
  token: Id,
  registrationRecord: OpaqueRegistrationRecord,
  keyPackage: KeyPackageSchema,
});

export const AdminLoginStart = v.strictObject({
  startLoginRequest: OpaqueStartLoginRequest,
  altcha: v.optional(AltchaPayload),
});

export const AdminPasswordFinish = v.strictObject({
  token: Id,
  registrationRecord: OpaqueRegistrationRecord,
});

/** Answers that tell the client what to do next. */
export type LoginStartResponse =
  | { readonly status: 'ok'; readonly attemptId: string; readonly loginResponse: string }
  | { readonly status: 'captcha_required' }
  | { readonly status: 'wait'; readonly retryAfterSeconds: number };

export const AdminReauthStart = v.strictObject({
  startLoginRequest: OpaqueStartLoginRequest,
  /**
   * v1.4.3: what the fresh login is for (missing: the password change); v1.5.2 deleting an event
   * of the control centre that ran; v1.5.3 changing the texts of such an event (SPEC 10.8).
   */
  purpose: v.optional(v.picklist(['password', 'two_factor', 'event_delete', 'event_edit'])),
  altcha: v.optional(AltchaPayload),
});

export const AdminPasswordStart = v.strictObject({
  token: Id,
  registrationRequest: OpaqueRegistrationRequest,
});

export const RegistrationModeUpdate = v.strictObject({
  mode: v.picklist(['closed', 'invite', 'open']),
});

/** v1.4.2: free space barrier and warning in gigabytes (SPEC 13 item 14). */
export const StorageUpdate = v.strictObject({
  blockGb: v.pipe(v.number(), v.finite()),
  warnGb: v.pipe(v.number(), v.finite()),
});

export const ErrorLogUpdate = v.strictObject({
  read: v.literal(true),
});

/** v0.9: switch the onion service on or off (admin panel, SPEC 13 item 9). */
/** The Tor switches (SPEC 13 item 9): the whole service, and v1.4 the admin and bots onion sites. */
export const TorUpdate = v.pipe(
  v.strictObject({
    enabled: v.optional(v.boolean()),
    admin: v.optional(v.boolean()),
    bots: v.optional(v.boolean()),
  }),
  v.check(
    (body) => body.enabled !== undefined || body.admin !== undefined || body.bots !== undefined,
  ),
);

export const AccountDelete = v.strictObject({ token: Id });

export const NameChange = v.strictObject({ name: v.pipe(v.string(), v.maxLength(100)) });

export const HomeChange = v.strictObject({ home: Home });

/**
 * Letter settings (v0.2): own letters and system messages are deleted after `retentionDays`;
 * `print` shows letters in the plain font instead of handwriting.
 */
export const LetterSettings = v.strictObject({
  retentionDays: v.picklist(LETTER.RETENTION_CHOICES),
  print: v.boolean(),
  /** v0.8.2: links in letters clickable (missing: unchanged). */
  links: v.optional(v.boolean()),
  /** v1.3: ASCII mode – the editor offers a monospaced font per letter (missing: unchanged). */
  ascii: v.optional(v.boolean()),
  /** v1.5.1: hide feeding that costs gold right now (missing: unchanged). */
  hidePaid: v.optional(v.boolean()),
  /** v1.5.1: the planned delivery (missing: unchanged). */
  scheduled: v.optional(v.boolean()),
});

/** Preferred language of the account (v0.4, settings and flag). */
export const LanguageSetting = v.strictObject({
  language: v.picklist(LANGUAGES),
});

/** v3.3.1: the order of one's own owls (SPEC 8.10). */
export const OwlOrderSetting = v.strictObject({
  order: v.picklist(OWL_ORDERS),
});

export const InactivityUpdate = v.strictObject({
  days: v.pipe(v.number(), v.integer(), v.minValue(60), v.maxValue(3650)),
});

/** Broadcast: plain text up to 3 000 characters (SPEC 13 item 6). */
export const Broadcast = v.strictObject({
  text: v.pipe(v.string(), v.minLength(1), v.maxLength(3000)),
});

/** v0.8.2: a timed banner for all accounts (SPEC 13 item 11): German, optionally English. */
export const BannerCreate = v.strictObject({
  textDe: v.pipe(v.string(), v.minLength(1), v.maxLength(500)),
  textEn: v.pipe(v.string(), v.maxLength(500)),
  startsAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
  endsAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

/**
 * v2.0.2: plan or change a maintenance (SPEC 13 item 17). `startsAt` null = now, `announceAt`
 * null = at once; while one runs only `endsAt` counts.
 */
export const MaintenancePlanBody = v.strictObject({
  startsAt: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0))),
  endsAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
  announceAt: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0))),
});

/** An API key of the AI settings (SPEC 13 item 5, both providers): write-only. */
export const OpenAiKey = v.strictObject({
  key: v.pipe(v.string(), v.minLength(20), v.maxLength(300), v.regex(/^[A-Za-z0-9_-]+$/)),
});

/** v3.3.0: the two providers of the AI settings (SPEC 10.5, 13 item 5). */
export const AiProviderName = v.picklist(['openai', 'openrouter']);

/**
 * A model name as the providers write it – OpenRouter with the maker in front and variants
 * after a colon ("openai/gpt-5-mini", "meta-llama/llama-4:free").
 */
export const AiModelName = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(120),
  v.regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/),
);

const Limit = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100_000));

export const AiSettings = v.strictObject({
  active: AiProviderName,
  /** The model of each provider (null: none chosen yet). */
  openaiModel: v.nullable(AiModelName),
  openrouterModel: v.nullable(AiModelName),
  /** Try the other provider once when a call fails. */
  fallback: v.boolean(),
  /** OpenRouter only with Zero Data Retention. */
  zdr: v.boolean(),
  dailyLimit: Limit,
  /** v0.8: quota of the control-centre bots (the Erklärbär has its own). */
  botsDailyLimit: Limit,
});
