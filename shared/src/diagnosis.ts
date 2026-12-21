/**
 * v3.3.0: the voluntary error report for a letter that cannot be shown on this device (SPEC
 * 8.4.3, 13 item 7). A closed list of fields – every value a fixed word, a version, a small
 * number, a yes/no or a time rounded to the minute – checked strictly in the app and on the
 * server; unknown fields are refused. Never part of it: letter contents or parts of them,
 * attachments, lengths, checksums, keys or fingerprints, signatures, names, IDs, contacts,
 * addresses, locations, full browser strings, error messages or stack traces.
 */
import * as v from 'valibot';

export const DIAGNOSIS = {
  FORMAT: 1,
  /** Reports are deleted this many days after they arrived (never extended). */
  RETENTION_DAYS: 30,
  /** At most this many reports per account and UTC day (abuse). */
  MAX_PER_DAY: 10,
  /** At most this many reports on the whole instance per hour (overload). */
  MAX_PER_HOUR: 120,
  /** Largest request body (bytes); a complete report is about 1.5 KB. */
  MAX_BODY_BYTES: 8192,
  /** How long the app waits for the regular synchronisation of the vault before retrying. */
  SYNC_WAIT_MS: 20_000,
} as const;

/** Why a letter could not be shown – the reasons `openLetter` and the chat give (SPEC 5.8). */
export const FAILURE_CODES = [
  'length',
  'not_for_me',
  'not_mine',
  'key',
  'decrypt',
  'format',
  'signature',
  'metadata',
  'too_long',
  'missing',
  'no_keys',
  'keys_pending',
  'foreign',
  'unsealed',
  'unknown',
] as const;
export type FailureCode = (typeof FAILURE_CODES)[number];

/** The causes the admin sees, one per failure (SPEC 13 item 7). */
export const CAUSES = [
  'missing_keys',
  'incomplete_sync',
  'missing_local_data',
  'decryption',
  'signature',
  'metadata',
  'format',
  'length',
  'mapping',
  'missing_server_data',
  'unexpected_plaintext',
  'unknown',
] as const;
export type Cause = (typeof CAUSES)[number];

/** The step of opening a letter in which it failed. */
export const STEPS = [
  'length_check',
  'mapping_check',
  'key_lookup',
  'key_unwrap',
  'decrypt',
  'unpack',
  'signature',
  'metadata_check',
  'text_check',
  'server_data',
  'plaintext_check',
  'unknown',
] as const;
export type Step = (typeof STEPS)[number];

const STEP_OF: Record<FailureCode, Step> = {
  length: 'length_check',
  not_for_me: 'mapping_check',
  not_mine: 'mapping_check',
  foreign: 'mapping_check',
  key: 'key_unwrap',
  decrypt: 'decrypt',
  format: 'unpack',
  signature: 'signature',
  metadata: 'metadata_check',
  too_long: 'text_check',
  missing: 'server_data',
  no_keys: 'key_lookup',
  keys_pending: 'key_lookup',
  unsealed: 'plaintext_check',
  unknown: 'unknown',
};

const CAUSE_OF: Record<FailureCode, Cause> = {
  length: 'length',
  too_long: 'length',
  not_for_me: 'mapping',
  not_mine: 'mapping',
  foreign: 'mapping',
  key: 'decryption',
  decrypt: 'decryption',
  format: 'format',
  signature: 'signature',
  metadata: 'metadata',
  missing: 'missing_server_data',
  no_keys: 'missing_keys',
  keys_pending: 'incomplete_sync',
  unsealed: 'unexpected_plaintext',
  unknown: 'unknown',
};

/** A reason as the chat knows it; anything else is `unknown` (never passed on as text). */
export function failureCode(reason: string | undefined): FailureCode {
  return (FAILURE_CODES as readonly string[]).includes(reason ?? '')
    ? (reason as FailureCode)
    : 'unknown';
}

export function stepOf(code: FailureCode): Step {
  return STEP_OF[code];
}

/** Without the own keys on this device every failure is missing local data. */
export function causeOf(code: FailureCode, ownKeys: boolean): Cause {
  return ownKeys ? CAUSE_OF[code] : 'missing_local_data';
}

export const BROWSERS = [
  'chrome',
  'chromium',
  'edge',
  'firefox',
  'safari',
  'samsung',
  'opera',
  'other',
  'unknown',
] as const;
export const SYSTEMS = [
  'windows',
  'macos',
  'ios',
  'ipados',
  'android',
  'linux',
  'chromeos',
  'other',
  'unknown',
] as const;

const Version = v.pipe(v.string(), v.maxLength(20), v.regex(/^\d{1,3}\.\d{1,3}\.\d{1,3}$/));
const Major = v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(999)));
const MINUTE_MS = 60_000;
/** A time rounded to the minute (no finer clock that could tell devices apart). */
const Minute = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(4_102_444_800_000),
  v.check((ms) => ms % MINUTE_MS === 0),
);
const Available = v.picklist(['yes', 'no', 'unknown']);
const Freshness = v.picklist(['current', 'outdated', 'none', 'unknown']);
const Code = v.picklist(FAILURE_CODES);
const CauseName = v.picklist(CAUSES);

/** The technical state of the keys on this device – only whether they are there. */
const KeyState = v.strictObject({
  vaultLoaded: v.boolean(),
  vaultSynced: v.boolean(),
  ownKeys: v.picklist(['available', 'missing']),
  contactKeys: v.picklist(['available', 'missing', 'not_needed']),
  pendingSync: v.picklist(['none', 'running', 'unknown']),
});

export const DiagnosisData = v.strictObject({
  format: v.literal(DIAGNOSIS.FORMAT),
  versions: v.strictObject({
    /** The PostEulen version of the app (frontend); the server adds its own. */
    app: Version,
    /** Does a service worker of this build control the page, and is its cache this build's? */
    serviceWorker: Freshness,
    cache: Freshness,
  }),
  device: v.strictObject({
    browser: v.picklist(BROWSERS),
    browserVersion: Major,
    system: v.picklist(SYSTEMS),
    systemVersion: Major,
    deviceClass: v.picklist(['phone', 'tablet', 'desktop', 'unknown']),
    mode: v.picklist(['app', 'browser', 'unknown']),
    network: v.picklist(['online', 'offline', 'unknown']),
  }),
  letter: v.strictObject({
    role: v.picklist(['sender', 'recipient']),
    kind: v.picklist(['letter', 'cover_gold', 'cover_owl', 'cover_chick']),
    status: v.picklist(['in_flight', 'delivered', 'returned']),
    read: v.boolean(),
    /** `yes` only if this app session opened it before; nothing older is kept. */
    openedBefore: v.picklist(['yes', 'unknown']),
  }),
  error: v.strictObject({
    code: Code,
    cause: CauseName,
    step: v.picklist(STEPS),
    /** When this device first could not show the letter (in this session). */
    at: Minute,
  }),
  retry: v.strictObject({
    at: Minute,
    sync: v.picklist(['ok', 'timeout', 'offline', 'failed']),
    fetch: v.picklist(['ok', 'failed', 'not_found']),
    result: v.picklist(['readable', ...FAILURE_CODES]),
    cause: v.picklist(['none', ...CAUSES]),
  }),
  before: KeyState,
  after: KeyState,
  storage: v.strictObject({
    indexedDb: Available,
    localStorage: Available,
    serviceWorker: Available,
    webCrypto: Available,
    webAssembly: Available,
    persistent: Available,
    error: v.picklist(['none', 'unavailable', 'unknown']),
  }),
  protocol: v.strictObject({
    /** Highest letter format this app reads (1 plain, 2 with the font). */
    letterFormat: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(9)),
    vaultFormat: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(9)),
  }),
});
export type DiagnosisData = v.InferOutput<typeof DiagnosisData>;

/** What the app sends: the letter (only to find it and check who reports) and the report. */
export const DiagnosisSend = v.strictObject({ report: DiagnosisData });

/** Rounds a time down to the minute, as the report requires. */
export function toMinute(ms: number): number {
  return Math.floor(ms / MINUTE_MS) * MINUTE_MS;
}

// ── Showing a report: the same labels in the consent dialog's sections and in the export ──

export const SECTIONS = [
  'versions',
  'device',
  'letter',
  'error',
  'retry',
  'before',
  'after',
  'storage',
  'protocol',
] as const;
export type Section = (typeof SECTIONS)[number];

/** One line of a report: its section, field and value as plain words or numbers. */
export interface DiagnosisLine {
  readonly section: Section;
  readonly field: string;
  readonly value: string;
}

function valueText(value: unknown): string {
  if (value === null) return 'unknown';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  return String(value);
}

/** The lines of a report, section by section (times as UTC minutes). */
export function diagnosisLines(data: DiagnosisData): DiagnosisLine[] {
  const lines: DiagnosisLine[] = [];
  for (const section of SECTIONS) {
    const group = data[section] as Record<string, unknown>;
    for (const [field, value] of Object.entries(group)) {
      const timeField = field === 'at' && typeof value === 'number';
      lines.push({
        section,
        field,
        value: timeField ? new Date(value).toISOString().slice(0, 16) + 'Z' : valueText(value),
      });
    }
  }
  return lines;
}

/**
 * Possible causes and next steps for the admin, from one report or the two of a letter – hints,
 * never certainties (SPEC 13 item 7). Keys of texts in the admin panel.
 */
export type HintKey =
  | `cause_${Cause}`
  | 'readable_again'
  | 'versions_differ'
  | 'outdated_app'
  | 'only_recipient'
  | 'only_sender'
  | 'both_decrypt'
  | 'sync_incomplete';

export function diagnosisHints(
  reports: readonly { readonly data: DiagnosisData; readonly backend: string }[],
): HintKey[] {
  const hints = new Set<HintKey>();
  for (const { data, backend } of reports) {
    if (data.retry.result === 'readable') hints.add('readable_again');
    const cause = data.retry.cause === 'none' ? data.error.cause : data.retry.cause;
    hints.add(`cause_${cause}`);
    if (data.versions.app !== backend) hints.add('outdated_app');
    if (data.versions.serviceWorker === 'outdated' || data.versions.cache === 'outdated')
      hints.add('outdated_app');
    if (!data.after.vaultSynced || data.retry.sync !== 'ok') hints.add('sync_incomplete');
  }
  const sender = reports.find((r) => r.data.letter.role === 'sender');
  const recipient = reports.find((r) => r.data.letter.role === 'recipient');
  if (sender && recipient) {
    if (sender.data.versions.app !== recipient.data.versions.app) hints.add('versions_differ');
    const decrypt = (r: typeof sender) =>
      r.data.error.cause === 'decryption' && r.data.retry.result !== 'readable';
    if (decrypt(sender) && decrypt(recipient)) hints.add('both_decrypt');
  } else if (recipient) hints.add('only_recipient');
  else if (sender) hints.add('only_sender');
  return [...hints];
}
