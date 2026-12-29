/**
 * The help in English (v0.4): the same sections (and section ids, so links keep working) as
 * help.ts, for the English view and as the knowledge base of the Explainer Bear for accounts
 * in English. All numbers come from the constants.
 */
import {
  ACCOUNT,
  CHAT,
  BOTS,
  LIVE,
  DONATION,
  FLIGHT,
  GOLD,
  LETTER,
  MAP,
  MENAGERIE,
  OWL,
  FEEDBACK,
  SECURITY,
  BOREDOM,
  BAZAAR,
  VACATION,
  VOUCHER,
} from '../constants.ts';
import { formatGold } from '../game/gold.ts';
import { TERRAIN_SOURCES, TERRAIN_SOURCES_URL } from '../live/terrain-credits.ts';
import { CHEAPEST_SPECIES as CHEAPEST, SPECIES } from '../species.ts';
import { en } from './en.ts';
import type { Help, HelpQuestion, HelpSection } from './help.ts';
import { teamList } from './help-team.ts';

const gold = (tenths: number): string => `${formatGold(tenths, '.')} gold`;
const percent = (share: number): string => `${Math.round(share * 100)}%`;
/** The rare species of bots and vouchers (SPEC 9.2.2), e.g. "Cinnamon-cheeked Owl and Moss-eared Owl". */
const RARE_EN = SPECIES.filter((species) => species.notForSale)
  .map((species) => species.nameEn)
  .join(' and ');
/** One decimal, rounded half up (v0.5). */
const decimalEn = (value: number): string => (Math.round(value * 10 + 1e-9) / 10).toFixed(1);
const hh = (hour: number): string => String(hour).padStart(2, '0');
const dailyGoldTime = `${hh(GOLD.DAILY_HOUR_UTC)}:00 UTC (${hh(GOLD.DAILY_HOUR_UTC)}:00 in the UK in winter, ${hh(GOLD.DAILY_HOUR_UTC + 1)}:00 in summer)`;

const INTRO =
  'Here you can find out at leisure how PostEulen works – no prior knowledge needed. Right at the top you can read how PostEulen gets onto your phone; after that every part of the app has its own section, and at the end there are frequently asked questions. Anything still unclear? Write a letter to the Explainer Bear – he knows this help by heart.';

const SECTIONS: readonly HelpSection[] = [
  {
    id: 'idee',
    title: 'What is PostEulen?',
    blocks: [
      'PostEulen is a letterbox with owls. You write letters to friends, and an owl carries them there – not in seconds like a text message, but as long as an owl takes to fly. The further away the other person lives, the longer it takes. Looking forward to it is part of the fun.',
      'On the side, you look after your owls: you buy or borrow them, feed and pet them, earn a little gold every day and can send friends gold or even an owl.',
      'Your letters to other people are encrypted: only you and the other person can read them – not even the people running PostEulen can.',
      'PostEulen is a website that behaves like an app. You can put it on your home screen without any app store – the next section explains how.',
      'The name PostEulen is German for “post owls”. You can use the whole app in English: tap the little British flag in the top right corner.',
    ],
  },
  {
    id: 'installieren',
    title: 'Getting PostEulen onto your phone – without an app store',
    blocks: [
      'You get apps from the app store, right? Usually, yes. But there is a second way that many people do not know: some websites can turn into an app. Experts call this a “web app” – but you do not need to remember the word. You simply put PostEulen on your home screen, and from then on it has its own owl icon there, opens without an address bar and looks like any other app.',
      'Do not worry: this is no witchcraft and not dangerous. Nothing is installed secretly, PostEulen does not want your photos or your contacts, and you can delete the icon at any time. New versions arrive by themselves.',
      `This is how it works on an ${en.welcome.android}:`,
      en.welcome.androidSteps,
      `This is how it works on an ${en.welcome.ios}:`,
      en.welcome.iosSteps,
      `${en.welcome.other}: ${en.welcome.otherSteps}`,
      'On a computer you can also set up PostEulen as an app in Chrome or Edge with the small install icon in the address bar, and in Safari on the Mac with File → “Add to Dock”. But you do not have to.',
      `${en.welcome.push1} ${en.welcome.push2}`,
    ],
  },
  {
    id: 'sicher',
    title: 'Game and secure letterbox at the same time',
    blocks: [
      'PostEulen sits on the border between game and messenger. The owls, the gold and the flight times are the game – the encryption is not. Beneath the parchment surface, hard, serious, up-to-date cryptography is at work. That is why PostEulen is quite suitable as a secure way of communicating when minutes do not matter.',
      [
        'Letters between people are encrypted on your device with XChaCha20-Poly1305 and signed with Ed25519. Only sender and recipient get the key for each letter, wrapped according to the HPKE standard (RFC 9180).',
        'Your password never leaves your device. Signing in uses OPAQUE (RFC 9807): the server can neither see your password nor guess it from its database.',
        'With the safety number you check that really nobody is sitting in between.',
        'If you like, switch on two-factor sign-in: then even a guessed or overheard password is not enough to get into your account.',
        'Only proven, openly reviewed libraries are used (libsodium, hpke-js, OPAQUE by Serenity) – no home-made cryptography. The source code is open.',
        'A look ahead: new letters get two locks at once, a proven one and one that is meant to withstand future quantum computers, too. This works as soon as you and your contact have opened PostEulen once since that change; until then a note appears while you write, and the address book tells you under “Show safety number”. Older letters only have the proven lock, and so do the signature under your letters and signing in.',
      ],
      'What PostEulen cannot hide: who writes to whom and when (metadata). And anyone holding your unlocked device can read your letters. Letters to and from bots and system messages are not encrypted: the server stores them readably, and so that bots can reply, your letters to them go to an AI provider, including the check beforehand (see “Bots”). If you do not want that, remove the bots in the settings. Your device also keeps its own copy of your contacts’ keys: if someone on the server swapped them, deleted them or brought back an old state, it warns you and blocks sending – and it accepts unencrypted letters only from bots, never from your contacts.',
      'Sparing with data: you need neither your real name nor an email address or phone number. You can play under a pseudonym and choose a made-up home. You can also use PostEulen through a VPN or the Tor network – in the Tor network even through an onion address of its own (see “PostEulen in the Tor network”).',
      'The admin does not look inside either: the admin panel used to run the game server has no views of player names, contacts or letter contents. The only thing it shows in plain text is the messages you choose to send via “Message to the admin” in the settings – and names only where the admin types them in themselves (special status, admin info). The admin can make up to three trusted players tower wardens: they get news from the admin panel, including these messages (still without sender), as system messages. Once a day the server also asks the public database osv.dev whether its building blocks have known security holes; osv.dev only learns which program versions run, nothing about you. A few figures of its statistics are shown to everyone at the very bottom of the start page under “About this instance”: accounts created and existing, accounts active in the last 30 days, letters between people and the number of owls owned by players – only counts, no names.',
    ],
  },
  {
    id: 'tor',
    title: 'PostEulen in the Tor network',
    blocks: [
      'PostEulen can be reached not only at its normal address but also as an onion service in the Tor network. You will find the link “Tor network” on the start page in the bar of links below the sign-in box; it opens in the Tor Browser. If you open the normal address in the Tor Browser, it shows “.onion available” in the address bar by itself.',
      [
        'Over Tor the server does not learn where you come from – not even your IP address. The Tor network itself encrypts the connection from your device to the server; that is why the onion address starts with “http://” and not “https://”. For onion services this is just right.',
        'It is the same app: the same account, the same letters, owls and the same gold. You can switch between the normal address and the Tor network as you like.',
        'But you are only ever signed in in one place at a time. Signing in over Tor ends the session at the normal address – and the other way round. Each address remembers your sign-in on its own.',
        'Use the Tor Browser at the security level “Standard”: the stricter levels switch off a technique the login needs. There are no notifications in the Tor Browser.',
        'Over Tor the server cannot tell visitors apart. To protect it against overload, your device therefore works out a small sum every time you sign in over Tor (all by itself), and when new accounts are created all Tor users together count as one single visitor. If you are told that the owls cannot keep up, wait a moment and try again.',
        'The operator can switch off access through the Tor network for a while. The link on the start page then disappears, and you simply use the normal address.',
        'The guide “How does PostEulen get onto your phone?” on the start page names the normal address even through the Tor network – that is the best place to add PostEulen to your phone from.',
        'The live view with satellite pictures is not available through the Tor network, as it brings another server into play. You can use it at the normal address.',
      ],
    ],
  },
  {
    id: 'konto',
    title: 'Account, password and signing in',
    blocks: [
      `Your user name has ${ACCOUNT.USER_NAME_MIN_CHARS} to ${ACCOUNT.USER_NAME_MAX_CHARS} characters: Latin letters, umlauts, ß, common accented letters, digits and single spaces. Upper and lower case and easily confused characters (0 and O, 1, l and I) count as the same – so nobody can pretend to be somebody else.`,
      `Your password has at least ${ACCOUNT.PASSWORD_MIN_CHARS} characters. A sentence you can remember easily is ideal. It must not contain your user name or be a well-known everyday password – nothing that is on public lists of frequently used passwords, and no simple runs like “123456789012345”, “qwertyuiopasdfg” or repetitions like “hello123hello123”. The app checks this when you create the account and when you change the password; an older password stays valid. When you create the account and whenever you choose a new password (in the settings under “Change password”), PostEulen suggests a password made of four random words below the password field, such as “Attic-Cloud-Harvest-Pebble” – rolled only on your device and anew every time the page loads. You can take it or think of your own; either way, write it down somewhere safe. The password never leaves your device and is not stored anywhere on the server. So remember: if you forget it, all your data is lost for good. Nobody can reset it, not even the admin.`,
      'When creating your account you set a fictional home on the map with a pin – think carefully about whether you want to choose your real address. That is where your owls live and where they take off from. Instead of searching the map, you can also just type the name of your place into the field “Search for a place” and pick it from the list – the pin then lands in the middle of the place (more under “The map”).',
      'You can only be signed in on one device at a time. If you sign in on another device, the session on the old one ends – this also applies when switching between the normal address and the Tor network. This is also a safeguard: if someone else is using your password, you keep getting signed out and notice at once – then change your password straight away. After several wrong passwords you have to wait a little and let a small sum be solved (your device does that automatically).',
      `Without use, you are signed out after ${ACCOUNT.USER_SESSION_IDLE_DAYS} days. When you sign out, PostEulen deletes all keys from your device and also forgets everything it remembered about your contacts – if someone else then signs in in the same window, they see nothing of it. The next time you sign in, PostEulen fetches your keys back from the server, encrypted.`,
      'Two-factor sign-in: if you like, you switch on a second lock in the settings. Signing in then needs, besides the password, a six-digit code that an app on your phone or computer makes anew every 30 seconds – KeePassXC, Aegis or FreeOTP, for example (the method is called TOTP). When switching it on, you scan a QR code with the app or type in the key, and you get ten backup codes once. Each backup code lets you in exactly once without the app, and with it you can also switch two-factor sign-in off. You also need the code before you change your password, delete your account or switch two-factor sign-in on or off. Important: if you have neither the app nor a backup code, your account stays locked for good – nobody can open it again, not even the admin.',
    ],
  },
  {
    id: 'ueberblick',
    title: 'The app at a glance',
    blocks: [
      'After signing in you see the overview with tiles for all parts: Letters, My owls, Post office, Menagerie, Address book, Map, Settings and Rescue centre. You always see your gold at the top right as a number behind the coin ⛀; bookings and the daily gold are in the settings. On the phone you also reach the most important parts with the bar at the bottom.',
      'When a new letter is there, “New post!” hops up and down in the brown bar at the top – tapping it takes you to your letters. New system messages only show their counter there. On the overview, the version of the app is shown in small print next to the lettering. On large screens all the owls sit on their perches next to it – wide awake in the dark at night, festively decorated at Christmas time. If notifications are not set up, a note below takes you to the settings. If it bothers you, hide it with “Hide until the next sign-in”.',
      'Whatever you have read counts as read straight away – the counters on the overview and in the bar go down without reloading.',
      'Should space ever run short in the owl tower – on the server of your PostEulen instance – a notice appears at the top of the app. Until the administrator has made room again, you cannot write letters or send a message to the admin; letters already on their way still arrive, and everything else works as usual. New accounts then need an invitation code. Afterwards everything is as before by itself.',
      'Under “News” the overview shows everything that did not reach you by notification – for example because your phone was off.',
      'Below, PostEulen greets you by name – to suit the time of day at your fictional home, that is, by the time that applies there right now (with summer time). If you drop by late in the evening or at night, you are greeted as a night owl. All other times in the app – arrivals, homecomings, rests, deadlines – are shown in this local time at your home, too.',
      'In the top right corner of every page sits a little flag. Tapping the German flag switches PostEulen back to German, the British flag switches it to English (see Language). Right next to it, the question mark leads to this help (on the help page itself it is not shown); you also find it at the very bottom of the settings and in your letters with the Explainer Bear, just above the writing field. At the very right, behind the question mark, is the on/off button: it signs you out – PostEulen asks once more first.',
      'Large numbers are always shown with thousands separators, for example 12,345 km.',
      'PostEulen is designed to be fully usable in your device’s greyscale mode too – nothing can only be told apart by colour. If you would like less colourful overload (pleasant for children in particular), simply switch on greyscale in the accessibility settings of your device.',
    ],
  },
  {
    id: 'sprache',
    title: 'Language: German or English',
    blocks: [
      'PostEulen is available in German and in English. German is always the default. With the flag in the top right corner you can switch at any time: the British flag for English, the German flag for German.',
      'When you are not signed in, your device remembers your choice. If you create an account in the English view, English applies to your account too. After every sign-in PostEulen then shows the language of your account, on every device.',
      'When you are signed in, the flag saves the language in your account right away. You can also find it in the settings under “Language”.',
      'The language applies to everything PostEulen writes itself: menus, help, system messages, notifications and the letters of the bots. New names are then rolled in this language: the loan owls of the next day, chicks and wild owls of the rescue centre. Owls that already have a name keep it – also the loan owls already waiting in the post office today, and a loan owl that flies to someone who has chosen another language. Letters from people of course stay as they were written, and so do bot letters that have already arrived.',
    ],
  },
  {
    id: 'adressbuch',
    title: 'Address book and contacts',
    blocks: [
      'You can only write to people you are connected with. To connect, you both enter each other in the address book, each with the exactly spelled name. Talk to each other outside the app first: you do not see other people’s requests, and the answer is always the same – whether the name exists or not. PostEulen removes an accidental space at the start or end of the name by itself.',
      `A request waits ${ACCOUNT.CONTACT_REQUEST_EXPIRY_HOURS} hours for the other side and then expires. You can make at most ${ACCOUNT.CONTACT_REQUESTS_PER_DAY} requests per day. As soon as you have both entered each other, you are connected and both get a system message.`,
      [
        '“unconfirmed”: your request is still waiting (with the time left).',
        `“inactive”: the contact has not been around for more than ${ACCOUNT.INACTIVE_AFTER_DAYS} days. Until they come back, you cannot send them anything.`,
        '“Safety number compared”: you have checked your number (see Encryption).',
        '“Key warning”: something is wrong with the keys – do not send anything any more, see Encryption.',
      ],
      'If you remove a contact, you have to pair again. Owls on their way between you turn back immediately. The chat stays, but shows “unknown” as the name until you connect again.',
      'Only real people are in the address book. You find the Explainer Bear and other bots in your correspondence; that is also where you write to them (see Bots).',
    ],
  },
  {
    id: 'verschluesselung',
    title: 'Encryption and safety number',
    blocks: [
      'Letters between people are encrypted and signed on your device. The server only sees gibberish. But it does see who writes to whom and when, how long the parchment is and whether a letter has been read – PostEulen does not tell the other person.',
      'Each contact shares a safety number of 60 digits with you. Compare it outside the app, for example when you meet or on the phone. If it matches, mark it as compared in the address book. Then you know for sure that nobody is sitting in between.',
      'Your device compares your contacts’ keys before every letter and when you open a conversation. If it notices that a contact’s keys have changed, it warns you clearly and blocks sending to them. That should never happen, because keys never change in PostEulen. Sort it out outside the app; then remove each other and pair again.',
      'If your device cannot decrypt a letter or cannot confirm it as genuine, PostEulen does not show its content. Instead it says: “The letter got so wet on its way that it can no longer be read.” The other person sees: “The owl lost the letter on its way.” Only the admin gets the technical reason in the error log, without names. Below it you find “Send error report”: PostEulen first tries again (syncing the keys, loading the letter anew). If that works, you see the letter again. Otherwise – or if you like, even then – a window shows exactly which technical details would go to the admin: versions, browser and system family, kind of device, error code, whether keys are there. Never the letter, no names, no keys. Only when you agree is this one report sent; one per letter, deleted after 30 days, and the other person learns nothing about it.',
      'Limits: anyone holding your unlocked device can read your letters. Letters to and from bots and system messages are not encrypted: the server stores them readably, and so that bots can reply, your letters to them go to an AI provider, including the check beforehand (see “Bots”). If you do not want that, remove the bots in the settings.',
    ],
  },
  {
    id: 'briefe',
    title: 'Writing and reading letters',
    blocks: [
      'At the top of Letters you see a desk full of letters in front of tall windows. Outside, the seasons change with the calendar at your home: winter until the end of February, spring from March, summer from June, autumn from September, bare trees from November and, from the first Sunday of Advent to Boxing Day, snow and mistletoe – in daylight by day, by candlelight at night. Below it you see a chat for every person, sorted by latest activity and with a counter for unread letters. The system messages are pinned at the top.',
      [
        `Short parchment: up to ${LETTER.SMALL_MAX_CHARS} characters, free.`,
        `Long parchment: up to ${LETTER.LARGE_MAX_CHARS.toLocaleString('en-GB')} characters, free as well – as long as your owl can carry it. You do not have to choose it: once your letter is longer than ${LETTER.SMALL_MAX_CHARS} characters, it goes on long parchment by itself, and the counter below the text tells you so.`,
      ],
      `How it works: write the text, add more recipients if you like (at most ${LETTER.MAX_RECIPIENTS} in total), choose an owl and send. The owl choice is there before you write the first word and stays while you type. With several recipients, PostEulen sorts them so that the owl flies the shortest way – from you to all of them and back home. You can still change the order with the arrows. When you choose an owl, PostEulen shows you for every owl when it arrives at each recipient and when it is back home.`,
      'You can also start with the owl: in the owl overview every ready owl of your own and every loan owl has the button “Write a letter”. You choose up to three contacts – or one bot – and the conversation opens with exactly this owl.',
      `If you have no owl right now that can carry the letter – none of your own, none already borrowed and no visiting owl –, the owl choice offers you the loan owls of the day. None of them is preselected; they are only borrowed and paid for (${gold(GOLD.LOAN_PRICE)}, owls that also carry gold ${gold(GOLD.LOAN_PRICE_GOLD)}) when you really send – your letter stays as it is. Otherwise you borrow at the post office.`,
      'With several recipients, the owl flies from one to the next. Everyone only sees their own letter and can only reply to you. This works with your own owls and with loan owls; a loan owl vanishes after the last recipient. Bots are never among several recipients.',
      `A rest with the recipient: when writing, you choose how long the owl stays with each recipient before flying on – not at all, 1, 2, 6, 12, 24 or ${LETTER.REST_HOURS_CHOICES[LETTER.REST_HOURS_CHOICES.length - 1]} hours (preselected: ${LETTER.REST_HOURS_DEFAULT_OWN} hours with an owl of your own, ${LETTER.REST_HOURS_DEFAULT_LOAN} hours with a loan owl; once you pick a rest yourself, it stays when you switch owls). The arrival times in the owl choice already include this rest. During the rest it recovers as at home, and the recipient sees it under “Owls” with the clear note “Only here for a rest!” and until when. In their conversations a little owl symbol then stands behind your name (one for each of your owls resting there), and if they have set up notifications, they get a single one for the letter and the rest together: “An owl has brought post and is resting with you.” They may look after it and hand it a reply to you – then it takes off at once. If it still has letters for others, it delivers those first and brings you their reply afterwards (they do not learn who the others are). They can also let it fly on earlier without a letter. If the time runs out unused, it flies on by itself. With several recipients, each of them can give it a reply; the owl then comes home with several letters, and the picture of its homecoming tells you how many. A loan owl without a reply vanishes after the last recipient; if it has replies on board, it brings them to you first and only then flies back to the post office.`,
      `Planned delivery: if you switch it on in the settings under letters, writing to people, sending gold and giving away an owl or a chick offer the choice “Arrival”. “As early as possible” is always preselected. With “Let it arrive later” you pick the day and time (in the time of your device) – at most ${FLIGHT.SCHEDULE_MAX_DELAY_HOURS / 24} days later than possible. The owl still sets off at once. ${FLIGHT.SCHEDULE_WAIT_MIN_KM} to ${FLIGHT.SCHEDULE_WAIT_MAX_KM} kilometres before its destination it lies down to sleep on land, recovers and waits until it is time for the last few kilometres. So it arrives at roughly the planned time, for example just in time for a birthday. With several recipients the time is for the first one; after that it flies on as usual. Letters to bots and replies with a visiting owl always go as early as possible. The recipient notices nothing, as they never see other people’s owls on the map. In the owl overview and on the map you see that it is napping shortly before its destination.`,
      'When a contact’s owl is resting with you, a little owl symbol stands behind their name in your conversations – one for each owl resting with you. You write your reply as usual in your chat: in the owl choice the visiting owl is at the top and already selected; there is no rest choice then. The owl choice also tells you which way it will go: if it carries no other letters, it takes yours straight to its holder. If it still has letters for others, it delivers those first and brings your reply afterwards – it does not tell you who the other letters are for.',
      'Letters are plain text. Parchment knows no smileys and emojis – they are removed. Links starting with http:// or https:// can be clicked and open in the browser; check the address shown before you tap. If you would rather not tap anything by accident, turn off the switch “Links in letters clickable” in the settings – links are then shown as text only.',
      `Beware of disguised addresses: some letters from other alphabets look just like ours (a Cyrillic “а” looks like an “a”). If the address of a link contains such characters, or a name with “@” in front of the actual address, PostEulen shows it in its technical form, such as “xn--pypal-4ve.com” instead of “pаypal.com”, and writes next to it: “${en.letters.linkWarning}” That way you see where the link really leads. Genuine addresses with accented letters (such as café.fr) look like that too.`,
      [
        '“Owl on its way – arrives around …”: the letter is on its way.',
        '“delivered”: the owl has arrived. Whether and when the other person read the letter, PostEulen does not tell – just like a real letterbox.',
        '“not delivered – the owl turned back”: for example because the connection was cut.',
        '“The owl lost the letter on its way.”: the other person’s device could not open the letter (see Encryption). Best write it again.',
      ],
      'When an owl lands with post for you, you see it at the next opportunity: at once if PostEulen is open, otherwise when you open the app or sign in – you do not have to open your letters first. The caption tells you who is writing. If several owls have landed, they show themselves one after another. Each picture closes by itself after a few seconds, with a tap or with the Escape key.',
      'Below every letter it says which owl brought it – for your own letters too (“On its way with …” while it is still flying). If it was not your own owl, the brackets say that it was a loan owl or whose owl it was.',
      'If something came with a letter – gold, an owl or a chick as a gift, or from a bot also owl biscuits, treats or mealworms for your pouch – it is shown clearly on a label at the top of the letter (“Comes with: …”). Your own cover letters carry this label too.',
      'Short letters lie slightly askew as on a desk; very long letters stand straight so nothing slides out of view. On large screens with coarser pixels all letters stand straight – that keeps the fine handwriting crisp.',
      `Long correspondences open faster: from ${CHAT.WINDOW_FROM} letters on you first see only the latest ${CHAT.RECENT} (and all you have not read yet). Until they are there, the owls gather your letters and put them in order. At the very top there is then the button “Search the cellar for older letters” – each tap brings up the next ${CHAT.CELLAR_STEP} older letters, until all are there. The same goes for the system messages and the letters of the bots.`,
      'Letters are in the order in which you learned of them: your own where you sent them, received ones where they reached you. So a letter that was on its way for a long time stands down among the new ones.',
      'In the chat, letters appear as sheets of parchment with frayed edges: letters to you on light parchment, in joined-up school handwriting and blue-black ink, your own on darker parchment, in flowing quill handwriting and sepia. The writing field already looks the way your letter will look to you. Letters written from the first Sunday of Advent to the end of Boxing Day (by the time at the sender’s home) lie on Christmas parchment for good – one of four pairs of paper, drawn once for each correspondence and the same for both of you, one for your letters and one for the other person’s. Links and names are always in print so you can read them safely. Below each letter a small sign says when it arrived with you (“Received on 15/11/2026 at 14:03”) or when you sent it off (“Sent on …”), which parchment it is on and which owl brought it; for your own letters also whether it has been delivered. Only the letter itself stands on the parchment. You do not see when the other person wrote a letter. If handwriting is too much effort, switch to print in the settings.',
      'When you open a chat, it starts at the oldest letter you have not read yet. If everything is read, it jumps to the latest letter. Older letters are above it.',
      'Drafts: finishing later? Tap “Save as draft” below the writing field. PostEulen remembers your text, the recipients, the chosen owl, the rest, ASCII mode and the planned arrival – one draft per chat; if you save again, the new one replaces the old. When you open the chat again, also on another device, the draft is back on your desk as long as you have not typed anything new; “Discard draft” throws it away. When you send the letter, the draft disappears by itself. The draft is encrypted before it leaves your device – only you can read it; the server only sees roughly how large it is and when you saved it. The other person learns nothing about it.',
      '“Burn all letters” asks first and then removes your copies of all letters of this chat for good – they go up in flames in the fireplace. The other person keeps theirs. A letter that is still on its way to you is not burnt: it arrives and then shows up in the chat. A draft for this chat is burnt too.',
    ],
  },
  {
    id: 'aufbewahrung',
    title: 'Old letters are deleted',
    blocks: [
      `Important: all letters and system messages are deleted automatically and for good ${LETTER.RETENTION_MAX_DAYS} days – that is, one year – after delivery. This applies to all accounts and to the bots’ letters too. Nobody can restore them.`,
      'Tidying up happens once a week, early on Monday (04:00 UTC). So a letter may stay up to seven days longer than its period; if a tidy-up day is ever missed, it is made up the next Monday.',
      'New accounts delete their own letters after 180 days. In the settings under “Letters” you choose 30, 90, 180 days or one year yourself – for copies written and received; older accounts created before this rule keep their period (mostly one year). If you choose a shorter period, everything older is deleted at the next weekly tidy-up. Letters are only gone at once if you burn them yourself. The other person keeps their copy until their own period runs out.',
      'Letters still on their way are never deleted. If you want to keep something, write it down outside PostEulen.',
      `A letter draft that you have not saved again for ${LETTER.RETENTION_MAX_DAYS} days is deleted at the weekly tidy-up as well.`,
      'If letters were removed because of the deletion period, a system message with a picture of the fire tells you how many there were and from which chats.',
    ],
  },
  {
    id: 'systemnachrichten',
    title: 'System messages',
    blocks: [
      'In the chat “System messages” PostEulen reports everything important right away: new contacts, gold or owls that have arrived, illnesses, eggs, chicks (until a chick has been given away, a reminder every day), bored owls, the start and end of holiday mode, name changes of your contacts, messages from the admin to everyone, anniversaries of your owl post (at 1,000, 5,000, 10,000 … letters between people) and more. That an owl is resting with you is shown by a little owl symbol behind the name in your conversations instead – one for each resting owl. You cannot reply there.',
      'Now and then the admin pins a short notice for everyone at the top of the app, for example about maintenance. It disappears by itself when its time is up; with ✕ you can hide it on this device earlier. If the admin announces real maintenance, however, a large notice stays at the top until it begins. During the maintenance the owl post office is closed and you only see a notice page (help, privacy policy and legal notice stay readable). The owl world rests meanwhile: no owl sets off or lands, nothing gets lost, afterwards everything continues right where it stopped, and the days count as active days for you.',
      'If the admin has made you a tower warden (admin info), the system chat also brings you “Post from the owl tower”: every new entry in the error log of the instance, every message from players to the admin, an hour before each letter, gift or move of a bot what it is up to, and every Monday a weekly report with the most important figures. These messages arrive quietly, are confidential and disappear after 90 days – and at once when your watch ends; a last message tells you so.',
      'When one of your owls comes home from a flight, there is no message here for it. Instead PostEulen shows you a picture: the owl sits on the window sill – in daylight or by candlelight, depending on whether it is light or dark at your home at that moment. If it has replies on board, the caption says how many. The picture appears at once if the app is open when the owl lands, otherwise the next time you open the app or sign in. If several owls have come home – say all together at the end of holiday mode –, you see the pictures one after another. If a bored owl has flown off, you likewise see once how it flies into freedom without a letter. If you have set up notifications, you get one of those too.',
      'After every update a message tells you what has changed. And every five weeks a small request for a voluntary donation arrives (see Frequently asked questions).',
    ],
  },
  {
    id: 'eulen',
    title: 'Your owls',
    blocks: [
      'Under “My owls” (in the bottom bar simply “Owls”) you see all your owls, chicks and loan owls with picture, name, species, sex, energy, motivation and state; a loan owl has “(loan owl)” after its name. At the very top, under “Ready for post”, are all owls that can set off right now – your own and loan owls together, the one you have had longest first. Below them come the owls visiting you right now (see below), and after that, under “Out and about”, all the others: owls travelling or resting, ill owls in the rescue centre, owls brooding or helping out at the owl post office, owls on holiday and chicks – the one that has been away or busy longest first. If an owl is not there, it says why and until when, for example “Is flying a letter to Peter. Expected back in 5 hours.”, “Is asleep on the way home”, “Resting with Peter until 20:00” or “Helping out at the owl post office until Fri, 14:00”. If it takes less than an hour, the time is given in minutes, for example “back in 40 minutes”. Your own owls also show after species and sex how many kilometres they have flown so far, for example “Northern Hawk Owl · female · 1,234 km” – the counter goes up at every landing, already at the recipient, with all stops and detours; the flights from before count too. Once an owl has flown further than once around the Earth (more than 40,030 km), it wears a little globe after its name everywhere. From 384,400 km – the distance from the Earth to the Moon – it wears a crescent moon instead, from 1,000,000 km a crown. Every new badge is celebrated with a system message. Every owl that is at home right now also says what it can carry (see “What an owl can carry”). If it can carry gold and you have enough gold, it has the button “Send gold”. The explanation of motivation, care and illness is at the very bottom of the page.',
      'The picture shows what the owl is doing right now: if it is on its way, you see it flying – in sunshine or under the stars, depending on whether it is light or dark where it is right now. If it is taking a rest on the way, you see it asleep, by day or at night. If it is brooding, it sits on its eggs in the nest – when it is dark where you live, it keeps watch in the nest at night. If its motivation is at rock bottom (80%), it looks grumpy at home – when it is dark where you live, it grumbles in the dark. If it is helping out at the owl post office, being nursed in the rescue centre, resting with a recipient or relaxing on holiday on the island of Inchlonaig right now, you see its empty perch; on the way there and back you see it flying. If an owl is bored, it sits bored at the window at home (see “Bored owls”) – this picture stays until it is off with a letter again; if it is not at home just then, you see where it is instead. At home you see it in daylight by day and, when it is dark where you live, wide awake at night – owls do not sleep at night, after all; chicks then sit in the night-time nest too. From Advent to Boxing Day they wear Christmas decorations. While it is on its way, the card says where it is flying, its next stop with the time and roughly when it will be back. If the overview stays open while owls are on their way, PostEulen checks every five minutes whether one has fallen asleep or is flying again.',
      'You decide the order yourself: in the settings under “Order of your owls” you choose between “By seniority (standard)” (as described above), “Owl lore: tawny owl to phoenix” (by species, the cheapest first, within a species the females before the males, then by name), “Ladies first: tawny owl to phoenix” (first all females, then all males, each by species and name), the two reversals “Owl lore: phoenix to tawny owl” and “Gentlemen first: phoenix to tawny owl” (everything exactly the other way round) and “Swiftest wings first” (whoever flies fastest with today’s motivation stands at the front; chicks right at the back). The choice applies at once and on every device – wherever your owls stand side by side: here under “My owls” (the groups stay), in the owl choice when writing (your own before the loan owls), for gold and chicks, for your borrowed owls at the post office and in the owl bazaar.',
      'Every ready owl of your own and every loan owl has the button “Write a letter”: choose contacts, and the owl is already waiting in the conversation for your letter.',
      'Under each owl there are only the buttons that work right now – so the cards stay small and tidy. If it has had a drink today, “Give water” is missing; if it is full, the owl biscuit and the favourite snack are missing; a chick only has “Pet”, as long as it has not had one today “Mealworm” and, if it hatched with you, “Give away”; renaming, giving away, sending gold, lending to the post office and setting free appear only while they are allowed. If you have switched on “Hide paid feeding” in the settings, the owl biscuit, the favourite snack and the mealworm are also missing while they would cost you gold – with a supply in your pouch they are there. If you cannot give anything away right now, a note above the owls says why, once.',
      'If a contact’s owl is resting with you, it is under “Visiting you”, right below the owls that are ready for post – with the note that it is only here for a rest and until when. You can give it water, pet it and feed it (you pay for the biscuit and the snack; as with your own owls, more than once while it is not full) – that raises its motivation, and it flies on refreshed. “Give it a reply …” takes you straight to your chat; if it still has letters for others, it says there that it delivers those first. When it arrives, you get a notification (if set up), and a little owl symbol stands behind its holder’s name in your conversations for as long as it stays. If you would like it to leave sooner, tap “Send on its way” – after a question it flies off without a letter, and you see it set off free.',
      'Owls are night birds: when it is light at your home, a healthy owl sometimes dozes – whether it is asleep is decided anew each time you open the owl overview, about every other time. At night and for ten minutes after you last looked after it, it is always awake. You can still care for it and send it off at any time.',
      'If you have several owls of the same species, every second one of them looks a little different: it has a picture of its own by day and by night and, at Christmas time, decorated pictures of its own – napping too. So you can tell your owls apart by their feathers. An owl gets its look when it comes to you – it takes the one that is rarer among your owls of that species right now – and keeps it for as long as it stays with you.',
      'Each species has a price, a maximum energy, a speed factor and a recovery factor. Owls do not grow old and do not die.',
      [
        `Renaming: once per calendar year per owl (${OWL.NAME_MIN_CHARS}–${OWL.NAME_MAX_CHARS} characters). The first name after buying or hatching does not count.`,
        'Giving away: a ready adult owl flies to a contact and belongs to them from its arrival. You can add a short cover letter. If it turns back, it belongs to you again. Only active players can give away gold or an owl or swap in the owl bazaar, once every two weeks. If you have already given something away or swapped in the last two weeks, the owl overview tells you from when you can again. At Christmas (21 to 24 December) and at Easter (Good Friday to Easter Sunday) the two-week pause does not apply: then you may give away gold and owls and swap as often as you like; afterwards your last gift counts for two weeks again. The owls write to you when it begins, and the owl overview says until when it lasts. As soon as you have chosen the contact, the window shows roughly when the owl will reach them; after sending, it says so once more at the top of the page, and until it arrives you see it on your map. Chicks that hatched with you can be given away at any time and without this rule (see “Eggs and chicks”).',
        `Setting free: the owl is gone for good. This is only possible while you have more than ${OWL.RELEASE_ABOVE_OWN_OWLS} owls of your own (chicks count, loan owls do not) – so with ${OWL.RELEASE_ABOVE_OWN_OWLS + 1} you can set one free. So that this never happens by accident, you type its name exactly and then confirm a second time.`,
        `At most as many owls of your own as there are species – currently ${SPECIES.length} (chicks count, loan owls do not). How many you have right now is shown at the very bottom of “My owls”. Once you have that many, you cannot buy an owl, be given one by other players or redeem a voucher for one (owls from events of the bots still move in), healed wild owls of the rescue centre fly off into freedom, and if chicks hatch, you must give all of them away. As long as that remains so, a system message reminds you once a week. Anyone who had more owls before keeps them.`,
      ],
      'An owl can only take off if it is at home, healthy and grown up, and neither brooding, nor helping out at the owl post office, nor on holiday.',
    ],
  },
  {
    id: 'langeweile',
    title: 'Bored owls',
    blocks: [
      `Owls want to carry letters. If one of your grown-up owls has not come home from a flight to a person for ${BOREDOM.BORED_AFTER_DAYS} days, it grows bored: a system message tells you it seems unhappy and bored, and under “My owls” it sits bored at the window – by day or at night.`,
      `Send it to one of your contacts with a letter or with gold within the next ${BOREDOM.ESCAPE_AFTER_DAYS} days, and all is well again. Flights to bots do not count for this. If you do not, it flies off and never comes back; the next time you open the app you see it one last time flying into freedom, and a system message tells you about it. Your last grown-up owl never runs off – it is only bored.`,
      'The time runs from the day the owl came to you (or grew up) and starts afresh with every return from a person. Days on which it is ill in the rescue centre, brooding or helping out at the owl post office, or on which you are in holiday mode, do not count.',
      'As long as you have never been connected with another person in your address book, your owls do not get bored at all – if you have only just arrived and do not know anyone yet, there is nothing to worry about. The time only starts with your first confirmed contact, and it starts at zero.',
    ],
  },
  {
    id: 'basar',
    title: 'The owl bazaar',
    blocks: [
      'At the very bottom of “My owls” the button “Enter the owl bazaar” leads into the bazaar. There owl keepers swap their owls – one for one, without any gold. The bazaar is anonymous: nobody learns who made an offer or with whom you swap, and nothing gives away where the other owl lives. An offer shows only the picture of the species, the species, the sex, whether it is a chick, and what is wanted for it. At the top of the bazaar a picture shows the market – matching the season and whether it is day or night where you live.',
      'Whoever may give something away right now may also swap: only active players can give away gold or an owl or swap in the owl bazaar, once every two weeks. A swap counts as a gift for both sides. If you may not swap right now, the bazaar only tells you why – and from when you can again.',
      `At every visit up to ${BAZAAR.SHOWN} offers of other players are laid out, shuffled anew each time; those you have a fitting owl for come first. With “Swap” you pick one of your fitting owls and confirm.`,
      `You can make up to ${BAZAAR.MAX_OFFERS} offers yourself: one of your owls for a wanted species, a sex or both – at least one of them. You also choose whether you want a grown-up owl or a chick, or do not mind. If any chick will do, choose only “chick” and leave species and sex open. You can offer grown-up owls with a name that are at home or back in less than ${BAZAAR.AWAY_MAX_HOURS} hours; the phoenix can be neither offered nor wanted. Chicks may come along too, once they have a name, are at home and no chick of their clutch still has to be given away. An offer is valid for ${BAZAAR.OFFER_DAYS} days, and a bar shows how long it has left. You can change it (the time stays) or withdraw it. If the owl can no longer be swapped – say because it falls ill, is away too long or helps out at the post office –, the offer goes, and a system message tells you.`,
      'After the swap the new owl is yours at once, and you give it a name. If it is still on its way for its former keeper, it first finishes that job; then it flies to you, keeps its kilometres and badges and lands with a welcome picture. When it sets off and lands is shown under it to the hour; on the map it only appears once it has flown a little way. A chick does not fly itself: an owl of the post office brings it to you free of charge, and seven days after arriving it is grown up. The keeper whose offer was taken gets a notification, and you get one when your new owl lands.',
    ],
  },
  {
    id: 'energie',
    title: 'Energy and care: water, petting, owl biscuit, favourite snack',
    blocks: [
      `At home an owl recovers: per hour ${percent(OWL.REGEN_SHARE_PER_HOUR)} of its maximum energy times its recovery factor. With factor 2 it is full again in 5 hours. On the way it recovers in the same way while it sleeps (see How an owl flies).`,
      'There are four ways to look after your owl – as long as it is at home, also while it is ill or brooding:',
      [
        'Give water: free, once a day.',
        'Petting: free and as often as you like.',
        `Owl biscuit: ${gold(GOLD.FEED_PRICE)}, gives ${percent(OWL.FEED_SHARE)} energy times the recovery factor at once. Once a day always works, even with full energy; after that as often as you like while the energy is not full right now – every biscuit costs. Once the energy is full, the owl is full.`,
        `Favourite snack: ${gold(GOLD.SNACK_PRICE)}, gives ${percent(OWL.SNACK_SHARE)} energy times the recovery factor at once – just the same: once a day always, after that while the energy is not full. Every species has its own – the Tawny Owl loves hazelnuts, Blakiston’s Fish Owl smoked fish; the Menagerie description tells you which.`,
      ],
      `Chicks get care of their own: petting (free, as often as you like) and a mealworm once a day (${gold(GOLD.MEALWORM_PRICE)} – or free while there are mealworms in your pouch). Water, owl biscuits and treats are for grown-up owls; chicks do not need energy yet, they grow up with full energy.`,
      'Your pouch: sometimes a bot puts owl biscuits, treats or mealworms into a letter for you, or you redeem a voucher for them. They go into your pouch. While there are owl biscuits in it, feeding costs nothing; while there are treats in it, the favourite snack costs nothing – every owl likes the treats; while there are mealworms in it, a chick’s mealworm costs nothing. Each time one is taken from the pouch, in the rescue centre and with visiting owls too. The post office, “My owls” and the rescue centre show at the top what is still in your pouch; the buttons then say “from your pouch” instead of the price.',
      'What you have already done today – say, given water or fed a full owl – disappears as a button until it is possible again.',
      `Each of these kinds of care – for chicks petting and the mealworm – raises the motivation once a day (see Motivation). Care bonus against illness: a day counts as cared for if the owl got ${OWL.CARE_DAY_INTERACTIONS} different kinds of care that day – for example water and petting. The last ${OWL.CARE_BONUS_WINDOW_DAYS} days on which it was at home for at least ${OWL.CARE_BONUS_MIN_HOME_HOURS} hour are counted. If it was cared for on at least ${OWL.CARE_BONUS_MIN_DAYS} of them, it falls ill much less often. Whole travel days do not count – a busy letter owl does not lose its bonus just because it was away.`,
    ],
  },
  {
    id: 'motivation',
    title: 'Motivation',
    blocks: [
      'Besides its energy, each of your owls has a second bar: motivation. It is always between 80% and 120%. Owls you buy come to you with 100%, loan owls with 80% to 100%.',
      'Every night at midnight (UTC) it drops by 10 percentage points – even while the owl is on its way or helping out at the owl post office; only in holiday mode does it stay as it is. Water, petting, an owl biscuit and the favourite snack (for chicks petting and the mealworm) each raise it by 10 percentage points once a day – feeding more often does not raise it further. At 80% the owl looks grumpy. So if you care a little every day, you will soon have a highly motivated owl.',
      'The motivation always counts for the next leg: from home to the first recipient when it takes off, and from each recipient to its next destination when it flies on. With 120% the owl has 20% more energy on that leg, is 20% faster and recovers 20% faster while sleeping; with 80% it has 20% less. At home and while resting with a recipient the normal values of the species apply. So whoever looks after a resting owl sends it on more briskly.',
      'In the owl overview, the speed in km/h and the recovery in percent per hour of the species are shown below the bars. If the motivation is not 100%, a green “+10 %” or a red “−20 %” follows – that is how much changes on the next leg.',
    ],
  },
  {
    id: 'flug',
    title: 'How an owl flies',
    blocks: [
      `Base speed ${FLIGHT.BASE_SPEED_KMH} km/h times the speed factor of the species – just as fast by day and by night.`,
      `Energy: at night ${FLIGHT.ENERGY_PER_KM_NIGHT} point per kilometre, by day ${FLIGHT.ENERGY_PER_KM_DAY} points. Twilight counts as day. Owls are night birds, after all.`,
      `When its energy is empty, the owl sleeps on the spot. It recovers just as at home: ${percent(OWL.REGEN_SHARE_PER_HOUR)} of its maximum energy times its recovery factor per hour. But it only sleeps until it has enough energy for the way to its next destination – the next recipient or its home – at most until it is full. Over water it does not sleep: it glides on without energy to the next coast and rests there. You can send off nearly empty owls too; the flight then simply starts with a nap.`,
      'If you chose a rest when writing, the owl stays that long with the recipient after the delivery and recovers there as at home (see Letters). After the last delivery the owl flies home by the same rules. Loan owls do not fly back – unless they have a reply for you on board; owls and chicks given as gifts stay with the recipient.',
      `Every leg – from take-off to a recipient, from recipient to recipient, home – takes at least ${FLIGHT.MIN_LEG_MINUTES} minutes in the air. If it is shorter, the owl flies a natural curve at its normal speed; if you live very close to each other or in the same place, it flies a loop. It never flies slower and never has to wait. Kilometres and energy count along the whole way.`,
      'If a recipient or you yourself move, the owl changes course at once. When you move, your confirmed contacts get a system message saying how far away from them you live now. If the connection is cut or the recipient deletes their account, it turns back; with several recipients it leaves out the one affected.',
      'With a planned arrival (see Letters) the owl takes a long nap shortly before the first recipient: it recovers as in a sleep on the way and then waits until it arrives at the planned time. If the recipient moves meanwhile, it waits near their new home. The waiting does not count as kilometres flown.',
    ],
  },
  {
    id: 'karte',
    title: 'The map',
    blocks: [
      'The map shows the whole world. Western Europe, where everyone lives, is drawn in detail, with cities; outside it you see borders and capitals. Shown are your home, the homes of your contacts and bots, and your owls that are currently on their way for you. You never see other people’s owls – not even when they are flying to you. You find the Explainer Bear on the map as soon as you have written to him for the first time; other bots as soon as their first letter has reached you – they can live anywhere in the world.',
      'The map looks like a page from a hand-drawn old atlas: warm parchment, fine coastlines with ripples, dashed borders, rivers and lakes, hatched mountains, little hills for the uplands, olive groups of trees for forests – trees, mountains and hills always stand on land, never on seas, lakes or reservoirs. The closer you zoom in, the more names appear – far out the oceans, then seas, mountains and large landscapes, finally rivers, lakes, forests and smaller landscapes. Around Western Europe the map is much more detailed than in the rest of the world, right down to the Harz, the Eifel, the Black Forest or the Swabian Jura. A name only appears where it has room; cities, your places and your owls come first.',
      'You see your owls where they are right now. The map does not show the way still ahead – owls do not like people looking at their maps. Below the map, all your owls on their way are listed with their next stop; if one is resting, it says with whom and until when.',
      'When one of your owls is flying over Europe in daylight, the button “Live view” stands below its entry – see “Live view: fly along”.',
      'When you open it, the map zooms in just far enough that your home, your contacts and your owls are visible (the bots do not count for this). For orientation it shows cities: zoomed far out those with more than a million inhabitants, zoomed in closer all with more than 200,000. If there is no room for a city name, or it would cover your places or owls, it stays hidden until you zoom in closer. England, Scotland, Wales and Northern Ireland are drawn as countries of their own.',
      `The dark area is the night. Your device recalculates positions and the night boundary every ${MAP.CLIENT_REFRESH_MINUTES} minutes without asking the server.`,
      'The map is always square and as large as fits into the window. You can zoom with two fingers or the mouse wheel, move it and control it with the keyboard (arrow keys, plus and minus). Zoomed all the way out, the whole world fits into the square; far out, the map draws coasts and rivers a little more coarsely, so that it stays smooth on older phones, too. The button below plus and minus (“Reset view”) goes back to the view the map opened with.',
      'You can only live in Western Europe: when you create your account and when you move, the map therefore shows only the Western Europe section.',
      'Search for a place: above the map there is a search field. Type the name of your town or village – capitals, accents and spellings such as “ae” for an umlaut do not matter – and pick the right result; each one shows its region and country, so you can tell places of the same name apart. The pin lands in the middle of the place, and the map shows it to you. The list knows about 60,000 towns and villages with at least 1,000 inhabitants. It only loads once you type, and the search runs on your device alone – as always, the server only learns the pin you choose. If your place is too small for the list, take the next one or simply tap the map. The list of places comes from GeoNames (geonames.org, licence CC BY 4.0).',
    ],
  },
  {
    id: 'liveansicht',
    title: 'Live view: fly along',
    blocks: [
      'When one of your owls or loan owls is flying – with a letter, with gold, as a gift, on its way home or on holiday to Inchlonaig and back – and it is light where it is right now, the button “Live view” appears below it: in “My owls”, in the post office and in the list below the map. With it you look over your owl’s shoulder from above. It flies upwards in the middle of the screen, and the landscape passes below it – exactly as fast as it really flies, so rather leisurely. It wears roughly the colours of its species – a Snowy Owl is white, a Great Grey Owl grey. A small needle at the top left points north.',
      '3D view: with the round “3D” button below the close button you fly along at an angle over your owl’s shoulder – with mountains, valleys and hills, gentle shading on the slopes and a little haze in the distance. You see six to ten kilometres ahead, and the mountains are drawn a little higher than they are so that you can make them out well. Before a mountain range your owl climbs gently and in good time and glides down again behind it – that is only drawn: its route, its speed and its arrival time stay exactly the same. With “2D” you can go back to the flat view from above at any time; PostEulen remembers what you chose last.',
      'If your device cannot draw the 3D view, if it is too demanding for it right now, if height data is missing for an area or if something goes wrong, the live view switches to the flat view by itself and tells you – your owl simply flies on. On slower devices it first draws a little more coarsely before it gives up. A few pictures per second are enough: your owl flies at a leisurely pace, after all.',
      `One live view lasts at most ${LIVE.SESSION_MS / 60_000} minutes. Then it ends with a note, and you can open it again straight away if you like. Altogether there are ${LIVE.DAY_MS / 60_000} minutes of live view a day (the day changes at midnight UTC). Only the time you really watch counts – not in the background and not while agreeing – and only in this browser; the server learns nothing about it. When you open it, a line at the top says how much time you have left today. Once it is used up, the view ends with a note saying when you can watch again, and the button disappears until the next day.`,
      'The pictures are real satellite images from a mosaic of all of Europe that the German Federal Agency for Cartography and Geodesy (BKG) puts together from images of the Sentinel-2 satellites of the EU programme Copernicus – one pixel is about ten metres. They cover the European mainland, the Baltic Sea and the coasts, but not the open sea. If your owl flies out over the sea, if it gets dark, or if it lands, sleeps or rests, the live view ends with a note. There is no night view – your owl sees perfectly in the dark, you sadly do not.',
      [
        `Privacy: PostEulen otherwise never loads anything from other servers. The live view is the only exception, and only if you allow it. The first time, PostEulen asks you before anything is loaded. If you allow it, your browser fetches the pictures directly from the BKG – the PostEulen server never sees them.`,
        `In doing so, the BKG learns your IP address, that the request comes from PostEulen and which parts of the map you are looking at. As these parts follow your owl’s flight, they may reveal parts of its route and the fictional homes of you and your pen friends. It learns no letter contents, user names or account data, and your browser sends no cookies.`,
        `Only this browser remembers your consent, only for this account and for exactly ${LIVE.CONSENT_DAYS} days – after that PostEulen asks again. It also remembers how long you have already watched today. You can withdraw it at any time in the settings under “Live view”. If you decline, nothing else changes.`,
        'For the 3D view, height data is added – the freely available “Terrain Tiles” from the open data offering of Amazon Web Services (AWS). Your browser fetches them directly from an Amazon server in the USA. In doing so, Amazon learns your IP address and which map tiles are requested, so it, too, learns roughly where your owl is flying; your browser sends neither cookies nor the address of the page. PostEulen asks you separately for this: the first time there are three buttons to choose from – “Allow in 3D”, “Allow 2D only” and “No, thanks”. With “Allow 2D only” your browser only asks the BKG; if you tap “3D” later, PostEulen asks you again first. In the settings you can also withdraw the height data on its own.',
        'There is no live view through the Tor network – no other server should be watching there.',
      ],
      `The live view is sparing with data and battery: it loads a large picture that lasts for a few minutes and fetches the next one in good time before the owl reaches the edge – at the earliest ${LIVE.MIN_FETCH_GAP_MS / 1000} seconds after the last. If that fails once, it tries again with growing pauses, and your owl flies on over the old picture meanwhile. If you close the view or put your phone away, everything stops. In 3D it fetches heights only for the piece it needs right now, at most four tiles at a time, and keeps them only while the view is open; when you close it or it goes into the background, it gives graphics card and memory back.`,
      `The height data of the 3D view comes from many sources; at the bottom of the view there is a short form with a link to all of them (${TERRAIN_SOURCES_URL}). In full, in the words of the sources:`,
      [...TERRAIN_SOURCES],
    ],
  },
  {
    id: 'gold',
    title: 'Gold',
    blocks: [
      `You start with ${gold(GOLD.START)}. Every day at ${dailyGoldTime} every active account gets gold: ${gold(GOLD.DAILY)} a day during the first ${GOLD.DAILY_HIGH_DAYS} days after creating the account, then ${gold(GOLD.DAILY_LATER)}. Sometimes a bot sends you gold or even an owl, too – if a letter comes with it, a label at its top says “Comes with: …” with the amount or the owl.`,
      `Costs: owls depending on the species, loan owl ${gold(GOLD.LOAN_PRICE)} (owls that also carry gold: ${gold(GOLD.LOAN_PRICE_GOLD)}), owl biscuit ${gold(GOLD.FEED_PRICE)}, favourite snack ${gold(GOLD.SNACK_PRICE)}, mealworm for a chick ${gold(GOLD.MEALWORM_PRICE)}. Medicine, water and petting in the rescue centre are free. Owl biscuits and treats from your pouch are free too. Everything must be fully covered; there are no debts.`,
      'Special status: the admin of your PostEulen instance can give single players a special status – for good or until a point in time. The top bar then shows “∞ gold”: everything that costs gold is free, and gold and owls can be given away without the usual limits (an owl still carries at most 20 gold). Your usual balance stays untouched and counts again once the special status ends. A system message tells you when it starts and ends.',
      `You see your gold at the top right. In the settings under “Gold and bookings” you find the daily gold and the last ${GOLD.TRANSACTIONS_KEPT} bookings.`,
      `Sending gold: every ready owl of your own or on loan that can carry gold has the button “Send gold” under “Owls” (loan owls also in the post office) – as soon as you have enough gold. ${gold(GOLD.TRANSFER_MIN)} to ${gold(GOLD.TRANSFER_MAX)} to a contact, with a short cover letter if you like; before sending you see when it arrives. Afterwards you must have more than ${gold(GOLD.TRANSFER_MIN_REMAINING_EXCLUSIVE)} left. The gold is debited when the owl takes off and arrives with the owl. If it turns back, you get it back as soon as it is home again. You cannot send gold to bots. Only active players can give away gold or an owl or swap in the owl bazaar, once every two weeks. If you have already given something away or swapped in the last two weeks, the owl overview tells you from when you can again.`,
    ],
  },
  {
    id: 'menagerie',
    title: 'Menagerie: buying owls',
    blocks: [
      'First you stand in front of the Menagerie in its old stone walls – by day or at night, depending on what it is like at your home right now, and snowy and decorated at Christmas time. The big button “Enter the Menagerie” right below the picture takes you inside: the owls sit in wall niches, on branches and along the spiral staircase while the keeper sweeps next to the counter (inside, too, by day, at night and decorated for Christmas). Below are all owls for sale, sorted by price, the cheapest first. A short description of each tells you where it comes from and what kind of character it is; the values also say what it can carry. Loan owls are at the owl post office.',
      `Buying: in the Menagerie, every species except ${RARE_EN} is always available. After buying, you give your owl a name – its randomly rolled sex is already shown then; its energy starts between ${percent(OWL.START_ENERGY_MIN_SHARE)} and ${percent(OWL.START_ENERGY_MAX_SHARE)}. Once you have as many owls of your own as there are species (${SPECIES.length}), you cannot buy any more.`,
    ],
  },
  {
    id: 'postamt',
    title: 'Owl post office: borrowing owls',
    blocks: [
      'At the owl post office you borrow owls. First you stand outside: at the top you see the post office by day or at night, depending on what it is like at your home right now, and snowy and decorated at Christmas time, below it the big button “Enter the owl post office” and a short introduction. Inside you see the owl team of the day at work – also by day, at night and festively decorated in Advent. If you have already borrowed owls, they come right below, and you can look after them and send them off just as under “Owls”. Below them the counter greets you and tells you which owls are ready to travel right now; then follow the loan owls of the day with their sex, their values, what they can carry, their loan fee and a few words on what they are particularly good at. “Back” puts you outside the door again.',
      `Borrowing: every day one of four teams is on duty at the post office (the day changes at midnight UTC), and you can borrow every owl of that team – for ${gold(GOLD.LOAN_PRICE)} per owl, owls that also carry gold for ${gold(GOLD.LOAN_PRICE_GOLD)}, each with a name of its own that suits it. Which team is on duty for you is drawn for each account on its own, so your friends often see another one. It stays the same until the next change of day, and the next day always brings a different team. Names do not repeat on the two following days – so you never meet the same loan owl two days in a row. The teams: ${teamList('en')}. You can borrow each owl of the team once a day – even if loan owls from yesterday are still waiting with you. While a loan lasts, its offer says “Already borrowed”; once it is over – the loan owl has vanished after its last stop, come back to you with replies or expired unused – its offer disappears until tomorrow and still counts. You can borrow here or right when writing a letter. The phoenix is never offered.`,
      `A loan owl carries a letter to up to ${LETTER.MAX_RECIPIENTS} recipients one after another, or gold to one recipient, and is gone after the last one – it only comes back if someone hands it a reply. If you do not send it off within ${MENAGERIE.LOAN_EXPIRY_HOURS} hours, it vanishes again and the gold is spent. If you chose a rest and a recipient hands it a reply, it brings that to you first. It can be cared for like any owl, but not renamed or given away. Its motivation is between 80% and 100%, its energy at the start between ${percent(MENAGERIE.LOAN_START_ENERGY_MIN_SHARE)} and ${percent(MENAGERIE.LOAN_START_ENERGY_MAX_SHARE)}.`,
      `Tip for the start: with ${gold(GOLD.START)} starting gold you borrow an owl for your first letter. For the cheapest owl of your own (${CHEAPEST.nameEn}, ${CHEAPEST.price} gold) you will have enough after a day or two.`,
    ],
  },
  {
    id: 'arten',
    title: 'Owl species at a glance',
    blocks: [
      'Price in gold, maximum energy, speed, recovery per hour (with motivation 100%) and what the owl can carry:',
      SPECIES.map(
        (species) =>
          `${species.nameEn}: ${species.price} gold, ${species.maxEnergy.toLocaleString('en-GB')} energy, ${decimalEn(FLIGHT.BASE_SPEED_KMH * species.speedFactor)} km/h, recovery ${decimalEn(OWL.REGEN_SHARE_PER_HOUR * 100 * species.recoveryFactor)}% per hour – ${en.owls[`cargo_${species.cargo}`]}`,
      ),
      `The phoenix is no ordinary owl: it costs ${SPECIES.find((species) => species.id === 'phoenix')?.price ?? 150} gold, flies four times as fast as an owl with factor 1, is never lent out, does not help out at the owl post office and lays no eggs.`,
      `The Great Horned Owl (${SPECIES.find((species) => species.id === 'virginiauhu')?.price ?? 60} gold, 1,300 energy, 65 km/h, 20% recovery per hour) is an ordinary species: you can buy it, borrow it and lend it to the post office, and it lays eggs.`,
      `The ${RARE_EN} are rare guests: you will find them neither in the Menagerie nor at the post office – only as a gift from a bot or with a voucher. Once you have one, it is an ordinary owl: you can give it away and swap it at the owl bazaar, and females lay eggs.`,
    ],
  },
  {
    id: 'tragen',
    title: 'What an owl can carry',
    blocks: [
      'Not every owl carries everything. Small owls only manage a short parchment, medium ones a long one as well, and only the strong ones also carry gold. This applies to your own owls, to loan owls and to visiting owls you hand a reply; the owls of bots carry everything.',
      [
        `Short parchment only: ${SPECIES.filter((species) => species.cargo === 'short')
          .map((species) => species.nameEn)
          .join(', ')}.`,
        `Short and long parchment: ${SPECIES.filter((species) => species.cargo === 'long')
          .map((species) => species.nameEn)
          .join(', ')}.`,
        `Short and long parchment as well as gold: ${SPECIES.filter(
          (species) => species.cargo === 'gold',
        )
          .map((species) => species.nameEn)
          .join(', ')}.`,
      ],
      'When writing a letter you cannot choose an owl that cannot carry the parchment of your letter – it stands in the owl choice with “Carries no long parchment”. A cover letter is always a short parchment. An owl you give away carries itself – there is no limit for that.',
    ],
  },
  {
    id: 'verleih',
    title: 'Lending owls to the post office',
    blocks: [
      `There is always plenty to do at the owl post office, and helpers are welcome there: healthy adult owls that are at home can be sent there for ${OWL.MENAGERIE_DAYS} days with the button “Lend to the post office” (only the phoenix cannot). Afterwards you get ${percent(GOLD.MENAGERIE_WAGE_SHARE)} of the species price as a wage, and the owl comes back with full energy. Meanwhile it is not available and does not fall ill.`,
      'Each owl can help out only once per calendar quarter (January to March, April to June, July to September, October to December). After that the button appears for it again only in the next quarter.',
    ],
  },
  {
    id: 'krankheit',
    title: 'Illnesses',
    blocks: [
      `Every night an adult owl can fall ill with a probability of 1 in 30 – with the care bonus (see Energy and care) much less often. During its first ${OWL.SICKNESS_GRACE_DAYS} days with you it never falls ill. Loan owls, chicks, bot owls and the phoenix never fall ill, and neither do the owls of inactive accounts or in holiday mode.`,
      'An ill owl goes straight to the rescue centre (on the overview, with the staff of Aesculapius). Under “My owls” you see an empty perch in its place, with a note that it is in the rescue centre. It can only fly again once it is well.',
      'When an owl falls ill, PostEulen shows it to you once with its picture of an ill owl – straight away if the app is open, otherwise the next time you open it, just like a landing owl. A system message comes as well.',
      'If an owl falls ill on its way, you notice when it comes home.',
    ],
  },
  {
    id: 'rettungsstation',
    title: 'The owl rescue centre',
    blocks: [
      'On the overview you find the rescue centre with the staff of Aesculapius. First you stand outside the wooden gate – the picture changes with the seasons at your home (Christmas season, winter, early spring, spring, summer, autumn and November) and with day and night. The button “Step inside” right below the picture takes you in; below it the centre greets you with a few words.',
      'Inside, your own ill owls are at the top, and below them there are two wild sick owls that need someone – always one of a smaller, cheaper species that is back on its feet fairly quickly, and one of a larger, more valuable species that needs a good deal more patience. When one leaves, a new one of the same sort takes its place. Every owl has a bar showing how far it is well again – from 0 % to 100 %. Every bit of help moves it at once.',
      [
        'Give water, stroke, give medicine, feed (owl biscuit) and favourite snack – each of these can be done once a day and counts once a day. What is done today disappears from the buttons until tomorrow.',
        'You may stroke as often as you like; it still counts only once a day.',
        `Water, stroking and medicine are free; the owl biscuit (${gold(GOLD.FEED_PRICE)}) and the favourite snack (${gold(GOLD.SNACK_PRICE)}) cost what they always cost – or nothing while your pouch holds some.`,
        'How much care an owl needs you only see from the bar. Your own owls are usually fit again after a few days; wild ones take longer – the bigger and more valuable the species, the more care.',
      ],
      'If an owl gets well while it is dark where you live, the picture shows it under the night sky. Once your own owl is well again, it may go home and is ready for post at once. While you nurse it, water, food, snacks and stroking also work on its energy and motivation as usual.',
      'Once a wild owl is well, the button “Find out where … flies” tells you what it does: some fly gratefully back into freedom, some do not want to leave you and stay as your post owl. If you already have as many owls as there are species, though, it always flies off into freedom. Then a new sick owl takes its place. If you still have three wild owls from earlier days, a new one only comes once just one of them is left. You never meet the phoenix or the Great Horned Owl here as a wild owl.',
    ],
  },
  {
    id: 'kueken',
    title: 'Eggs and chicks',
    blocks: [
      `Female owls sometimes lay eggs after coming home (about one time in a hundred; the phoenix never does). They then brood for ${OWL.BROODING_DAYS} days; afterwards ${OWL.CHICKS_MIN} to ${OWL.CHICKS_MAX} chicks hatch.`,
      [
        `Twice as often with a partner at home: a male owl of the same species lives with you too, and on at least ${OWL.PAIR_MIN_DAYS} of the last ${OWL.PAIR_WINDOW_DAYS} days both were ready at home together for more than ${OWL.PAIR_MIN_HOURS} hours (not travelling, ill or brooding).`,
        `Twice as often after a visit: on her journey she rested with a recipient for at least ${OWL.VISIT_MIN_HOURS} hours while a male of her species was ready at home there.`,
        'With both, it is three times as likely as usual. Loan owls, chicks and bot owls do not count as partners.',
      ],
      `Take your time: you name the chicks within ${OWL.CHICK_NAME_DEADLINE_HOURS / 24} days, otherwise they get random names. With ${OWL.CHICK_GIFT_FROM_COUNT} or more chicks you give exactly one to a contact within ${OWL.CHICK_GIFT_DEADLINE_HOURS / 24} days, with a cover letter if you like – at the very top of “My owls”, framed in red. So that you do not forget, a red notice stays at the top of the app until the chick is on its way; once a day PostEulen shows you a big picture of the chick with the time left and the button “Give a chick away now” when you open it, and a system message reminds you every day. Only then are lots drawn among your active contacts who still have room for an owl. If you have none, you may keep them all.`,
      `If the chicks would give you more owls than there are species (${SPECIES.length}), you must give away all the chicks of that clutch – one after the other and only to contacts who still have room themselves. Whatever has not been given away after ${OWL.CHICK_GIFT_DEADLINE_HOURS / 24} days is handed out by lot; if none of your active contacts has room, the remaining chicks stay with you.`,
      'You may also give away every chick that hatched with you at any time: with the button “Give away” on its card, once it has a name and the chick you have to give away is on its way. This does not count as a gift – it does not change whether you may give away gold or owls or swap in the owl bazaar. Each chick can be given away only once: a chick you were given or got in a swap cannot be given away again until it is grown up – but you may swap it in the owl bazaar. If a chick you gave away comes back, you can give it away again.',
      `Chicks do not fly yet themselves: when you give one away, an adult owl that can carry gold brings it – one of your own, which flies home afterwards, or a loan owl from the owl post office at its usual price. If you have to give a chick away and have neither a suitable owl of your own at home nor gold for a suitable loan owl, the post office lends you one for free for this flight; when the lot decides, a free owl of the post office flies as well. The carrier flies by its usual rules and gets the kilometres; if it turns back, it brings the chick back. Chicks only fly themselves on holiday, at a leisurely ${FLIGHT.CHICK_SPEED_KMH} km/h. You can pet them and give them a mealworm once a day (see Energy and care); they do not carry letters yet. If several chicks of the same species hatch, each looks a little different – there are three chick pictures per species, by day and by night. A chick given away gets the picture that is rarest among the recipient’s chicks of its species. They grow up with you after ${OWL.CHICK_ADULT_AT_MOTHER_DAYS} days, with the recipient of a gift ${OWL.CHICK_ADULT_AT_RECIPIENT_DAYS} days after arriving.`,
    ],
  },
  {
    id: 'bots',
    title: 'Bots: the Explainer Bear and other pen friends',
    blocks: [
      'Bots are pen friends who write using AI. You find them in your correspondence, clearly marked “Bot”, and as a diamond on the map – they are never in the address book. You write to them in their chat.',
      [
        `Explainer Bear: your own bot from the start. He lives in Berlin, sends you short guides during the first week and answers questions about PostEulen – but only those. His owls fly at ${BOTS.EXPLAINER_SPEED_KMH} km/h. About ${BOTS.REPLY_AFTER_HOURS} hours after your letter arrives, he writes back, at most ${BOTS.EXPLAINER_REPLY_MAX_CHARS} characters. He appears on the map as soon as you write to him for the first time.`,
        'Other bots: characters created by the operator of your PostEulen instance in the bots control centre. They can live anywhere in the world and even move house. Such a bot only appears for you once its first letter has reached you. It writes its letters to all players at set times; sometimes up to two pictures come with them (without hidden details such as camera model or location – PostEulen removes those when they are uploaded) – a tap shows a picture filling the window, another tap, a click or the Escape key closes it –, sometimes it brings gold or an owl.',
      ],
      'You can write one letter a calendar day to every bot (the day changes at midnight UTC); the app shows from when again. That also applies to the Explainer Bear.',
      `How other bots reply: usually they take up your lines in their next planned letter – the letter stays the same but gets a personal part for you. If they have nothing planned for the next four weeks, they reply to you directly after about ${BOTS.REPLY_AFTER_HOURS} hours.`,
      'Bots have owls of their own or send loan owls. A bot’s owl often waits with you for a while (“Visiting you” under “Owls”). While it is there, you can hand it a reply – then it takes off at once. Whether you can also write to a bot with your own owls or loan owls is up to the bot; the chat tells you. Some bots put owl biscuits or treats into their letters – they go into your pouch (see Energy and care). You can give a bot owl water, pet it and feed it like every visiting owl – for a bot owl it costs nothing, not even the owl biscuit and the snack. That gives it energy for the way home and perks it up, up to 120% motivation at most; you do not see the motivation of bot owls.',
      'The bots write to you in the language of your account. Letters that have already arrived stay in the language they were written in.',
      en.bots.notice,
      'Before a bot reads your letter, it goes through a filter: first the AI gets only your letter, without anything else, and removes every sentence and paragraph about drugs, sexuality or violence – without answering or changing anything. Only what is left is what the bot reads afterwards, also later when it remembers your letters. If nothing is left, it does not answer that letter. Your own letter of course stays with you as you wrote it.',
      'Letters to bots are not end-to-end encrypted; the server stores them readably until they are deleted after your deletion period, with the chat or with your account. Only the texts go to the AI provider (OpenAI or OpenRouter, as the operator chose) – for the filter, too – no names and no identifiers. Every bot remembers a short summary of your letters – only yours; it disappears when you delete the chat.',
      'You remove a bot in its chat (“Remove …”). All of them at once – the Explainer Bear and every bot there will ever be, too – you remove in the settings with “Remove all bots”. Both are final: chat, summary and any letters and gifts still outstanding are gone then, and the bots never write to you again. If the operator deletes a bot, you get a system message if you had contact with it.',
    ],
  },
  {
    id: 'benachrichtigungen',
    title: 'Notifications',
    blocks: [
      'Notifications are the small notes that pop up at the top of your phone screen. PostEulen can use them to let you know when an owl lands with a letter (if it then rests with you, a single notification says both), one of your owls comes home, gold arrives, a gift turns up, eggs are laid, chicks hatch, one of your owls falls ill, a new contact is connected with you, automatic deletion is near, the admin writes to everyone or the owls ask for a small donation every five weeks. Other system messages come without a notification. Notifications never contain names or content – anyone looking over your shoulder learns nothing.',
      'If you tap a notification, PostEulen opens the right page straight away: your letters for letters, your owls for owl news, the address book for a new contact and the system messages for everything else. If a notification does not get through once because your phone’s notification service cannot be reached, PostEulen tries a few more times at growing intervals – for one day at most.',
      'It works best if you have put PostEulen on your home screen (see “Getting PostEulen onto your phone”): on Android with Chrome and on the iPhone with Safari. In a normal browser or as a bookmark there are no notifications – your post reaches you anyway, you see it the next time you look in. A real letterbox does not ring either.',
      `You can set them up in the settings under “Notifications”. Tap “Set up notifications” and allow them when your phone asks. PostEulen then sends a test message straight away. If it arrives, it says “active and confirmed”. With “Send a test notification” you can repeat that – together with setting up, up to ${SECURITY.PUSH_CHANGES_PER_HOUR} times an hour.`,
      'By the way, PostEulen never asks for new letters in the background – that saves your battery. The message comes from the server as soon as something happens.',
      'Notifications are shown in the language of your account.',
      en.push.iosHint,
      `For advanced users – ${en.push.degoogledTitle}:`,
      en.push.degoogled1,
      en.push.degoogled2,
      en.push.degoogled3,
      en.push.degoogled4,
    ],
  },
  {
    id: 'einstellungen',
    title: 'Settings and account',
    blocks: [
      [
        'Sign out (at the very top, or with the on/off button at the very right of the bar at the top – both ask briefly whether you really want to sign out): removes all keys from this device, and PostEulen forgets everything about your account that it remembered in this window.',
        `Gold and bookings: your gold, when and how much daily gold you get, and the last ${GOLD.TRANSACTIONS_KEPT} bookings.`,
        `Change user name: once per calendar year. Your current name is shown right there. Your contacts are told by system message; the old name is locked for ${ACCOUNT.NAME_LOCK_DAYS} days.`,
        `Change home: up to ${ACCOUNT.HOME_CHANGES_PER_MONTH} times per calendar month, however close together. Owls on their way change course.`,
        'Change password: old password once, new one twice (with two-factor sign-in a code as well). All letters stay readable.',
        'Two-factor sign-in (below “Change password”): a second lock with an app such as KeePassXC, Aegis or FreeOTP. Switch it on with your password, the QR code and the first code; afterwards you see ten backup codes once – write them down or keep them safe outside your phone. Switch it off with your password and a code of the app or a backup code. You get new backup codes by switching it off and on again.',
        'Letters: have your own letters and system messages deleted after 30, 90, 180 days or one year (new accounts: 180 days; deleted at the next weekly tidy-up on Monday); show letters in print instead of handwriting; the switch “Links in letters clickable” decides whether links in letters can be tapped (default: on). With the switch “ASCII mode” you get an extra option when writing to a person: that one letter then appears in a plain typewriter font for both of you, for good – ideal for pictures made of letters and signs (ASCII art). You choose it anew for every letter; otherwise it stays in handwriting, and the letter paper does not change. The switch “Hide paid feeding” (default: off) makes the owl biscuit, the favourite snack and the mealworm disappear while they would cost you gold – with your own owls, visiting owls and in the rescue centre; with a supply in your pouch they stay, and buying and borrowing owls are not affected. The switch “Planned delivery” (default: off) lets you choose roughly when the owl should arrive for letters, gold and gifts to people (see Letters).',
        'Order of your owls (below “Letters”): the order in which your owls stand throughout the game – by seniority, by owl lore, ladies or gentlemen first, or the swiftest wings at the front (see “Your owls”).',
        'Language: German or English, for this account on every device.',
        'Live view (below “Language”): until when you have allowed the live view and – for the 3D view – the height data in this browser, the button “Withdraw consent” (takes back both) and “Withdraw the height data only”.',
        'Notifications (right below “Sign out”): see the status and test them.',
        'Holiday mode (below the notifications): up to three times a year a break of up to six weeks in which your owls are well looked after – see “Holiday mode”.',
        'Statistics (below holiday mode): how many letters you have sent and received, how many days your account has existed, on how many days you were active (also in per cent), how many kilometres your owls and loan owls have flown between people, and how often you have given owls water, stroking, biscuits, snacks and medicine. If a value only started being counted after your account was created, the date is shown with it; older ones are included as far as they were still stored.',
        'Bots: “Remove all bots” takes the Explainer Bear and all other bots out of your game for good – with their chats, also bots that only come later. This cannot be undone.',
        `Message to the admin (at the very bottom): for technical problems or suggestions, send the admin of your PostEulen instance a short message – at most ${FEEDBACK.MAX_CHARS} characters, one a day (the day changes at midnight UTC). It is not encrypted, lies readable on the server without your name and is deleted after ${FEEDBACK.RETENTION_DAYS} days. So do not write anything confidential in it. By the way, it is the only thing the admin panel shows in plain text; if the admin has made players tower wardens for the admin info, they also get the text (without sender) in their system chat for 90 days. Below it, at the very end, is the way to this help.`,
        `Redeem a voucher: if the operator of your PostEulen instance has given you a voucher, type its code here. A voucher brings gold, a new owl (adult or as a chick) or owl biscuits, treats or mealworms for your pouch, is valid for ${VOUCHER.VALID_DAYS} days and can be redeemed once.`,
        `Delete account: confirm with your password (with two-factor sign-in a code as well). If you sign in again within ${ACCOUNT.SELF_DELETE_GRACE_HOURS} hours, the deletion is cancelled. After that everything is deleted for good; whatever others have already received from you stays with them.`,
      ],
    ],
  },
  {
    id: 'urlaub',
    title: 'Holiday mode: a break without drawbacks',
    blocks: [
      'Going on holiday, off school or in the middle of exams and not wanting to sign in for a while? Then switch on holiday mode in the settings. Your owls fly to the owl care station on the little island of Inchlonaig in Loch Lomond in Scotland and are well looked after there – you need not worry about a thing and lose nothing.',
      [
        `Up to ${VACATION.PER_YEAR} times a calendar year, each at least one day and at most ${VACATION.MAX_DAYS / 7} weeks.`,
        'You start the holiday at once or set its start and end up to three months ahead. You can call off a planned holiday before it begins – then it does not count.',
        'All your owls go along, chicks too. Owls that are on their way, ill, brooding or at the post office follow as soon as they are home and free. On the map you see them fly there, rest on the island and fly home.',
        'They fly straight there and set off back in time for all of them to be home exactly when the holiday ends – well rested and with full energy. If the island is too far for a short holiday, they turn back on the way in time.',
        'During the holiday you do not become inactive, your owls neither fall ill nor get bored nor lose motivation, and you keep getting your daily gold.',
        'You can still do everything that needs no owl of your own – for instance read letters, borrow owls at the post office and write with them.',
        'You can end it early in the settings at any time; your owls then set off home straight away. The holiday still counts.',
      ],
      'While holiday mode is on, a note at the top of the app reminds you until when.',
    ],
  },
  {
    id: 'inaktiv',
    title: 'Inactivity and automatic deletion',
    blocks: [
      `If you have not been in the app for more than ${ACCOUNT.INACTIVE_AFTER_DAYS} days, your account counts as inactive: contacts see “inactive” and cannot send you anything, you get no daily gold, and your owls do not fall ill. Letters from the bots and deliveries already on their way still arrive. As soon as you open the app, you are active again. In holiday mode the days do not count (see “Holiday mode”).`,
      `After a longer period of inactivity the account is deleted automatically. The operator sets the period (at least ${ACCOUNT.AUTO_DELETE_MIN_DAYS}, usually ${ACCOUNT.AUTO_DELETE_DEFAULT_DAYS} days). You get a warning ${ACCOUNT.AUTO_DELETE_WARNING_DAYS} days before.`,
    ],
  },
  {
    id: 'offline',
    title: 'Without a network',
    blocks: [
      'Without a connection PostEulen shows “No connection – owls need a network” and blocks all actions. As soon as the network is back, everything carries on. Letters are never stored unencrypted on your device.',
    ],
  },
  {
    id: 'krise',
    title: 'If you are not feeling well',
    blocks: [en.bots.crisis],
  },
];

const FAQ: readonly HelpQuestion[] = [
  {
    question: 'I cannot find PostEulen in the app store. Have I done something wrong?',
    answer:
      'No, all is well! PostEulen is not in the app store on purpose. You put it on your home screen straight from the browser and still get a real app with an owl icon – “Getting PostEulen onto your phone” explains how.',
  },
  {
    question: 'Is PostEulen suitable for children?',
    answer:
      'Quite possibly – PostEulen is a great way to introduce children gently to messengers. Because letters take hours to arrive, there is no constant typing and no pull to keep checking. And only people who have entered each other with the exact name in the address book can write: strangers cannot contact your child. The pen friends – the Explainer Bear and other bots – reply using AI; if you do not want that, remove them in the settings with “Remove all bots”.',
  },
  {
    question: 'I am going on holiday or have exams. Do I still have to look after my owls?',
    answer:
      'No. Switch on holiday mode in the settings – up to three times a year for up to six weeks. Your owls then relax at the owl care station on the island of Inchlonaig and are home again exactly when it ends. You do not become inactive, and your owls neither fall ill nor get bored. You need not sign in during that time.',
  },
  {
    question: 'What does PostEulen cost?',
    answer: `Nothing. PostEulen is free, without adverts and without a paywall – and it will stay that way. There are no in-app purchases and no other way of spending real money in PostEulen: everyone automatically gets gold, the in-game currency, every day. Servers and development still cost money, though. PostEulen is a hobby project: at the moment the domain and the server cost about €10 a month and the AI services that help with development and running it around €30 a month – on top of that comes the time for further development, and with many users the costs rise considerably. That is why every five weeks we kindly ask for a voluntary donation via ${DONATION.URL.replace('https://', '')}; you also find the link on the start page in the bar of links under “Donate” – a donation gives you nothing in the game. Nobody has to give anything, but every donation helps to keep PostEulen online and freely accessible to everyone. If donations ever stop covering the costs, we will switch off the registration of new accounts; a new account will then only be possible with an invitation code. Existing accounts are not affected.`,
  },
  {
    question: 'Can I use PostEulen over Tor?',
    answer:
      'Yes. At the bottom of the start page, the link “Tor network” leads to the onion address of PostEulen; open it in the Tor Browser (security level “Standard”). Sign in there with your usual account. If the link is missing, access over Tor is switched off at the moment.',
  },
  {
    question: 'I have forgotten my password. What now?',
    answer:
      'Sadly it cannot be reset because it is not stored anywhere – that is the price of real encryption. Create a new account and pair again.',
  },
  {
    question: 'I have lost the phone with my authenticator app. What now?',
    answer:
      'Sign in with your password and enter one of your ten backup codes instead of the code. Then switch two-factor sign-in off in the settings (password and another backup code) and on again with the new app. If you have neither the app nor a backup code, sadly nobody can get into your account any more – not even the admin.',
  },
  {
    question: 'Why does my letter not arrive immediately?',
    answer:
      'Owls need time. The flight time depends on distance, species and energy: at night owls save energy, and an owl that runs out of energy takes a nap on the way. You see the arrival time on the letter.',
  },
  {
    question: 'I cannot find my friend.',
    answer:
      'You both have to enter each other with the exact name. For privacy reasons PostEulen never says whether a name exists. Check the spelling and enter each other within 24 hours.',
  },
  {
    question: 'Can I use PostEulen on several devices?',
    answer:
      'Only one after another: signing in on a new device signs you out on the old one. All letters and keys are then on the new device too.',
  },
  {
    question: 'Why is there no “Live view” button for my owl?',
    answer: `The button only appears while your own owl or loan owl is really flying (not while sleeping, resting or at home), it is daytime where it is right now and there are satellite pictures – that is, over the European mainland and coasts, not over the open sea. If you have already watched for ${LIVE.DAY_MS / 60_000} minutes today, it only comes back the next day (from midnight UTC). There is no live view through the Tor network.`,
  },
  {
    question: 'Why have my smileys disappeared?',
    answer: 'Parchment knows no smileys. Emojis and invisible special characters are removed.',
  },
  {
    question: 'I do not get any notifications.',
    answer:
      'Open the settings and send a test notification. Notifications only work if PostEulen is on your home screen as an app – on Android with Chrome, on the iPhone with Safari. For phones without Google services there is a separate way under “Notifications”. Letters arrive without notifications too – you see them when you open the app.',
  },
  {
    question: 'I have run out of gold.',
    answer: `You get gold every day as long as you are active: ${gold(GOLD.DAILY)} during the first ${GOLD.DAILY_HIGH_DAYS} days, then ${gold(GOLD.DAILY_LATER)}. Letters are free; only owls, borrowing, owl biscuits, favourite snacks and mealworms for chicks cost gold – biscuits and treats from your pouch do not.`,
  },
  {
    question: 'Why is my owl slower (or faster) than usual this time?',
    answer:
      'That is its motivation: it drops a little every night and rises when you give your owl water, pet it, give it an owl biscuit or its favourite snack (a chick: petting and the mealworm) – each kind once a day (feeding more often gives energy, but no more motivation). It counts for the next leg: at take-off from home and again whenever the owl flies on from a recipient. With 120% the owl flies 20% faster and further, with 80% correspondingly slower.',
  },
  {
    question: 'Can the operator read my letters?',
    answer:
      'Letters between people, no – they are end-to-end encrypted. Letters to bots and system messages, yes. The server also sees who writes to whom and when.',
  },
  {
    question: 'Where have my old letters gone?',
    answer:
      'Letters and system messages are deleted automatically one year after delivery at the latest – or sooner if you have set that in the settings. They cannot be restored.',
  },
  {
    question: 'Is PostEulen just a game, or can I really write confidentially with it?',
    answer:
      'Both. The owls are a game; the encryption is serious and state of the art. Nobody but the two of you can read letters between people, not even the operator. Compare your safety number, and you are on the safe side.',
  },
  {
    question: 'Can I recall or edit a letter?',
    answer:
      'No, sent is sent. But with “Burn all letters” you can delete your copies of a chat – the other person keeps theirs.',
  },
  {
    question: 'Something does not work, or I have an idea. Whom do I tell?',
    answer: `The admin of your PostEulen instance: at the very bottom of the settings there is “Message to the admin”. There you write up to ${FEEDBACK.MAX_CHARS} characters, one message a day. It is not encrypted and arrives without your name – if you would like an answer, say in the message how to reach you. For questions about using the app, the Explainer Bear helps too.`,
  },
  {
    question: 'Why does the app have a German name?',
    answer:
      'PostEulen was made in Germany; the name means “post owls”. Everything in the app is available in English – just tap the British flag in the top right corner.',
  },
];

export const HELP_EN: Help = {
  intro: INTRO,
  sections: SECTIONS,
  faq: FAQ,
  words: { faq: 'Frequently asked questions', question: 'Question', answer: 'Answer' },
};
