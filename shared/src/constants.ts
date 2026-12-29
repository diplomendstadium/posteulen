/**
 * All numeric rules of the game, SPEC Anhang A. This is the only place where they are defined.
 * Gold is stored in tenths (1 gold = 10). Durations are milliseconds unless the name says otherwise.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const TIME = { MINUTE, HOUR, DAY } as const;

export const GOLD = {
  START: 30,
  /** Daily wage in the first DAILY_HIGH_DAYS days after the account was created (v0.4). */
  DAILY: 30,
  /** Daily wage afterwards (v0.4). */
  DAILY_LATER: 20,
  DAILY_HIGH_DAYS: 30,
  /** v0.7: 03:00 UTC (before 15:00). */
  DAILY_HOUR_UTC: 3,
  /** Loan owl of a species that carries short and long parchment only (v0.10: per species). */
  LOAN_PRICE: 1,
  /** v0.10: loan owl of a species that also carries gold (SPEC 9.6). */
  LOAN_PRICE_GOLD: 2,
  /** Owl biscuit; v0.10: again and again while the energy is not full (each time paid). */
  FEED_PRICE: 1,
  /** Favourite snack (v0.5); v0.10: like the biscuit, more than once while not full. */
  SNACK_PRICE: 2,
  /**
   * v1.5.0: a mealworm for a chick – once a day, always paid with gold (not from the pouch;
   * free for privileged players, SPEC 9.3, 9.9).
   */
  MEALWORM_PRICE: 1,
  TRANSFER_MIN: 1,
  TRANSFER_MAX: 200,
  /** Balance after a transfer must be strictly greater than this. */
  TRANSFER_MIN_REMAINING_EXCLUSIVE: 100,
  /** Menagerie wage as a share of the species price. */
  MENAGERIE_WAGE_SHARE: 0.1,
  TRANSACTIONS_KEPT: 20,
} as const;

export const LETTER = {
  SMALL_MAX_CHARS: 800,
  LARGE_MAX_CHARS: 15_000,
  /** 800 characters of up to 4 bytes plus the signed header fit (SPEC 5.9). */
  SMALL_PADDED_BYTES: 4096,
  /** 15,000 characters of up to 4 bytes plus header (v0.3). */
  LARGE_PADDED_BYTES: 65_536,
  /** Large letters written before v0.3 were padded to this size; they stay readable. */
  LEGACY_LARGE_PADDED_BYTES: 16_384,
  /** v3.0.1: three (before five) – own owls and loan owls (SPEC 8.4, 9.6). */
  MAX_RECIPIENTS: 3,
  /** Every letter and system message is deleted at the latest this many days after delivery. */
  RETENTION_MAX_DAYS: 365,
  /** Shorter periods a user can choose for their own copies (settings, v0.2). */
  RETENTION_CHOICES: [30, 90, 180, 365],
  /** v1.3.1: preselected for new accounts (accounts from before keep their period). */
  RETENTION_DEFAULT_DAYS: 180,
  /** v0.8.5: letters past their period are deleted once a week, on this weekday (1 = Monday). */
  RETENTION_WEEKDAY_UTC: 1,
  /**
   * v0.7: how long (hours) the owl rests at each recipient before flying on; the recipient may
   * hand it a reply to the sender meanwhile. 0 = no rest. v1.1: also 6 and 12 hours.
   */
  REST_HOURS_CHOICES: [0, 1, 2, 6, 12, 24, 48],
  /**
   * v0.8.5: preselected when writing a letter to people – 2 hours with an own owl, 24 hours
   * with a loan owl (until the writer picks a rest by hand; before: 1 hour for all).
   */
  REST_HOURS_DEFAULT_OWN: 2,
  REST_HOURS_DEFAULT_LOAN: 24,
} as const;

/** v3.1.0: letter drafts (SPEC 8.4) – one per conversation, encrypted and padded. */
export const DRAFT = {
  /** The plain draft is padded to a multiple of this many bytes before encrypting. */
  PADDED_BLOCK_BYTES: 4096,
  /** Largest stored draft (base64url of nonce, padded text and tag; a full long letter fits). */
  MAX_BLOB_CHARS: 90_000,
} as const;

export const FLIGHT = {
  BASE_SPEED_KMH: 25,
  ENERGY_PER_KM_NIGHT: 1,
  ENERGY_PER_KM_DAY: 1.5,
  /** Sun altitude in degrees above which it counts as day (twilight = day). */
  DAY_SUN_ALTITUDE_DEG: -6,
  EARTH_RADIUS_KM: 6371,
  MAX_STEP_KM: 2,
  MAX_STEP_MINUTES: 5,
  WAYPOINT_SPACING_KM: 25,
  CHICK_SPEED_KMH: 10,
  /**
   * v3.3.0: every leg between two real stops lasts at least this long in the air (SPEC 9.4.7);
   * a shorter one becomes a curved path of exactly this flight time (`curve.ts`).
   */
  MIN_LEG_MINUTES: 5,
  CHICK_FLY_HOURS: 1,
  CHICK_REST_HOURS: 1,
  /**
   * v1.5.1: planned delivery (SPEC 8.4, 9.4.2): the owl arrives at most this long after the
   * earliest possible arrival; it waits napping 10–30 km before the first recipient.
   */
  SCHEDULE_MAX_DELAY_HOURS: 72,
  SCHEDULE_WAIT_MIN_KM: 10,
  SCHEDULE_WAIT_MAX_KM: 30,
  /** Shorter delays than this are not planned (the owl flies straight there). */
  SCHEDULE_MIN_DELAY_MINUTES: 5,
} as const;

export const OWL = {
  START_ENERGY_MIN_SHARE: 0.6,
  START_ENERGY_MAX_SHARE: 1.0,
  /** Regeneration per hour at home and (v0.5) while sleeping on a flight, × recovery factor. */
  REGEN_SHARE_PER_HOUR: 0.1,
  FEED_SHARE: 0.1,
  /** Favourite snack (v0.5): +20 % of the maximum × recovery factor. */
  SNACK_SHARE: 0.2,
  /** v0.5: a day counts as cared for with this many different interactions. */
  CARE_DAY_INTERACTIONS: 2,
  /** Releasing an owl needs more than this many own owls (chicks count, 9.2.8). The most own
   * owls a player may have is the number of species (`maxOwnOwls` in game/owls.ts, 9.2.3). */
  RELEASE_ABOVE_OWN_OWLS: 5,
  NAME_MIN_CHARS: 2,
  NAME_MAX_CHARS: 20,
  /** Care bonus (9.3): the last 14 days with at least one hour at home, 10 of them cared for. */
  CARE_BONUS_WINDOW_DAYS: 14,
  CARE_BONUS_MIN_DAYS: 10,
  CARE_BONUS_MIN_HOME_HOURS: 1,
  /** How far back the care bonus looks for such days; care days and absences are kept as long. */
  CARE_BONUS_LOOKBACK_DAYS: 60,
  CARE_BONUS_FACTOR: 0.3,
  /** v3.3.4: 1/60 a day (before: 1/30), with the care bonus 1/200. */
  SICKNESS_PROBABILITY: 1 / 60,
  SICKNESS_HOUR_UTC: 3,
  SICKNESS_GRACE_DAYS: 28,
  MENAGERIE_DAYS: 7,
  EGG_PROBABILITY: 1 / 100,
  /**
   * v1.3.1: pairs (9.9) – ×2 if a male of her species was ready at home with her for more than
   * 6 hours on 2 of the last 7 days, ×2 if one was ready at home at a recipient while she
   * rested there for at least 2 hours; both together ×3.
   */
  PAIR_WINDOW_DAYS: 7,
  PAIR_MIN_DAYS: 2,
  PAIR_MIN_HOURS: 6,
  VISIT_MIN_HOURS: 2,
  BROODING_DAYS: 7,
  CHICKS_MIN: 1,
  CHICKS_MAX: 3,
  CHICK_GIFT_FROM_COUNT: 2,
  /** v0.8.5: five days to choose the gift and the names (before: 24 hours, 9.9). */
  CHICK_GIFT_DEADLINE_HOURS: 120,
  CHICK_NAME_DEADLINE_HOURS: 120,
  /**
   * v1.5.0: a reminder every day until the chick is given away – 24, 48, 72 and 96 hours after
   * hatching, the last one day before the lot (v0.8.5 to v1.4.3 only that last one).
   */
  CHICK_GIFT_REMINDER_EVERY_HOURS: 24,
  CHICK_ADULT_AT_MOTHER_DAYS: 14,
  CHICK_ADULT_AT_RECIPIENT_DAYS: 7,
} as const;

/**
 * The owl rescue centre (SPEC 8.13, 9.8): a sick own owl needs a random number of counted
 * interactions to get well (it only sees the progress in per cent; v1.3.1: 6–25); a wild sick
 * owl needs price × 4 × a random factor of 0.7–1.3 (v1.3.1, rolled when it comes in). Two wild
 * owls per account (v1.4.3; v1.3.1: one); a healed wild owl stays with the player with this
 * chance, otherwise it flies off into freedom.
 */
export const RESCUE = {
  OWN_MIN_CARE: 6,
  OWN_MAX_CARE: 25,
  WILD_SLOTS: 2,
  WILD_PRICE_FACTOR: 4,
  WILD_RANDOM_MIN: 0.7,
  WILD_RANDOM_MAX: 1.3,
  STAY_CHANCE: 0.5,
  /** Never as wild sick owls (SPEC 8.13). */
  WILD_EXCLUDED: ['phoenix', 'virginiauhu', 'zimtwangenkauz', 'moosohreule'],
  /** Early spring of the rescue centre pictures: 15 February to 15 March (SPEC 9.11). */
  EARLY_SPRING_FROM: { month: 2, day: 15 },
  EARLY_SPRING_TO: { month: 3, day: 15 },
} as const;

/**
 * Badges after the name of an own owl by the kilometres it has flown (9.2.1): 🌍 for more than
 * the Earth's circumference, 🌙 from the distance Earth–Moon, 👑 from a million kilometres. The
 * highest badge replaces the lower ones.
 */
export const BADGES = {
  globe: { KM: 40_030, SYMBOL: '🌍' },
  moon: { KM: 384_400, SYMBOL: '🌙' },
  crown: { KM: 1_000_000, SYMBOL: '👑' },
} as const;

/**
 * Long conversations (8.4): from this many letters (or system messages) on, a chat first shows
 * only the latest ones (and everything unread); "Ältere Briefe im Keller suchen" adds the next
 * `CELLAR_STEP` older ones per tap.
 */
export const CHAT = {
  WINDOW_FROM: 11,
  RECENT: 10,
  CELLAR_STEP: 30,
} as const;

/** The figures of the instance on the start page are counted at most this often (8.1). */
export const INSTANCE_STATS_CACHE_MS = 10 * 60 * 1000;

/**
 * Giving gold or owls (SPEC 9.1.4, 9.2.7): one gift in 14 days, and only for players active on 7
 * of the last 14 days, with letters from people received on 4 and letters to people sent on 4 of
 * them. Explained to the players only as "only active players, every two weeks" (SPEC 9.1.5).
 */
export const GIFTS = {
  WINDOW_DAYS: 14,
  /** v3.3.4: one pen friendship is enough for those who look in every three days (before: 7, 4, 4). */
  MIN_ACTIVE_DAYS: 5,
  MIN_RECEIVED_LETTERS: 3,
  MIN_SENT_LETTERS: 3,
} as const;

/**
 * v2.0.2: every uploaded picture is decoded, turned upright, scaled down and encoded anew as WebP
 * – without any metadata (camera, place, time, colour profile; SPEC 2.2, 10.11). Today the
 * pictures of bot letters; later also pictures players send (then cleaned in the browser before
 * the end-to-end encryption, `web/src/lib/image-clean.ts`).
 */
export const IMAGES = {
  MAX_UPLOAD_BYTES: 5 * 1024 * 1024,
  MAX_INPUT_PIXELS: 40_000_000,
  MAX_EDGE_PX: 1600,
  /** WebP quality, 0–100. */
  QUALITY: 82,
} as const;

/**
 * v2.0.2: the maintenance mode (SPEC 13 item 17). The admin plans start and end; the app shows a
 * banner that cannot be closed from the announcement on, and during the maintenance only the
 * admin panel works.
 */
export const MAINTENANCE = {
  /** Longest maintenance (hours). */
  MAX_HOURS: 72,
  /** The start lies at most this far ahead (days). */
  MAX_AHEAD_DAYS: 90,
  /** Suggested announcement before the start (hours). */
  ANNOUNCE_DEFAULT_HOURS: 48,
  /** Open apps look again after the planned end, spread over this much time (ms). */
  RECHECK_SPREAD_MS: 60_000,
} as const;

/**
 * v2.0.2: the gift holidays (SPEC 9.1.5): from 21 to 24 December and from Good Friday to Easter
 * Sunday (UTC days, both ends included) a gift or swap in the last 14 days does not hold anyone
 * back. The other conditions stay, and a gift from these days counts afterwards.
 */
export const GIFT_HOLIDAYS = {
  /** Christmas: month and first and last day. */
  CHRISTMAS_MONTH: 12,
  CHRISTMAS_FROM_DAY: 21,
  CHRISTMAS_TO_DAY: 24,
  /** Easter: days relative to Easter Sunday (Good Friday = −2). */
  EASTER_FROM_OFFSET_DAYS: -2,
  EASTER_TO_OFFSET_DAYS: 0,
} as const;

/**
 * v2.0.0: the owl bazaar (SPEC 9.13). Players swap owls one for one – anonymously, only while
 * they may give an owl away (9.1.5); a swap counts as a gift for both.
 */
export const BAZAAR = {
  /** Own offers at the same time. */
  MAX_OFFERS: 3,
  /** Offers of others shown on each visit (a new random choice each time). */
  SHOWN: 4,
  /** An offer is valid for two weeks. */
  OFFER_DAYS: 14,
  /** An owl on its way may be offered or given if it is back home within this time. */
  AWAY_MAX_HOURS: 48,
  /** The new holder sees the owl on the map only after this share of its way (random). */
  REVEAL_MIN_SHARE: 0.05,
  REVEAL_MAX_SHARE: 0.25,
  /** Daily check (UTC, after the day log of 04:00): offers of players who may not swap now go. */
  PRUNE_HOUR_UTC: 5,
} as const;

/**
 * Motivation of an owl (v0.5), stored in tenths: 0.8–1.2. It sinks by 0.1 every night at 00:00
 * UTC and rises by 0.1 for each kind of interaction once a day. At departure it multiplies
 * energy, speed and recovery for the whole trip.
 */
export const MOTIVATION = {
  MIN: 8,
  MAX: 12,
  START: 10,
  STEP: 1,
  /** Loan owls come with 0.8, 0.9 or 1.0 (derived per user, day and species). */
  LOAN_MIN: 8,
  LOAN_MAX: 10,
  DECAY_HOUR_UTC: 0,
} as const;

/** v0.5.1: share of healthy owls at home that nap by day (rolled at each opening of the list). */
export const OWL_NAP_SHARE = 0.5;
/** v0.5.1: no nap picture within ten minutes after the last interaction. */
export const OWL_NAP_AFTER_CARE_MS = 10 * TIME.MINUTE;

/** v1.1: the Christmas season (SPEC 9.11): first Sunday of Advent to the end of 26 December. */
export const CHRISTMAS = {
  LAST_MONTH: 12,
  LAST_DAY: 26,
  /** Pairs of Christmas parchment (own and other side), one rolled per conversation. */
  PAPERS: 4,
} as const;

/**
 * v1.2.1: the seasons of the desk pictures on top of the letters page (SPEC 9.11): the first
 * month of each season. Winter runs from the end of the Christmas season to the end of
 * February, November from 1 November to the start of the Christmas season – worldwide the same.
 */
export const DESK_SEASONS = {
  SPRING_FIRST_MONTH: 3,
  SUMMER_FIRST_MONTH: 6,
  AUTUMN_FIRST_MONTH: 9,
  NOVEMBER_FIRST_MONTH: 11,
} as const;

export const MENAGERIE = {
  OFFER_HOUR_UTC: 0,
  MAX_LOANS_PER_SPECIES: 1,
  LOAN_EXPIRY_HOURS: 24,
  /** Loan owls of the post office start with 75–100 % of their energy (9.6). */
  LOAN_START_ENERGY_MIN_SHARE: 0.75,
  LOAN_START_ENERGY_MAX_SHARE: 1.0,
} as const;

/**
 * Bored owls (9.2.9): an own adult owl that has not come home from a flight to people for 21 days
 * (times in the rescue centre, brooding, lent to the post office or on holiday do not count) is
 * bored; if it is not sent to a person with a letter or gold within 7 more days, it flies off into
 * freedom – never the last adult owl of a player. Counted once a day at this hour.
 */
export const BOREDOM = {
  BORED_AFTER_DAYS: 21,
  ESCAPE_AFTER_DAYS: 7,
  HOUR_UTC: 6,
} as const;

/** The most own owls (9.2.3): while a player has reached it, a system message once a week. */
export const OWL_LIMIT = {
  NOTICE_EVERY_DAYS: 7,
} as const;

/**
 * Holiday mode (8.10, 9.12): up to three holidays per calendar year (UTC year of the start), each
 * at most six weeks and at least one day long, planned at most 92 days ahead. The owls fly
 * straight to the owl care station on the island of Inchlonaig in Loch Lomond and back, at the
 * speed of their species (chicks at chick speed), without using energy – so that all are home
 * exactly when the holiday ends. An owl only sets off while at least two hours are left.
 */
export const VACATION = {
  PER_YEAR: 3,
  MAX_DAYS: 42,
  MIN_HOURS: 24,
  PLAN_AHEAD_DAYS: 92,
  MIN_TRIP_HOURS: 2,
  ISLAND: { lat: 56.0962, lon: -4.6115 },
} as const;

export const ACCOUNT = {
  USER_NAME_MIN_CHARS: 3,
  USER_NAME_MAX_CHARS: 20,
  PASSWORD_MIN_CHARS: 15,
  /** v1.5.3: words of the passphrase suggested at registration (SPEC 7.2, 8.2; 7 776 each). */
  PASSPHRASE_WORDS: 4,
  /** v1.5.3: one of these joins all words of a suggestion ('' = none), drawn at random. */
  PASSPHRASE_SEPARATORS: ['-', '/', '!', '?', '&', '.', ''],
  PASSWORD_MAX_CHARS: 256,
  NAME_LOCK_DAYS: 90,
  /** Moves per calendar month (UTC), however close together (7.3). */
  HOME_CHANGES_PER_MONTH: 3,
  /** Coordinates are rounded to this many decimal places (0.01°). */
  HOME_DECIMALS: 2,
  CONTACT_REQUESTS_PER_DAY: 20,
  CONTACT_REQUEST_EXPIRY_HOURS: 24,
  INACTIVE_AFTER_DAYS: 21,
  ADMIN_ACTIVE_WINDOW_DAYS: 30,
  AUTO_DELETE_DEFAULT_DAYS: 180,
  AUTO_DELETE_MIN_DAYS: 60,
  AUTO_DELETE_WARNING_DAYS: 30,
  INACTIVITY_HOUR_UTC: 4,
  SELF_DELETE_GRACE_HOURS: 24,
  USER_SESSION_IDLE_DAYS: 30,
  /** v0.7: an admin login expires after 10 minutes without activity (was 8 hours). */
  ADMIN_SESSION_IDLE_MINUTES: 10,
  /** v0.8: a login to the bots control centre expires after 12 hours without activity. */
  BOTS_SESSION_IDLE_HOURS: 12,
  REGISTRATION_RESERVATION_MINUTES: 10,
  INVITE_CODE_VALID_HOURS: 48,
  REAUTH_TOKEN_MINUTES: 5,
} as const;

export const SECURITY = {
  LOGIN_BACKOFF_FROM_FAILURE: 5,
  LOGIN_BACKOFF_MAX_MINUTES: 15,
  LOGIN_CAPTCHA_FROM_FAILURE: 3,
  /** Argon2id parameters for OPAQUE key stretching (SPEC 5.3, D-03). */
  ARGON2_MEMORY_KIB: 65_536,
  ARGON2_ITERATIONS: 3,
  ARGON2_PARALLELISM: 4,
  MAX_REQUEST_BYTES: 64 * 1024,
  /** Sending letters: 5 large letters (64 KiB padded each) as Base64 need about 440 KB. */
  MAX_LETTER_REQUEST_BYTES: 512 * 1024,
  /** Letters to bots: plain text, one recipient. */
  MAX_BOT_LETTER_REQUEST_BYTES: 128 * 1024,
  PUSH_VERIFY_SECONDS: 60,
  /**
   * v1.2.4: a push that failed for a passing reason (network, 408, 429, 5xx) is tried again
   * after these waits (minutes), at most within a day of the event (SPEC 11.3).
   */
  PUSH_RETRY_MINUTES: [1, 5, 30, 120, 360],
  /** Push subscription changes and test pushes per account and hour (v0.6.1). */
  PUSH_CHANGES_PER_HOUR: 10,
  /** Identical error log entries within this time count up one entry (v0.6.1). */
  ERROR_LOG_MERGE_MINUTES: 60,
} as const;

export const BOTS = {
  /**
   * The map of the control centre shows bot owls only on a grid of this many degrees (the
   * middle of the cell): never where a player lives, also not while an owl rests there (10.12).
   */
  CENTRE_MAP_GRID_DEG: 1,
  /** The Erklärbär (SPEC 10.2): hard-coded, one per account. */
  EXPLAINER_SPEED_KMH: 200,
  EXPLAINER_HOME: { lat: 52.52, lon: 13.405 },
  REPLY_AFTER_HOURS: 2,
  /** v0.8: replies of the Erklärbär have at most 500 characters; other bots have no limit. */
  EXPLAINER_REPLY_MAX_CHARS: 500,
  AI_RETRY_HOURS: 24,
  /** Daily AI calls of the Erklärbär (own quota since v0.8, SPEC 10.5). */
  AI_DAILY_LIMIT_DEFAULT: 200,
  /** v0.8: daily AI calls of all control-centre bots together. */
  CENTRAL_AI_DAILY_LIMIT_DEFAULT: 500,
  SUMMARY_MAX_WORDS: 250,
  CONTEXT_LETTERS: 6,
  /** v0.8.3: the control-centre bots get the last 15 letters word for word (older: summary). */
  CENTRAL_CONTEXT_LETTERS: 15,
  EXPLAINER_LETTER_DAYS: [0, 1, 2, 3, 4, 7],
} as const;

/** v0.8: bots of the control centre (SPEC 10.6 ff.). */
export const CENTRAL_BOTS = {
  NAME_MIN_CHARS: 3,
  /** v0.8.3: up to 30 characters (players: 20, so a bot name never collides with a new one). */
  NAME_MAX_CHARS: 30,
  /** v1.2.1: up to 16 000 characters (before 8 000). */
  CHARACTER_MAX_CHARS: 16_000,
  CONTEXT_MAX_CHARS: 8000,
  /** Permanent motivation of bot owls in tenths: 0.5 to 20.0. */
  MOTIVATION_MIN: 5,
  MOTIVATION_MAX: 200,
  MOTIVATION_DEFAULT: 10,
  /** How long a bot owl waits at the player before it flies back (hours). */
  REST_HOURS_MAX: 168,
  REST_HOURS_DEFAULT: 24,
  /** v0.8.5: sent events (with deliveries and unused pictures) are deleted after 36 months. */
  EVENT_RETENTION_MONTHS: 36,
  /** Spontaneous AI reply only if no letter event is planned within this many days. */
  SPONTANEOUS_WINDOW_DAYS: 28,
  REPLY_AFTER_HOURS: 2,
  /** Up to two pictures per letter, uploads of at most 5 MB each (JPEG, PNG, WebP; v0.8.3, before 2 MB). */
  MEDIA_PER_LETTER: 2,
  // v2.0.2: the same limits as every uploaded picture (IMAGES).
  MEDIA_MAX_UPLOAD_BYTES: IMAGES.MAX_UPLOAD_BYTES,
  MEDIA_MAX_INPUT_PIXELS: IMAGES.MAX_INPUT_PIXELS,
  MEDIA_MAX_EDGE_PX: IMAGES.MAX_EDGE_PX,
  /** Gifts in events: like vouchers, 0.1 to 100 gold per player (tenths). */
  GIFT_GOLD_MIN: 1,
  GIFT_GOLD_MAX: 1000,
  /** v1.3.1: owl biscuits or treats a bot puts into a letter (SPEC 10.8). */
  GIFT_BAG_MAX: 10,
  /**
   * v3.3.0: owl gifts (SPEC 10.8): letter texts of their own for 2 or 3 species, and an own list
   * of names (one per line) for male and female owls, each at most this many names.
   */
  SPECIES_TEXTS_MIN: 2,
  SPECIES_TEXTS_MAX: 3,
  GIFT_NAMES_MAX: 500,
  /** Export/import (SPEC Anhang S). */
  EXPORT_FORMAT: 'posteulen-bots',
  EXPORT_VERSION: 1,
  IMPORT_MAX_BYTES: 64 * 1024 * 1024,
  IMPORT_MAX_FILES: 2000,
  /** The archive and the list of letters shown per event. */
  STATS_RECENT_DAYS: 30,
} as const;

/** Friendly request for donations as a system message (v0.3), on every server. */
/**
 * v1.5.0: the instance celebrates letters between people (SPEC 11.1, Anhang C) – a system
 * message to every account at 1,000, 5,000, 10,000, 50,000, 100,000 and 1,000,000 letters, after
 * that every further 500,000.
 */
export const LETTER_MILESTONES = {
  FIRST: [1_000, 5_000, 10_000, 50_000, 100_000, 1_000_000],
  EVERY_AFTER: 500_000,
} as const;

export const DONATION = {
  INTERVAL_DAYS: 35,
  URL: 'https://ko-fi.com/posteulen',
  /** Number of different texts, shown in turn. */
  TEXTS: 3,
} as const;

/** v0.7.1: short, unencrypted messages from users to the admin (SPEC 8.10, 13). */
export const FEEDBACK = {
  MAX_CHARS: 300,
  /** Deleted this many days after they arrived. */
  RETENTION_DAYS: 90,
} as const;

/** v1.5.3: news from the admin panel as system messages for chosen players (SPEC 13 item 16). */
export const ADMIN_INFO = {
  /** At most this many players at a time. */
  MAX_RECIPIENTS: 3,
  /** Their messages go after this many days (like the messages to the admin). */
  RETENTION_DAYS: 90,
  /** An event of the control centre is announced this many minutes before it runs. */
  EVENT_LEAD_MINUTES: 60,
  /** The weekly report: Monday (UTC day of the week, 0 = Sunday) at this hour UTC. */
  WEEKLY_DAY: 1,
  WEEKLY_HOUR_UTC: 8,
} as const;

/**
 * v1.5.3: the daily check of the installed packages at osv.dev (SPEC 13 item 13): at most this
 * many findings are listed in the panel (all of them in the error log).
 */
export const OSV = {
  MAX_LISTED: 50,
} as const;

/** v1.2.4: the history of broadcasts in the admin panel (SPEC 13 item 6). */
export const BROADCAST = {
  /** Entries of the history are deleted this many days after they were sent. */
  HISTORY_DAYS: 180,
} as const;

/** v0.7: vouchers for gold or an owl, created in the admin panel (SPEC 13). */
export const VOUCHER = {
  VALID_DAYS: 90,
  /** Gold in tenths: 0.1 to 100.0. */
  GOLD_MIN: 1,
  GOLD_MAX: 1000,
  /** v1.3.1: owl biscuits or treats for the pouch: 1 to 50. */
  BAG_MAX: 50,
} as const;

export const MAP = {
  WEST_LON: -10.7,
  EAST_LON: 24.0,
  SOUTH_LAT: 35.8,
  NORTH_LAT: 60.6,
  LAND_MASK_RESOLUTION_DEG: 0.02,
  /** v0.8: coarse land/water mask of the whole world (bots live anywhere on land). */
  WORLD_MASK_RESOLUTION_DEG: 0.1,
  CLIENT_REFRESH_MINUTES: 5,
  /** Cities on the map (v0.2): from this population when zoomed in, … */
  CITY_MIN_POPULATION: 200_000,
  /** … only from this population when zoomed out. */
  CITY_BIG_POPULATION: 1_000_000,
  /** Zoom factor (full width / visible width) from which the smaller cities appear. */
  CITY_SMALL_FROM_ZOOM: 2.5,
} as const;

/** v3.1.1: the search for a home by the name of a place (SPEC 12.4). */
export const PLACES = {
  /** GeoNames places from this population (tools/places/build.ts). */
  MIN_POPULATION: 1_000,
  /** Hits shown at most, and letters typed before the search begins. */
  RESULTS: 8,
  MIN_QUERY: 2,
  /** A chosen place is shown with this share of the width of the European section. */
  FOCUS_WIDTH: 1 / 20,
} as const;

export const OPERATIONS = {
  ERROR_LOG_RETENTION_DAYS: 30,
  BACKUP_RETENTION_DAYS: 7,
  FOREGROUND_POLL_SECONDS: 60,
  /** The event worker never sleeps longer than this (SPEC 4.5). */
  WORKER_MAX_SLEEP_MS: HOUR,
} as const;

/**
 * v1.2.1: the server dashboard of the admin panel (SPEC 13 item 13). posteulen-stats.timer measures
 * every 10 minutes; CPU and RAM are averaged over the last 7 days.
 */
export const SERVER_LOAD = {
  WINDOW_DAYS: 7,
  /** The measurement file is never read beyond this size (a week is about 50 KB). */
  MAX_FILE_BYTES: 256 * 1024,
} as const;

/**
 * v1.4.2: free space on the partition of the database (SPEC 13 item 14). At or below `BLOCK_GB`
 * players cannot write letters and open registration needs an invite code; above `WARN_GB` all
 * is as before. At or below `WARN_GB` the admin gets a note in the error log. The admin can
 * change both values (whole or half gigabytes; the warning always above the barrier).
 */
export const STORAGE = {
  BLOCK_GB: 3,
  WARN_GB: 4,
  MIN_GB: 0.5,
  MAX_GB: 1000,
  /** The server measures at most this often, when it needs to know (no timer of its own). */
  CHECK_SECONDS: 60,
} as const;

/**
 * v1.4.3: the second factor (SPEC 5.11): TOTP after RFC 6238 (HMAC-SHA1, 6 digits, 30 seconds,
 * one step of clock drift either way, each step used once) and 10 single-use backup codes of 10
 * characters. A setup waits 10 minutes for its first code; after the password a login has 5
 * minutes and 5 tries for the code.
 */
export const TWO_FACTOR = {
  DIGITS: 6,
  PERIOD_SECONDS: 30,
  WINDOW_STEPS: 1,
  SECRET_BYTES: 20,
  BACKUP_CODES: 10,
  BACKUP_CODE_CHARS: 10,
  SETUP_MINUTES: 10,
  TICKET_MINUTES: 5,
  TICKET_TRIES: 5,
  ISSUER: 'PostEulen',
} as const;

/**
 * v3.0: live view (SPEC 8.14) – satellite pictures of the BKG Sentinel-2 mosaic, fetched by the
 * browser only after the player agreed (valid for 28 days per account and browser). The picture
 * is fetched in the native grid of the mosaic (EPSG:3035, 10 m per pixel) and shown at 4 m per
 * CSS pixel (2.5 times enlarged). A piece covers the visible circle around the owl and lies
 * ahead of it in its direction; the next one is fetched when less than 2 minutes of flight are
 * left in the current one – never sooner than 5 seconds after the last one was shown, one at a
 * time, after failures with growing waits (10 s, 20 s, 40 s … at most 5 minutes). The view
 * checks every second whether the owl still flies, in daylight, over covered ground. v3.0.1: one
 * opening lasts at most 5 minutes, and an account may watch for at most 60 minutes per (UTC)
 * day in this browser.
 */
export const LIVE = {
  WMS_URL: 'https://sgx.geodatenzentrum.de/wms_sen2europe',
  WMS_ORIGIN: 'https://sgx.geodatenzentrum.de',
  WMS_LAYER: 'rgb',
  WMS_CRS: 'EPSG:3035',
  CONSENT_DAYS: 28,
  NATIVE_METRES_PER_PX: 10,
  METRES_PER_CSS_PX: 4,
  TILE_MIN_PX: 1024,
  TILE_MAX_PX: 2048,
  /** The stage is at most this large (CSS pixels each way) – very large screens get a frame. */
  STAGE_MAX_CSS_PX: 1600,
  /** Spare room between the visible circle and the edge of a piece behind the owl. */
  TILE_MARGIN_M: 300,
  PREFETCH_LEAD_SECONDS: 120,
  MIN_FETCH_GAP_MS: 5_000,
  BACKOFF_BASE_MS: 10_000,
  BACKOFF_MAX_MS: 300_000,
  /** A picture that does not arrive in this time counts as failed. */
  FETCH_TIMEOUT_MS: 45_000,
  CHECK_INTERVAL_MS: 1_000,
  /** Frames at most this often – the landscape moves only a few pixels per second. */
  MAX_FPS: 30,
  /** The direction turns smoothly (time constant of the smoothing). */
  HEADING_SMOOTH_MS: 1_500,
  /** The owl cards and the list of owls on the way look again this often (button shown?). */
  BUTTON_CHECK_MS: 30_000,
  /** Coverage mask: so much distance to every gap of the mosaic (whole picture inside). */
  COVERAGE_MARGIN_KM: 6,
  /** v3.0.1: one opening ends by itself after this much watching (SPEC 8.14). */
  SESSION_MS: 5 * MINUTE,
  /** v3.0.1: watching time per account and (UTC) day, counted in this browser. */
  DAY_MS: 60 * MINUTE,
  /** v3.0.1: at most this much counts between two checks – a device asleep does not use it up. */
  MAX_COUNTED_STEP_MS: 5_000,
} as const;

/**
 * v3.1.0: the 3D view of the live view (SPEC 8.14) – terrain from the Terrain Tiles of the AWS
 * open data registry (Terrarium PNG, Web Mercator), the satellite pictures of the BKG draped on
 * top, seen over the owl's shoulder.
 */
export const LIVE_3D = {
  /** Original bucket (us-east-1); the EU replica answers every object with 403 (D-605). */
  TERRAIN_URL: 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium',
  TERRAIN_ORIGIN: 'https://elevation-tiles-prod.s3.amazonaws.com',
  /** Zoom of the Terrarium tiles: about 25 m per pixel in central Europe. */
  TERRAIN_ZOOM: 12,
  TERRAIN_TILE_PX: 256,
  /** A terrain tile larger than this is no Terrarium tile of 256 × 256 pixels. */
  TERRAIN_MAX_BYTES: 1024 * 1024,
  /** Terrain tiles fetched at the same time (all from the same host). */
  TERRAIN_PARALLEL: 4,
  /** Decoded terrain tiles kept in memory while the view is open (about 256 KB each). */
  TERRAIN_CACHE_TILES: 64,
  /** Heights below this (the sea floor of the bathymetry) are drawn at sea level. */
  SEA_LEVEL_M: 0,
  /** Samples of the height grid per picture piece: one per this many metres. */
  HEIGHT_SAMPLE_M: 40,
  HEIGHT_GRID_MAX: 512,
  /** Camera: tilt from the vertical, vertical field of view (degrees). */
  CAMERA_TILT_DEG: 40,
  CAMERA_FOV_DEG: 50,
  /** v3.3.0: the horizontal field of view at most – very wide stages see less high instead. */
  MAX_HFOV_DEG: 100,
  /** Terrain heights are drawn this much higher (gentle exaggeration). */
  EXAGGERATION: 1.5,
  /** Sight distance ahead of the owl: 10 km on tall phone screens, 6 km on wide ones. */
  SIGHT_MIN_M: 6_000,
  SIGHT_MAX_M: 10_000,
  /**
   * The circle that must be covered by picture and heights (v3.3.0: from the shape of the stage,
   * the ground below the owl and a safety margin; this cap only against absurd values).
   */
  VIEW_RADIUS_MAX_M: 16_000,
  /** v3.3.0: the circle is this much larger than the corners of the screen on the ground … */
  VIEW_SAFETY: 1.08,
  /** … plus this (metres). */
  VIEW_MARGIN_M: 400,
  /**
   * v3.3.0: the ground may lie this far (metres, drawn) below the ground under the owl – at least
   * and at most; in between from the heights of the piece in use.
   */
  RELIEF_MIN_M: 150,
  RELIEF_MAX_M: 2000,
  /** v3.3.0: a piece of the 3D view reaches this much farther ahead than the area it must hold. */
  AREA_ROOM_M: 4000,
  /** v3.3.0: the predicted way is sampled this often (ms) for the area the view needs. */
  AREA_STEP_MS: 5000,
  /**
   * v3.3.0: pixels of a piece of the 3D view each way – more on strong desktop devices; a larger
   * area is fetched coarser instead, at most so many metres per pixel.
   */
  TILE_MAX_PX_STRONG: 3072,
  MAX_METRES_PER_PX: 20,
  /** v3.3.0: where the loaded ground ends, it fades into the haze over this distance (metres). */
  EDGE_FADE_M: 1500,
  /** v3.3.0: the satellite picture fades in over the drawn terrain in this time. */
  PICTURE_FADE_MS: 900,
  /** v3.3.0: where a picture ends, it blends into the drawn terrain over this distance. */
  PICTURE_EDGE_M: 400,
  /** The owl sits this far down the screen (0.5 = the middle). */
  OWL_SCREEN_Y: 0.58,
  /** Height of the owl above the ground, at least and normally (metres, drawn). */
  OWL_MIN_CLEARANCE_M: 80,
  OWL_CLEARANCE_M: 250,
  /** It looks this far ahead (at least; else 150 s of flight) and climbs at most so steeply. */
  LOOKAHEAD_MIN_M: 1_500,
  LOOKAHEAD_SECONDS: 150,
  CLIMB_SLOPE: 0.35,
  /** Time constant of the damped height of the owl (and with it the camera). */
  ALTITUDE_SMOOTH_MS: 4_000,
  /** The camera keeps at least this much above the ground below it. */
  CAMERA_CLEARANCE_M: 300,
  /** Terrain pieces (chunks) per side of a picture piece, and their levels of detail. */
  CHUNKS: 8,
  LOD_SEGMENTS: [32, 16, 8],
  /** Chunks nearer to the owl than these distances (× sight distance) get the finer levels. */
  LOD_DISTANCES: [0.35, 0.7],
  /** Frames: if fewer than this many per second arrive for a while, the detail goes down … */
  SLOW_FPS: 20,
  /** … and below this at the lowest level for so long, the view goes back to 2D. */
  TOO_SLOW_FPS: 12,
  PERF_WINDOW_MS: 3_000,
  TOO_SLOW_MS: 6_000,
  /** Largest picture texture (pixels per side); pieces are at most this large anyway. */
  MAX_TEXTURE_PX: 3072,
  /** Pixel ratio of the 3D picture at the best and the lowest level of detail. */
  MAX_PIXEL_RATIO: 1.5,
  MIN_PIXEL_RATIO: 0.75,
  /** Gentle shading of slopes (share of the light) and the haze in the distance. */
  SHADING: 0.28,
  HAZE: 0.55,
} as const;
