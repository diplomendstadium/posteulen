/**
 * Privacy policy and imprint in English (v0.4): translation of the standard texts in
 * legal.ts, with the same section ids. Whoever runs an instance adapts both on their own.
 */
import { ADMIN_INFO, ACCOUNT, FEEDBACK, LETTER, LIVE, OPERATIONS } from '../constants.ts';
import { TERRAIN_SOURCES } from '../live/terrain-credits.ts';
import { en } from './en.ts';
import type { HelpSection } from './help.ts';

export const PRIVACY_INTRO_EN =
  'In short: PostEulen stores as little as possible. Only you can read letters between people, IP addresses are not stored, and there are neither adverts nor analytics tools.';

export const PRIVACY_SECTIONS_EN: readonly HelpSection[] = [
  {
    id: 'gespeichert',
    title: 'What is stored',
    blocks: [
      'PostEulen asks neither for an email address nor for your real name or phone number. Only what the app needs to work is stored:',
      [
        'Account: user name, fictional home (rounded to about 1 km), day of registration, day of your last activity (only the day, no time) and the language of the app you have chosen. In addition, for 15 days, on which days you were active and how many letters you sent to people and got from people on those days – only the number, never with whom; that is how PostEulen knows who may give away and swap right now.',
        'Sign-in: an OPAQUE record. Your password cannot be derived from it; the password itself never leaves your device.',
        'Two-factor sign-in (only if you switch it on): the secret for the codes of your app, encrypted with a key of the server, when you switched it on, the last time step used and the unused backup codes only as values that cannot be reversed. Switching it off or deleting the account removes all of it.',
        `Session: a check value of your session cookie and the time it was last used; deleted after ${ACCOUNT.USER_SESSION_IDLE_DAYS} days without use.`,
        'Keys: your public keys readably, your private keys and your contact vault only encrypted. Only your device knows the key for them while you are signed in.',
        'Contacts: who is connected with whom, open contact requests (at most 24 hours) and key warnings.',
        'Letters between people: only encrypted. The server can read sender, recipient, times, parchment size, delivery and read status (only yes/no).',
        'Game state: gold, the last 20 bookings, owls with their values and flights, the start and end of your holidays (holiday mode).',
        'Bot chats and system messages: in plain text (see below).',
        `Letter drafts (voluntary, one per chat): only encrypted with a key that only you have – the server can only read their rough size, the time and which chat they belong to. Deleted when sent, when discarded, with the chat, with the account and at the latest ${LETTER.RETENTION_MAX_DAYS} days after they were last saved.`,
        `Messages to the admin (voluntary, from the settings): in plain text and without the sender, for ${FEEDBACK.RETENTION_DAYS} days. The account only keeps the day of the last message (for the limit of one message a day). If the admin has named up to three players for the admin info, they get the text without the sender as a system message, too. The same players also get new entries of the error log, a preview of the bots’ events and, once a week, the summed-up numbers of the instance – none of it names individual accounts. With them it is deleted after ${ADMIN_INFO.RETENTION_DAYS} days, and at once when their access ends.`,
        'Notifications: the address of your push subscription and notifications not yet confirmed (without content).',
        `Name locks: for deleted or old names only a non-reversible check value, for ${ACCOUNT.NAME_LOCK_DAYS} days.`,
      ],
      'The admin only sees totals (for example the number of accounts and letters per day), an error log without personal data and the messages users voluntarily send them (without the sender; what is in them is up to you). The admin has no list of users, no access to letters and cannot change anything in accounts. The database itself, however, necessarily contains the data listed above in readable form.',
    ],
  },
  {
    id: 'verschluesselung',
    title: 'End-to-end encryption and its limits',
    blocks: [
      'Letters between people, including cover letters for gold, owls and chicks, are encrypted and signed on your device. Neither the operator nor anyone with a copy of the database can read them.',
      'Limits: the server sees the metadata – who writes to whom and when, contact relations, parchment size, delivery and read status, fictional homes and game states. And anyone holding your unlocked device can read your letters.',
      'Decrypted letters are only kept in your device’s memory, never permanently. To keep you signed in, the browser additionally stores your keys encrypted in its database (IndexedDB), together with an encrypted copy of your contacts’ keys that lets it notice tampering on the server; both are deleted when you sign out.',
    ],
  },
  {
    id: 'bots',
    title: 'Bots and AI providers',
    blocks: [
      en.bots.notice,
      'To reply, the server sends the bot’s role text, a short summary of your letters, the last 6 letters (for bots from the control centre the last 15) and your new letter to the AI provider the operator chose: OpenAI (OpenAI, L.L.C., USA or OpenAI Ireland Ltd.) or OpenRouter (OpenRouter, Inc., USA), which passes the request on to the chosen language model of a further provider. If the chosen provider fails, the operator can allow the same request to go once to the other one. Names, user IDs or other identifiers are not transmitted. At OpenAI, storage is switched off as far as the interface allows (store: false); OpenAI may still keep requests for a limited time to detect abuse. Through OpenRouter, requests by default only go to providers that keep neither prompts nor answers (“Zero Data Retention”); if the operator turns that off, the providers behind it may keep requests under their own rules. By its own account, OpenRouter itself does not store the texts, only details of the request such as time and size. So do not write anything personal to bots.',
      'Before every reply, each of your letters to a bot first goes to the AI provider on its own, with the request to remove only the sentences and paragraphs about drugs, sexuality and violence. The server stores this cleaned version with the letter (in plain text, like the letter itself) and sends only that to the AI provider for replies and summaries; it is deleted with the letter.',
      'The summary is stored in plain text with the bot chat. It is deleted when you delete the chat, remove the bot or your account is deleted.',
      'Besides the Explainer Bear there are bots that the operator creates in the bots control centre. Their planned letters go to all accounts that have not removed bots; if you have written to such a bot, the AI adapts its next letter to you. In the control centre the operator only sees totals (letters sent, delivered, read, replies) and, on a map, where bot owls are flying or resting right now – without names, but a resting owl sits at your fictional home. The daily backup of the bots only contains their settings, planned letters and pictures, no letters of players. Sent events of a bot are deleted for good 36 months after sending, together with their deliveries to players.',
      'If you do not want this, simply do not write to the bots or remove them in their chat – or all of them, future ones included, in the settings.',
    ],
  },
  {
    id: 'fehlerbericht',
    title: 'Voluntary error reports',
    blocks: [
      'If your device cannot show a letter, you can voluntarily send the administrator of this instance an error report – only after you have seen every value in the window before it and agreed. Your consent covers only this one report and is not stored.',
      'The report contains only fixed technical details from a closed list: the PostEulen version of the app, the server and the cache, browser and system family with main version, kind of device (phone, tablet, computer), whether PostEulen runs as an app or in the browser and is online, error code, step and cause, times rounded to the minute, whether the letter was read, whether keys and the contact vault are there and synced, and which storage and crypto features the browser has. Never included: letter contents or parts of them, attachments, lengths, keys, fingerprints, signatures, passwords, names, account, letter or contact identifiers, IP addresses, location or your browser’s full identification string. Even with it the administrator cannot read your letters; the encryption stays unchanged.',
      'The report is stored with a case number that is the same for both sides of the same letter but allows no conclusions about other letters. On the letter only the fact that your side already reported is noted (one report per letter). Only the administrator sees the report; tower guards only learn that there is one. It is deleted automatically 30 days after it arrived, earlier if the administrator deletes the entry. The other person learns nothing about it.',
    ],
  },
  {
    id: 'push',
    title: 'Notifications',
    blocks: [
      'Notifications run via the push service of your browser or system: Apple, Google, Mozilla or a UnifiedPush server (for example ntfy or the server of your distributor app). The content is encrypted and never contains names or letter texts. The push service does see, however, when your device receives a notification.',
      'The push subscription is removed when you sign out, when you sign in on another device and when the account is deleted.',
    ],
  },
  {
    id: 'liveansicht',
    title: 'Live view: satellite pictures from the BKG and height data from AWS',
    blocks: [
      'The live view shows one of your own owls or loan owls in flight over satellite pictures. It is voluntary and the only place where PostEulen loads content from another server. Before your browser requests anything there, PostEulen asks for your permission; if you decline, nothing is loaded.',
      [
        'Provider: Federal Agency for Cartography and Geodesy (Bundesamt für Kartographie und Geodäsie, BKG), Frankfurt am Main, Germany – the map service “Sentinel-2 Europamosaik” at sgx.geodatenzentrum.de. The pictures contain modified Copernicus Sentinel data of the European Union.',
        'Your browser requests the pictures directly from the BKG; the PostEulen server is not involved and does not see the pictures.',
        'For technical reasons the BKG receives your IP address, the time, information about your browser (for example the user agent), the origin of the request (the address of this PostEulen instance, without any page) and the parts of the map requested. As these parts follow your owl’s flight, they may reveal parts of its route and fictional homes.',
        'No letter contents, user names, account or game data are transmitted. Your browser sends no cookies and discards cookies the service wants to set.',
        `Only your browser stores your consent, in its local storage, for this account and for ${LIVE.CONSENT_DAYS} days; after that PostEulen asks again. It also remembers there how long you have used the live view today (only the day and the time). The server learns nothing about either. You can withdraw your consent at any time in the settings under “Live view”; when you delete your account, consent and time are removed as well.`,
        'There is no live view through the Tor network.',
      ],
      '3D view (voluntary, with a consent of its own): height data is added for mountains and valleys. Without this consent the live view is only flat from above, and your browser only asks the BKG.',
      [
        'Provider: Amazon Web Services (AWS) – the freely available “Terrain Tiles” from the open data offering of AWS (Registry of Open Data), stored at elevation-tiles-prod.s3.amazonaws.com in the USA (Amazon Web Services, Inc., Seattle, USA).',
        'Your browser requests the height data directly there; the PostEulen server is not involved. For technical reasons Amazon receives your IP address, the time, information about your browser (for example the user agent) and the map tiles requested – so it, too, learns roughly where your owl is flying. Your browser sends neither the address of the page (referrer) nor cookies. Data is transferred to the USA in the process.',
        `Only your browser stores the consent to the height data and which view (2D or 3D) you chose last, for this account and for ${LIVE.CONSENT_DAYS} days. You can withdraw it on its own in the settings under “Live view”; withdrawing the live view takes it back as well.`,
      ],
      'The legal basis is your consent (Art. 6(1)(a) GDPR). How the BKG processes the data is described in its privacy policy (www.bkg.bund.de), for AWS in the privacy notice of Amazon Web Services (aws.amazon.com/privacy).',
      'The height data comes from many sources that ask to be named (in their own words):',
      [...TERRAIN_SOURCES],
    ],
  },
  {
    id: 'cookie',
    title: 'One single cookie',
    blocks: [
      'PostEulen sets exactly one cookie: the session cookie, without which signing in does not work. It is technically necessary, readable only by PostEulen and contains a random string; the server only stores a check value of it. There are no tracking cookies, no adverts, no analytics tools and no content from other servers – with the one, voluntary exception of the live view (see above).',
      'The language you choose before signing in, whether you have hidden the note about notifications, which notices of the operator (banners) you have closed, until when you have allowed the live view and how long you have used it today are remembered only in your browser’s local storage, not on the server.',
    ],
  },
  {
    id: 'ip',
    title: 'No IP addresses, no logs',
    blocks: [
      'Your IP address is not stored. It is only kept briefly in memory to slow down attacks such as mass password guessing, and disappears by itself. The web server keeps no access log; error logs contain no IP addresses, names or content either. Browser identifiers (user agent) and fingerprints are not collected.',
      'Access through the Tor network: PostEulen can also be reached as an onion service. The server then does not see your IP address at all; to it, all visitors over Tor look the same. For this access the server keeps connections to the Tor network; no data about you is passed on to third parties.',
    ],
  },
  {
    id: 'backups',
    title: 'Backups',
    blocks: [
      `The server backs up the database every day, encrypted. Backups are deleted after ${OPERATIONS.BACKUP_RETENTION_DAYS} days, including the copy outside the server. Deleted data therefore also disappears from the backups after ${OPERATIONS.BACKUP_RETENTION_DAYS} days at the latest.`,
    ],
  },
  {
    id: 'loeschung',
    title: 'Deletion',
    blocks: [
      `You can delete your account at any time in the settings. After ${ACCOUNT.SELF_DELETE_GRACE_HOURS} hours (if you do not sign in again) and after your last owls have delivered, all data of your account is deleted: profile, sign-in data, keys, vault, sessions, push subscription, notifications, your copies of letters, bots with their chats, owls, bookings and contacts. Whatever others have received from you stays with them.`,
      `Automatic deletion: accounts without activity are deleted after a period set by the operator (at least ${ACCOUNT.AUTO_DELETE_MIN_DAYS}, usually ${ACCOUNT.AUTO_DELETE_DEFAULT_DAYS} days). You get a warning ${ACCOUNT.AUTO_DELETE_WARNING_DAYS} days before.`,
      `Letters and system messages are deleted automatically and for good ${LETTER.RETENTION_MAX_DAYS} days after delivery, for everyone involved. In the settings you can have your own copies deleted after 30, 90 or 180 days. Deletion runs once a week (Mondays, 04:00 UTC); a letter may therefore stay stored up to seven days longer than its period, after a missed run until the next Monday. Letters you burn yourself are deleted at once.`,
      'You delete chats yourself; a letter disappears from the database as soon as neither sender nor recipient has it any more.',
    ],
  },
];

export const IMPRINT_INTRO_EN =
  'PostEulen is a technical experiment for personal use – put together out of curiosity, parchment and a healthy dose of love for owls. It is not a product, not a service with any promise of availability and certainly not a company.';

export const IMPRINT_SECTIONS_EN: readonly HelpSection[] = [
  {
    id: 'kontakt',
    title: 'Contact',
    blocks: [
      'The quickest way to reach the developer is Mastodon: @iak@23.social (https://23.social/@iak). Owls are sadly not accepted there.',
    ],
  },
  {
    id: 'haftung',
    title: 'Liability',
    blocks: [
      'Use is at your own risk. We accept no liability whatsoever – neither for owls arriving on time, complete or at all, nor for lost letters, lost gold, lost passwords, mislaid owls or data that disappears in an outage. There is no right to availability; the service may be discontinued at any time without notice.',
      'Users alone are responsible for the content they write to each other – we cannot read it anyway. The bots’ replies are generated by AI; they may be wrong and are not advice.',
      'The operators of linked external sites are solely responsible for their content.',
      'This English version is a translation for convenience; the German version applies.',
    ],
  },
];
