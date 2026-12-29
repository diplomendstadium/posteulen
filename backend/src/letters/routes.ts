/**
 * Letters and chats (SPEC 5.8, 8.4). The server stores only ciphertext, wrapped keys and
 * metadata; it assigns letter IDs and send time and checks exact ciphertext lengths.
 * Since stage 3 letters travel with real owls (flights/service.ts). The `deliver` handler is
 * kept for letters that were already on the way with the stage-2 placeholder owl.
 */
import { checkLetterMilestone } from '../messages/milestones.ts';
import { requireStorage } from '../ops/storage.ts';
import { deleteDraft } from './drafts.ts';
import { christmasPaperOf } from './season.ts';
import { owlLabel } from '../owls/globe.ts';
import { windowStart } from '@posteulen/shared/chat-window.ts';
import { enclosureOf } from '@posteulen/shared/enclosure.ts';
import type { FastifyInstance } from 'fastify';
import { SECURITY } from '@posteulen/shared/constants.ts';
import { toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { Id } from '@posteulen/shared/schemas/common.ts';
import {
  IdList,
  LetterPrepare,
  LetterSend,
  UnreadableReport,
} from '@posteulen/shared/schemas/letters.ts';
import { logError } from '../ops/error-log.ts';
import type { Context } from '../context.ts';
import { HttpError, parse, emptyBody } from '../http/errors.ts';
import { randomId, utcDay } from '../security/ids.ts';
import { accountClientKey } from '../security/ip.ts';
import { userCookieSpec, requireUser, userOf } from '../auth/sessions.ts';
import { displayName, findContact } from '../contacts/model.ts';
import { playerBot } from '../bots/registry.ts';
import { countStat } from '../central/model.ts';
import {
  checkLetters,
  checkRecipients,
  checkSchedule,
  chooseOwl,
  depart,
  guestsOf,
  newLetters,
  publicKeys,
  TOKEN_MS,
} from '../flights/transport.ts';

export function registerLetterHandlers(ctx: Context): void {
  ctx.queue.on('deliver', (event, tools) => {
    const letter = ctx.db.get<{
      id: string;
      sender_id: string;
      recipient_id: string;
      status: string;
    }>(
      'SELECT id, sender_id, recipient_id, status FROM letters WHERE id = ? AND flight_id IS NULL',
      event.ref,
    );
    // Idempotent: a letter is delivered only once (SPEC 4.5).
    if (!letter || letter.status !== 'in_flight') return;
    ctx.db.run("UPDATE letters SET status = 'delivered' WHERE id = ?", letter.id);
    ctx.db.run(
      `INSERT INTO chats (owner_id, peer_id, peer_kind, last_activity_at, unread) VALUES (?, ?, 'user', ?, 1)
       ON CONFLICT (owner_id, peer_id) DO UPDATE SET last_activity_at = excluded.last_activity_at, unread = unread + 1`,
      letter.recipient_id,
      letter.sender_id,
      event.logicalAt,
    );
    // Admin statistics: only daily counters, letters between people (SPEC 13 item 2).
    ctx.db.run(
      `INSERT INTO stats_daily (day, human_letters) VALUES (?, 1)
       ON CONFLICT (day) DO UPDATE SET human_letters = human_letters + 1`,
      utcDay(event.logicalAt),
    );
    // v1.5.0: 1,000, 5,000 … letters between people are celebrated (SPEC 11.1).
    checkLetterMilestone(ctx, event.logicalAt);
    ctx.push.notify(letter.recipient_id, 'letter_arrived', letter.id, event.logicalAt, tools.after);
    tools.after(() => {
      ctx.hub.notify(letter.recipient_id, 'chats');
      ctx.hub.notify(letter.sender_id, 'chats');
    });
  });
}

/**
 * v0.7: whose owl carried a letter, seen from `me` – own owl, loan owl, or the owl of someone
 * else (a reply handed to a visiting owl, 8.4). Letters without a flight (bots, placeholder owl
 * of stage 2) count as the sender's own owl.
 */
export function carrierOf(
  me: string,
  row: { sender_id: string; flight_owl_kind: string | null; flight_holder: string | null },
  nameOf: (userId: string) => string | null = () => null,
): { carrier: 'own' | 'loan' | 'foreign'; holderName?: string | null } {
  const holder = row.flight_holder ?? row.sender_id;
  if (row.flight_owl_kind === 'loan' || row.flight_owl_kind === 'stand_in') {
    return { carrier: 'loan' };
  }
  if (holder === me) return { carrier: 'own' };
  // The sender's own owl brings the letter to me: nothing to add (as before v0.7).
  if (holder === row.sender_id) return { carrier: 'foreign' };
  return { carrier: 'foreign', holderName: nameOf(holder) };
}

/** v0.8.2: technical reasons of an unreadable letter for the error log (SPEC 13 item 7). */
const UNREADABLE_CAUSES: Readonly<Record<string, string>> = {
  decrypt:
    'Entschlüsselung fehlgeschlagen: Der Briefschlüssel (HPKE) ließ sich öffnen, der Inhalt (XChaCha20-Poly1305) aber nicht – das Chiffrat oder die daran gebundenen Angaben (Absender, Empfänger, Brief-ID, Briefart, Pergament) sind nicht die, mit denen der Brief versiegelt wurde.',
  signature:
    'Signaturprüfung fehlgeschlagen: Die Ed25519-Signatur passt zu keinem bekannten Schlüssel des Absenders (Schlüsselwechsel, veralteter Kontakt-Tresor oder veränderter Brief).',
  metadata:
    'Die signierten Metadaten (Absender, Empfänger, Brief-ID, Sendezeit, Art, Pergament) stimmen nicht mit den Angaben des Servers überein.',
  format: 'Der entschlüsselte Inhalt hat ein ungültiges Format (Signatur oder Rahmen fehlt).',
  length: 'Das Chiffrat hat eine Länge, die zu keinem Pergament passt.',
  too_long: 'Der entschlüsselte Text ist länger als das Pergament erlaubt.',
  key: 'Der verpackte Briefschlüssel (HPKE mit X25519 oder X-Wing) ließ sich nicht öffnen: Er hat eine ungültige Länge oder Kennung oder gehört zu einem anderen Schlüsselpaar oder Brief.',
  not_for_me: 'Der Brief ist laut Server nicht an dieses Konto gerichtet.',
  not_mine: 'Der Brief ist laut Server nicht von diesem Konto.',
  missing: 'Chiffrat oder verpackter Schlüssel fehlen in der Antwort des Servers.',
  no_keys:
    'Für den Absender liegen im Kontakt-Tresor des Empfängers keine Schlüssel vor (Tresor leer, nicht geladen oder Kontakt nicht mehr verbunden).',
  unsealed:
    'Der Server lieferte einen unverschlüsselten Brief in einem Gespräch mit einer Person, deren Schlüssel im Kontakt-Tresor gebunden sind. Nur Bots schreiben unverschlüsselt – der Brief wurde nicht angezeigt (möglicher Eingriff am Server).',
  unknown: 'Unbekannte Ursache (ältere App-Version ohne Angabe des Grundes).',
};

/** Reasons that depend on the sender's keys in the recipient's vault (SPEC 5.7). */
const UNREADABLE_CONTACT_KEYS: ReadonlySet<string> = new Set(['signature', 'no_keys']);

/**
 * v3.0: `?more=<n>` – the cellar button was tapped n times, each reaching 30 letters further back
 * (SPEC 8.4); `?all=1` (tabs of older versions) still asks for the whole conversation. Anything
 * else counts as 0.
 */
function moreParam(request: { readonly query: unknown }): number {
  const query = request.query as { all?: unknown; more?: unknown } | undefined;
  if (query?.all === '1') return Number.MAX_SAFE_INTEGER;
  const more = query?.more;
  return typeof more === 'string' && /^\d{1,6}$/.test(more) ? Number(more) : 0;
}

export function registerLetterRoutes(app: FastifyInstance, ctx: Context): void {
  const authenticated = requireUser(ctx, userCookieSpec(ctx.config));

  app.post('/api/letters/prepare', { preHandler: authenticated }, async (request) => {
    if (ctx.limits.expensive.hit(accountClientKey(request, userOf(request).id), ctx.now()) > 0)
      throw new HttpError(429, 'rate_limited');
    const body = parse(LetterPrepare, request.body);
    const me = userOf(request).id;
    const now = ctx.now();
    requireStorage(ctx, now);
    checkRecipients(ctx, me, body.recipients, now);
    const owl = chooseOwl(ctx, me, body.owlId, now, { parchment: body.parchment });
    // v1.5.1: planned delivery only with the setting, to people, not with a visiting owl.
    checkSchedule(ctx, me, body.recipients, body.arriveAt, owl.guest !== undefined);
    if (body.recipients.length > owl.maxRecipients) throw new HttpError(400, 'owl_recipients');
    // v0.7: a visiting owl takes a reply only to its holder.
    if (owl.guest && body.recipients[0] !== owl.guest.flight.holder_id)
      throw new HttpError(400, 'owl_recipients');
    const letters = newLetters(ctx, body.recipients, now);
    const token = randomId();
    ctx.letterTokens.set(
      token,
      {
        senderId: me,
        purpose: 'letter',
        owlId: body.owlId,
        kind: 'letter',
        parchment: body.parchment,
        recipients: body.recipients,
        letters,
        gold: 0,
        restHours: owl.guest ? 0 : body.rest,
        ...(body.arriveAt !== undefined ? { arriveAt: body.arriveAt } : {}),
      },
      TOKEN_MS,
      now,
    );
    // v1.2.4: both parchments are free; the owl decides what it can carry (chooseOwl).
    return { token, letters, keys: publicKeys(ctx, body.recipients) };
  });

  app.post(
    '/api/letters/send',
    { preHandler: authenticated, bodyLimit: SECURITY.MAX_LETTER_REQUEST_BYTES },
    async (request) => {
      if (ctx.limits.expensive.hit(accountClientKey(request, userOf(request).id), ctx.now()) > 0)
        throw new HttpError(429, 'rate_limited');
      const body = parse(LetterSend, request.body);
      const me = userOf(request).id;
      const now = ctx.now();
      const token = ctx.letterTokens.get(body.token, now);
      if (!token || token.senderId !== me || token.purpose !== 'letter') {
        throw new HttpError(410, 'letter_token_expired');
      }
      const letters = checkLetters(ctx, token, body.items);
      // Used up only once the request is well-formed (audit B-05).
      ctx.letterTokens.delete(body.token);
      checkRecipients(ctx, me, token.recipients, now);
      const afterCommit: (() => void)[] = [];
      const result = ctx.db.transaction(() => {
        const { route, owl } = depart(ctx, token, letters, now, (work) => afterCommit.push(work));
        // v3.3.4: the draft goes in the same transaction – a lost answer leaves none behind (8.4).
        const only = token.recipients.length === 1 ? token.recipients[0] : undefined;
        const draftOf = body.draftOf ?? only;
        if (draftOf !== undefined) deleteDraft(ctx, me, draftOf);
        const home = route.find((stop) => stop.type === 'home')?.arrivesAt ?? null;
        return {
          owl: { name: owl.name, species: owl.species },
          letters: letters.map((letter) => ({
            id: letter.letterId,
            recipientId: letter.recipientId,
            // v0.7: a reply with a visiting owl arrives when the owl is back with its holder.
            arrivesAt: owl.guest
              ? (home ?? now)
              : (route.find((stop) => stop.type === 'deliver' && stop.userId === letter.recipientId)
                  ?.arrivesAt ?? now),
          })),
          returnsAt: owl.guest ? null : home,
        };
      });
      for (const work of afterCommit) work();
      ctx.hub.notify(me, 'chats', 'profile', 'owls', 'map', 'finance');
      return result;
    },
  );

  app.get('/api/chats', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    const chats = ctx.db.all<{
      peer_id: string;
      peer_kind: string;
      last_activity_at: number;
      unread: number;
    }>(
      'SELECT peer_id, peer_kind, last_activity_at, unread FROM chats WHERE owner_id = ? ORDER BY last_activity_at DESC',
      me,
    );
    const systemUnread =
      ctx.db.get<{ n: number }>(
        'SELECT COUNT(*) AS n FROM system_messages WHERE user_id = ? AND seen = 0',
        me,
      )?.n ?? 0;
    // v3.1.0: an owl fell ill and its picture was not shown yet – at the next visit (9.8).
    const sick =
      ctx.db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM system_messages WHERE user_id = ? AND arrival_shown = 0 AND arrival_image LIKE '%:sick'",
        me,
      )?.n ?? 0;
    // Whose owls rest here right now – one little owl per resting owl behind their name (8.4).
    const resting = new Map<string, number>();
    for (const { flight } of guestsOf(ctx, me))
      resting.set(flight.holder_id, (resting.get(flight.holder_id) ?? 0) + 1);
    return {
      system: { unread: systemUnread, sick },
      chats: chats.map((chat) => {
        const contact =
          chat.peer_kind === 'bot'
            ? playerBot(ctx, me, chat.peer_id)
            : findContact(ctx.db, me, chat.peer_id);
        return {
          peerId: chat.peer_id,
          peerKind: chat.peer_kind,
          // Current name only while connected; otherwise "unbekannt" (SPEC 8.4).
          name: contact ? displayName(ctx.db, chat.peer_id) : null,
          isContact: contact !== undefined,
          lastActivityAt: chat.last_activity_at,
          unread: chat.unread,
          owlsResting: resting.get(chat.peer_id) ?? 0,
        };
      }),
    };
  });

  app.get('/api/chats/:peer/letters', { preHandler: authenticated }, async (request) => {
    const peer = parse(Id, (request.params as { peer?: unknown }).peer);
    const me = userOf(request).id;
    // v1.3.2: long conversations send only the latest letters until the user asks for all of
    // them ("Ältere Briefe im Keller suchen", SPEC 8.4); unread letters are always included.
    const where = `(l.sender_id = ? AND l.recipient_id = ? AND l.sender_has = 1)
           OR (l.sender_id = ? AND l.recipient_id = ? AND l.recipient_has = 1 AND l.status = 'delivered')`;
    const order = `CASE WHEN l.sender_id = ? THEN l.sent_at ELSE l.arrives_at END, l.sent_at, l.id`;
    const sequence = ctx.db.all<{ unread: number }>(
      `SELECT (l.recipient_id = ? AND l.read = 0) AS unread FROM letters l WHERE ${where} ORDER BY ${order}`,
      me,
      me,
      peer,
      peer,
      me,
      me,
    );
    const firstUnread = sequence.findIndex((row) => row.unread === 1);
    const start = windowStart(
      sequence.length,
      firstUnread === -1 ? null : firstUnread,
      moreParam(request),
    );
    const rows = ctx.db.all<{
      id: string;
      sender_id: string;
      recipient_id: string;
      kind: string;
      parchment: string;
      sent_at: number;
      arrives_at: number;
      ciphertext: Uint8Array | null;
      wrap_recipient: Uint8Array | null;
      wrap_sender: Uint8Array | null;
      status: string;
      read: number;
      unreadable: number;
      diag_sender: number;
      diag_recipient: number;
      arrival_seen: number;
      owl_name: string;
      owl_species: string;
      gold_amount: number | null;
      plaintext: string | null;
      flight_owl_kind: string | null;
      flight_holder: string | null;
      media: string | null;
      christmas: number;
      owl_km: number | null;
      gift_species: string | null;
      gift_chick: number | null;
      gift_name: string | null;
      chick_name: string | null;
      chick_km: number | null;
      gift_biscuits: number | null;
      gift_treats: number | null;
      gift_mealworms: number | null;
    }>(
      `SELECT l.*, COALESCE(NULLIF(f.gold, 0), e.gift_gold) AS gold_amount, f.owl_kind AS flight_owl_kind, f.holder_id AS flight_holder,
              o.km_flown AS owl_km, COALESCE(d.gift_species, e.gift_species) AS gift_species,
              json_extract(e.gift_owls, '$.chick') AS gift_chick, d.gift_name,
              e.gift_biscuits, e.gift_treats, e.gift_mealworms, ch.name AS chick_name, ch.km_flown AS chick_km
         FROM letters l LEFT JOIN flights f ON f.id = l.flight_id
         LEFT JOIN owls o ON o.id = f.owl_id
         LEFT JOIN owls ch ON ch.id = f.chick_id
         LEFT JOIN central_bot_events e ON e.id = l.bot_event_id
         LEFT JOIN central_bot_deliveries d ON d.letter_id = l.id AND l.bot_event_id IS NOT NULL
        WHERE ${where}
        ORDER BY ${order} LIMIT -1 OFFSET ?`,
      me,
      peer,
      peer,
      me,
      me,
      start,
    );
    return {
      // v1.3.2: how many older letters were left out (0: the whole conversation).
      older: start,
      // v1.1: the Christmas parchment pair of this conversation, the same for both sides.
      christmasPaper: christmasPaperOf(ctx, me, peer),
      letters: rows.map((row) => {
        const mine = row.sender_id === me;
        const owlName = owlLabel({ name: row.owl_name, km_flown: row.owl_km ?? 0 });
        return {
          id: row.id,
          senderId: row.sender_id,
          recipientId: row.recipient_id,
          kind: row.kind,
          parchment: row.parchment,
          // v1.1: written in the Christmas season (sender's local time), for good.
          christmas: row.christmas === 1,
          sentAt: row.sent_at,
          arrivesAt: row.arrives_at,
          status: row.status,
          // v0.8.2: no read receipts – the sender never learns whether a letter was read.
          read: mine ? false : row.read === 1,
          // v0.5: the recipient could not verify the letter (instead of "read" for the sender).
          unreadable: row.unreadable === 1,
          // v3.3.0: this side already sent an error report for the letter (SPEC 8.4.2).
          diagnosed: (mine ? row.diag_sender : row.diag_recipient) === 1,
          // v1.0: only the recipient learns this – for the sender it would be a read receipt.
          arrivalSeen: mine ? true : row.arrival_seen === 1,
          owl: {
            // v1.3: with 🌍 if the owl has flown around the Earth (SPEC 9.2.1).
            name: owlName,
            species: row.owl_species,
            ...carrierOf(me, row, (id) =>
              // v0.8: a reply handed to the owl of a bot names the bot.
              findContact(ctx.db, me, id) || playerBot(ctx, me, id)
                ? (displayName(ctx.db, id) ?? null)
                : null,
            ),
          },
          // v1.5.2: what came with the letter (SPEC 8.4) – the same plate for gold, an owl, a chick
          // and what a bot puts into the pouch. The gifts of a control-centre bot are in its event
          // (its flight carries no gold, D-398); they never change after it ran.
          // v3.3.0: a chick carried by an owl is named itself, not its carrier (SPEC 9.9).
          enclosure: enclosureOf(
            row,
            row.chick_name !== null
              ? owlLabel({ name: row.chick_name, km_flown: row.chick_km ?? 0 })
              : owlName,
          ),
          role: mine ? 'sender' : 'recipient',
          ciphertext: row.ciphertext ? toBase64Url(row.ciphertext) : null,
          // Letters to and from bots are plain text (SPEC 10.1).
          plaintext: row.plaintext,
          // v0.8: up to two pictures of a control-centre bot (IDs for /api/bot-media/:id).
          media: row.media ? (JSON.parse(row.media) as string[]) : [],
          wrap: mine
            ? row.wrap_sender
              ? toBase64Url(row.wrap_sender)
              : null
            : row.wrap_recipient
              ? toBase64Url(row.wrap_recipient)
              : null,
        };
      }),
    };
  });

  /**
   * Read receipts: only yes/no, no time (SPEC 8.4). v0.5: a letter the recipient's device could
   * not verify is reported as unreadable instead – the sender sees that rather than "read".
   */
  const markRead = (me: string, ids: readonly string[], unreadable: boolean): number => {
    let marked = 0;
    const senders = new Set<string>();
    ctx.db.transaction(() => {
      for (const id of ids) {
        const letter = ctx.db.get<{ sender_id: string; bot_event_id: string | null }>(
          "SELECT sender_id, bot_event_id FROM letters WHERE id = ? AND recipient_id = ? AND status = 'delivered' AND read = 0",
          id,
          me,
        );
        if (!letter) continue;
        ctx.db.run(
          'UPDATE letters SET read = 1, unreadable = ? WHERE id = ?',
          unreadable ? 1 : 0,
          id,
        );
        // v0.8: aggregated read counter of a control-centre bot (no personal statistics).
        if (ctx.db.get('SELECT 1 FROM central_bots WHERE id = ?', letter.sender_id))
          countStat(ctx, letter.sender_id, 'read', ctx.now(), letter.bot_event_id);
        senders.add(letter.sender_id);
        marked++;
      }
      for (const sender of senders) {
        ctx.db.run(
          `UPDATE chats SET unread = (SELECT COUNT(*) FROM letters WHERE recipient_id = ? AND sender_id = ?
                                        AND status = 'delivered' AND read = 0 AND recipient_has = 1)
            WHERE owner_id = ? AND peer_id = ?`,
          me,
          sender,
          me,
          sender,
        );
      }
    });
    // v0.8.2: reading tells the sender nothing (not even through a live hint); only a letter the
    // owl "lost" is shown to the sender.
    if (unreadable) for (const sender of senders) ctx.hub.notify(sender, 'chats');
    return marked;
  };

  app.post('/api/letters/read', { preHandler: authenticated }, async (request) => {
    markRead(userOf(request).id, parse(IdList, request.body).ids, false);
    return { ok: true };
  });

  app.post('/api/letters/unreadable', { preHandler: authenticated }, async (request) => {
    const body = parse(UnreadableReport, request.body);
    // v1.0: only a letter that really was unread and addressed to this account leaves a trace –
    // otherwise any account could fill the admin's error log with made-up reports.
    if (markRead(userOf(request).id, body.ids, true) === 0) return { ok: true };
    // v0.8.2: players only read that the owl lost the letter / it got wet; the admin gets the
    // technical reason (without names, IDs or contents).
    logError(
      ctx.db,
      {
        component: 'Briefe (Kryptografie)',
        severity: 'error',
        what: 'Ein Gerät konnte einen empfangenen Brief nicht anzeigen.',
        cause: UNREADABLE_CAUSES[body.reason ?? 'unknown'] ?? UNREADABLE_CAUSES['unknown'] ?? '',
        action: `${UNREADABLE_CONTACT_KEYS.has(body.reason ?? '') ? 'Meist ein Schlüsselwechsel des Absenders oder ein veralteter Kontakt-Tresor; sonst ein Programmfehler.' : 'Mit den Schlüsseln der Kontakte hat das nichts zu tun – meist ein Programmfehler, selten beschädigte Daten.'} Häufen sich die Meldungen, bitte mit Version und Browser melden. Absender und Empfänger sehen nur, dass der Brief verloren bzw. nass geworden ist.`,
      },
      ctx.now(),
    );
    return { ok: true };
  });

  /**
   * v1.1: owls that brought letters the user has not seen arrive yet (SPEC 9.2.6) – the app
   * shows their landing at the first opportunity (open app, start, sign-in, return), not only in
   * the chat. Oldest landing first; the sender's current name only while connected.
   */
  app.get('/api/arrivals', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    const rows = ctx.db.all<{
      id: string;
      sender_id: string;
      kind: string;
      owl_name: string;
      owl_species: string;
      arrives_at: number;
      owl_km: number | null;
      chick_look: number | null;
      carried: number;
    }>(
      `SELECT l.id, l.sender_id, l.kind, l.owl_name, l.owl_species, l.arrives_at, o.km_flown AS owl_km,
              o.chick_look, f.chick_id IS NOT NULL AS carried
         FROM letters l LEFT JOIN flights f ON f.id = l.flight_id LEFT JOIN owls o ON o.id = f.owl_id
        WHERE l.recipient_id = ? AND l.recipient_has = 1 AND l.status = 'delivered' AND l.arrival_seen = 0
        ORDER BY l.arrives_at, l.id LIMIT 50`,
      me,
    );
    return {
      arrivals: rows.map((row) => ({
        id: row.id,
        owl: owlLabel({ name: row.owl_name, km_flown: row.owl_km ?? 0 }),
        species: row.owl_species,
        // v3.3.0: a chick carried by an owl – the owl that landed is the carrier (SPEC 9.9).
        kind: row.kind === 'cover_chick' && row.carried === 1 ? 'cover_owl' : row.kind,
        // v1.5.0: a chick shows its chick look (9.2.6).
        chickLook: row.chick_look === 1 || row.chick_look === 2 ? row.chick_look : 0,
        from:
          findContact(ctx.db, me, row.sender_id) || playerBot(ctx, me, row.sender_id)
            ? (displayName(ctx.db, row.sender_id) ?? null)
            : null,
        arrivesAt: row.arrives_at,
      })),
    };
  });

  app.post('/api/letters/arrival-seen', { preHandler: authenticated }, async (request) => {
    const body = parse(IdList, request.body);
    const me = userOf(request).id;
    for (const id of body.ids)
      ctx.db.run('UPDATE letters SET arrival_seen = 1 WHERE id = ? AND recipient_id = ?', id, me);
    return { ok: true };
  });

  /** Deletes the own copies of all letters of a chat for real (SPEC 8.4). */
  app.delete('/api/chats/:peer', { preHandler: [authenticated, emptyBody] }, async (request) => {
    const peer = parse(Id, (request.params as { peer?: unknown }).peer);
    const me = userOf(request).id;
    ctx.db.transaction(() => {
      if (playerBot(ctx, me, peer, true)) {
        // A bot keeps no copies: the conversation and its summary go entirely (SPEC 8.4).
        ctx.db.run(
          "DELETE FROM letters WHERE ((sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)) AND status != 'in_flight'",
          me,
          peer,
          peer,
          me,
        );
        ctx.db.run(
          'UPDATE chats SET bot_summary = NULL, bot_summarized_until = NULL WHERE owner_id = ? AND peer_id = ?',
          me,
          peer,
        );
        // v0.8: burnt letters no longer wait for an answer of the bot.
        ctx.db.run(
          'DELETE FROM central_bot_inbox WHERE user_id = ? AND letter_id NOT IN (SELECT id FROM letters)',
          me,
        );
      }
      ctx.db.run(
        'UPDATE letters SET sender_has = 0 WHERE sender_id = ? AND recipient_id = ?',
        me,
        peer,
      );
      ctx.db.run(
        // v0.7.2: only letters that have arrived – one still on its way is shown when it lands
        // (before, it arrived invisible but counted as unread).
        "UPDATE letters SET recipient_has = 0 WHERE recipient_id = ? AND sender_id = ? AND status != 'in_flight'",
        me,
        peer,
      );
      ctx.db.run('DELETE FROM letters WHERE sender_has = 0 AND recipient_has = 0');
      ctx.db.run('DELETE FROM chats WHERE owner_id = ? AND peer_id = ?', me, peer);
      // v3.1.0: the draft of this conversation goes with it.
      deleteDraft(ctx, me, peer);
      if (!findContact(ctx.db, me, peer)) {
        ctx.db.run('DELETE FROM vault_entries WHERE owner_id = ? AND contact_id = ?', me, peer);
      }
    });
    ctx.hub.notify(me, 'chats');
    return { ok: true };
  });

  app.get('/api/system-messages', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    // v1.3.2: like a long conversation (SPEC 8.4) – the latest messages, all unseen ones and
    // those with an arrival image still to show; the rest only on request.
    const sequence = ctx.db.all<{ pending: number }>(
      `SELECT (seen = 0 OR (arrival_image IS NOT NULL AND arrival_shown = 0)) AS pending
         FROM system_messages WHERE user_id = ? ORDER BY created_at, rowid`,
      me,
    );
    const firstPending = sequence.findIndex((row) => row.pending === 1);
    const start = windowStart(
      sequence.length,
      firstPending === -1 ? null : firstPending,
      moreParam(request),
    );
    return {
      older: start,
      messages: ctx.db
        .all<{
          id: string;
          type: string;
          params: string;
          created_at: number;
          seen: number;
          arrival_image: string | null;
          arrival_shown: number;
        }>(
          `SELECT id, type, params, created_at, seen, arrival_image, arrival_shown
           FROM system_messages WHERE user_id = ? ORDER BY created_at, rowid LIMIT -1 OFFSET ?`,
          me,
          start,
        )
        .map((row) => ({
          id: row.id,
          type: row.type,
          params: JSON.parse(row.params) as Record<string, string | number>,
          createdAt: row.created_at,
          seen: row.seen === 1,
          arrivalImage: row.arrival_image,
          arrivalShown: row.arrival_shown === 1,
        })),
    };
  });

  /**
   * v0.7.2: own owls back home that the app has not shown yet (overlay, SPEC 8.4, 9.2.6) – v1.4
   * also owls that flew off into freedom (`kind` freedom, shown with their freedom picture).
   */
  app.get('/api/homecomings', { preHandler: authenticated }, async (request) => ({
    homecomings: ctx.db
      .all<{
        id: string;
        owl_name: string;
        species: string;
        letters: number;
        created_at: number;
        kind: 'home' | 'freedom' | 'trade';
      }>(
        'SELECT id, owl_name, species, letters, created_at, kind FROM homecomings WHERE user_id = ? ORDER BY created_at, id',
        userOf(request).id,
      )
      .map((row) => ({
        id: row.id,
        owl: row.owl_name,
        // v3.3.4: a chick from the owl bazaar with its chick look (9.13).
        species: row.species.split(':')[0],
        ...(row.species.includes(':chick:')
          ? { chickLook: Number(row.species.split(':')[2]) }
          : {}),
        letters: row.letters,
        at: row.created_at,
        kind: row.kind,
      })),
  }));

  /** v0.7.2: shown – they go (nothing about homecomings is kept). */
  app.post('/api/homecomings/seen', { preHandler: authenticated }, async (request) => {
    const body = parse(IdList, request.body);
    const me = userOf(request).id;
    for (const id of body.ids)
      ctx.db.run('DELETE FROM homecomings WHERE id = ? AND user_id = ?', id, me);
    return { ok: true };
  });

  /**
   * v0.8: a picture of a control-centre bot – only for a player who has a letter with it
   * (normalised WebP without metadata, SPEC 10.11).
   */
  app.get('/api/bot-media/:id', { preHandler: authenticated }, async (request, reply) => {
    const id = parse(Id, (request.params as { id?: unknown }).id);
    const me = userOf(request).id;
    const visible = ctx.db.get(
      "SELECT 1 FROM letters WHERE recipient_id = ? AND recipient_has = 1 AND status = 'delivered' AND media IS NOT NULL AND instr(media, ?) > 0",
      me,
      `"${id}"`,
    );
    const media = visible
      ? ctx.db.get<{ data: Uint8Array }>('SELECT data FROM central_bot_media WHERE id = ?', id)
      : undefined;
    if (!media) throw new HttpError(404, 'not_found');
    void reply.header('Content-Type', 'image/webp');
    void reply.header('Cache-Control', 'private, max-age=86400');
    return reply.send(Buffer.from(media.data));
  });

  /**
   * v0.8.2: the admin's banners that run right now, in the account's language (SPEC 13). v1.4.2:
   * with `storageFull` – the barrier of free space is reached (the app shows its own banner).
   */
  app.get('/api/banners', { preHandler: authenticated }, async (request) => {
    const now = ctx.now();
    const storageFull = ctx.storage.status(ctx, now).full;
    const english =
      ctx.db.get<{ language: string }>(
        'SELECT language FROM users WHERE id = ?',
        userOf(request).id,
      )?.language === 'en';
    return {
      banners: ctx.db
        .all<{ id: string; text_de: string; text_en: string; ends_at: number }>(
          'SELECT id, text_de, text_en, ends_at FROM banners WHERE starts_at <= ? AND ends_at > ? ORDER BY starts_at',
          now,
          now,
        )
        .map((row) => ({
          id: row.id,
          text: english && row.text_en !== '' ? row.text_en : row.text_de,
          endsAt: row.ends_at,
        })),
      storageFull,
    };
  });

  /** The arrival image of a delivery without a letter has been shown (SPEC 9.2.6). */
  app.post('/api/system-messages/arrival-shown', { preHandler: authenticated }, async (request) => {
    const body = parse(IdList, request.body);
    const me = userOf(request).id;
    for (const id of body.ids) {
      ctx.db.run(
        'UPDATE system_messages SET arrival_shown = 1 WHERE id = ? AND user_id = ?',
        id,
        me,
      );
    }
    return { ok: true };
  });

  app.post(
    '/api/system-messages/seen',
    { preHandler: [authenticated, emptyBody] },
    async (request) => {
      ctx.db.run('UPDATE system_messages SET seen = 1 WHERE user_id = ?', userOf(request).id);
      return { ok: true };
    },
  );
}
