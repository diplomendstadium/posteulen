/**
 * Version 1.5.2: events of the control centre can be edited and deleted after they ran (SPEC
 * 10.8, 10.10, 10.12), the note on gifts names a gift in the last two weeks (SPEC 9.1.5), and
 * every letter shows what came with it (SPEC 8.4).
 */
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIME } from '@posteulen/shared/constants.ts';
import * as client from '@posteulen/shared/crypto/opaque-client.ts';
import { setInitialAdminPassword } from '../src/admin/admin-auth.ts';
import { storeApiKey, type AiClient, type AiMessage } from '../src/bots/ai.ts';
import { FILTER_PROMPT } from '../src/bots/prompts.ts';
import { openDatabase } from '../src/db/database.ts';
import { loadMigrations, migrate } from '../src/db/migrate.ts';
import { utcDay } from '../src/security/ids.ts';
import { tempDir } from './helpers.ts';
import {
  Agent,
  BERLIN,
  BOTS_ORIGIN,
  advanceTo,
  buyOwl,
  couple,
  HAMBURG,
  PARIS,
  person,
  setGold,
  testApp,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

class FakeAi implements AiClient {
  calls: { messages: readonly AiMessage[] }[] = [];
  answers: (string | Error)[] = [];
  async complete(_key: string, _model: string, messages: readonly AiMessage[]) {
    if (messages[0]?.content === FILTER_PROMPT) return messages[1]?.content ?? '';
    this.calls.push({ messages });
    const next = this.answers.shift() ?? 'KI-Brief: Danke für deine Zeilen!';
    if (next instanceof Error) throw next;
    return next;
  }
  async listModels() {
    return ['gpt-test'];
  }
}

let app: TestApp;
let ai: FakeAi;
let centre: Agent;
let password: string;

async function settle(at: number): Promise<void> {
  const step = 10 * TIME.MINUTE;
  for (let t = Math.min(app.clock.now + step, at); ; t = Math.min(t + step, at)) {
    for (let i = 0; i < 3; i++) {
      advanceTo(app, t);
      await app.ctx.centralBots.idle();
    }
    if (t >= at) break;
  }
  app.panelDb.run('UPDATE bots_admin_sessions SET last_used_at = ?', app.clock.now);
}

const TEXTS = {
  de: { first: 'Hallo, ich bin neu hier!', follow: 'Hallo wieder!' },
  en: { first: 'Hello, I am new here!', follow: 'Hello again!' },
};

async function newBot(settings: Partial<Record<string, unknown>> = {}): Promise<string> {
  const created = await centre.json<{ id: string }>('POST', '/api/bots', { name: 'Kapitän Ahoi' });
  const id = created.body.id;
  const saved = await centre.json('PUT', `/api/bots/${id}/settings`, {
    name: 'Kapitän Ahoi',
    character: 'Ein freundlicher Seefahrer.',
    home: PARIS,
    owlMode: 'own',
    owlSpecies: 'waldkauz',
    owlName: 'Möwe',
    motivation: 200,
    restHours: 24,
    playerOwls: false,
    ...settings,
  });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  expect((await centre.json('POST', `/api/bots/${id}/state`, { state: 'active' })).status).toBe(
    200,
  );
  return id;
}

async function plan(
  botId: string,
  dueAt: number,
  extra: Partial<Record<string, unknown>> = {},
): Promise<string> {
  const result = await centre.json<{ id: string }>('POST', `/api/bots/${botId}/events`, {
    dueAt,
    move: null,
    letter: { parchment: 'small', owlMode: 'default', texts: TEXTS, media: [] },
    gift: null,
    context: 'Er ist auf großer Fahrt.',
    ...extra,
  });
  expect(result.status, JSON.stringify(result.body)).toBe(200);
  return result.body.id;
}

function letters(from: string, to: string) {
  return app.db.all<{ id: string; plaintext: string; status: string; read: number }>(
    'SELECT id, plaintext, status, read FROM letters WHERE sender_id = ? AND recipient_id = ? ORDER BY sent_at, id',
    from,
    to,
  );
}

/** A fresh login of the control centre for one purpose (SPEC 10.10). */
async function reauthToken(purpose: string, secret = password): Promise<string | null> {
  await client.ready();
  const start = client.startLogin(secret);
  const first = await centre.json<{ attemptId: string; loginResponse: string }>(
    'POST',
    '/api/reauth/start',
    { startLoginRequest: start.request, purpose },
  );
  const result = client.finishLogin(secret, start.state, first.body.loginResponse);
  if (!result) return null;
  const finish = await centre.json<{ token: string }>('POST', '/api/reauth/finish', {
    attemptId: first.body.attemptId,
    finishLoginRequest: result.finishRequest,
  });
  return finish.status === 200 ? finish.body.token : null;
}

/** Anna answers with the bot owl resting at her place. */
async function reply(who: Person, botId: string, text: string): Promise<void> {
  const owls = await who.agent.json<{ guests: { id: string }[] }>('GET', '/api/owls');
  const sent = await who.agent.json('POST', '/api/bot-letters/send', {
    botId,
    owlId: `guest:${owls.body.guests[0]!.id}`,
    parchment: 'small',
    text,
  });
  expect(sent.status, JSON.stringify(sent.body)).toBe(200);
}

beforeEach(async () => {
  ai = new FakeAi();
  app = await testApp({ aiClient: ai });
  password = await setInitialAdminPassword(
    app.panelDb,
    app.secrets.opaqueServerSetup,
    'bots_admin',
  );
  centre = new Agent(app.botsApi, BOTS_ORIGIN);
  await client.ready();
  const start = client.startLogin(password);
  const first = await centre.json<{ attemptId: string; loginResponse: string }>(
    'POST',
    '/api/login/start',
    { startLoginRequest: start.request },
  );
  const result = client.finishLogin(password, start.state, first.body.loginResponse)!;
  await centre.json('POST', '/api/login/finish', {
    attemptId: first.body.attemptId,
    finishLoginRequest: result.finishRequest,
  });
  app.panelDb.run('UPDATE bots_admin SET must_change_password = 0');
});
afterEach(async () => {
  await app.ctx.centralBots.idle();
  await app.close();
});

describe('editing an event that ran (SPEC 10.8)', () => {
  it('changes only unread letters; time, gift and owl stay; a planned event keeps its form', async () => {
    const anna = await person(app, 'Anna', BERLIN);
    const ben = await person(app, 'Ben', HAMBURG, 'en');
    const bot = await newBot({ owlMode: 'loan', restHours: 0 });
    const event = await plan(bot, app.clock.now + TIME.HOUR);
    const later = await plan(bot, app.clock.now + 30 * TIME.DAY);
    await settle(app.clock.now + 8 * TIME.HOUR);
    expect(letters(bot, anna.id)).toMatchObject([{ status: 'delivered', read: 0 }]);
    app.db.run('UPDATE letters SET read = 1 WHERE recipient_id = ?', anna.id);
    // The whole form only for planned events, the content only for events that ran.
    const full = {
      dueAt: app.clock.now + TIME.DAY,
      move: null,
      letter: { parchment: 'small', owlMode: 'default', texts: TEXTS, media: [] },
      gift: null,
      context: '',
    };
    expect((await centre.json('PUT', `/api/bots/${bot}/events/${event}`, full)).body).toMatchObject(
      { code: 'event_started' },
    );
    const texts = {
      de: { first: 'Neu: Hallo!', follow: 'Neu: wieder da!' },
      en: { first: 'New: hello!', follow: 'New: back again!' },
    };
    expect(
      (
        await centre.json('PUT', `/api/bots/${bot}/events/${later}/content`, {
          token: await reauthToken('event_edit'),
          letter: { texts, media: [] },
          context: '',
        })
      ).body,
    ).toMatchObject({ code: 'event_planned' });
    // Without a letter the event keeps its letter (and a gift cannot be added).
    expect(
      (
        await centre.json('PUT', `/api/bots/${bot}/events/${event}/content`, {
          token: await reauthToken('event_edit'),
          letter: null,
          context: '',
        })
      ).status,
    ).toBe(400);
    const edited = await centre.json('PUT', `/api/bots/${bot}/events/${event}/content`, {
      token: await reauthToken('event_edit'),
      letter: { texts, media: [] },
      context: 'Neuer Kontext.',
    });
    expect(edited.body).toEqual({ changed: 1, rewriting: 0 });
    // Anna had read hers – unchanged; Ben gets the new English first letter.
    expect(letters(bot, anna.id)[0]!.plaintext).toBe('Hallo, ich bin neu hier!');
    expect(letters(bot, ben.id)[0]!.plaintext).toBe('New: hello!');
    const row = app.db.get<{ due_at: number; context: string; text_first_de: string }>(
      'SELECT due_at, context, text_first_de FROM central_bot_events WHERE id = ?',
      event,
    );
    expect(row).toMatchObject({ context: 'Neuer Kontext.', text_first_de: 'Neu: Hallo!' });
  });

  it('a personalised letter is personalised again; without AI it gets the new text and the reply waits again', async () => {
    const anna = await person(app, 'Anna', BERLIN);
    const bot = await newBot();
    await plan(bot, app.clock.now + TIME.HOUR);
    const second = await plan(bot, app.clock.now + 2 * TIME.HOUR);
    await settle(app.clock.now + 6 * TIME.HOUR);
    await reply(anna, bot, 'Hallo Kapitän, wie ist das Meer?');
    await storeApiKey(app.ctx, 'sk-test-0000000000000000', app.clock.now);
    await settle(app.clock.now + 12 * TIME.HOUR);
    expect(letters(bot, anna.id)[1]).toMatchObject({
      plaintext: 'KI-Brief: Danke für deine Zeilen!',
      read: 0,
    });
    const texts = {
      de: { first: 'Erster', follow: 'Das Meer ist heute grün.' },
      en: { first: 'First', follow: 'The sea is green today.' },
    };
    ai.answers = ['KI-Brief: Grünes Meer, liebe Grüße!'];
    const edited = await centre.json('PUT', `/api/bots/${bot}/events/${second}/content`, {
      token: await reauthToken('event_edit'),
      letter: { texts, media: [] },
      context: '',
    });
    expect(edited.body).toEqual({ changed: 0, rewriting: 1 });
    await app.ctx.centralBots.idle();
    expect(letters(bot, anna.id)[1]!.plaintext).toBe('KI-Brief: Grünes Meer, liebe Grüße!');
    const asked = JSON.stringify(ai.calls.at(-1)!.messages);
    expect(asked).toContain('Das Meer ist heute grün.');
    expect(asked).toContain('wie ist das Meer');
    // The letter being rewritten is not part of its own history.
    expect(asked).not.toContain('Danke für deine Zeilen');
    expect(app.db.all('SELECT state FROM central_bot_inbox')).toEqual([{ state: 'answered' }]);
    // Again, now the AI fails: the new text without reaction, Anna's letter waits again.
    ai.answers = [new Error('kaputt')];
    texts.de.follow = 'Das Meer ist heute blau.';
    await centre.json('PUT', `/api/bots/${bot}/events/${second}/content`, {
      token: await reauthToken('event_edit'),
      letter: { texts, media: [] },
      context: '',
    });
    await app.ctx.centralBots.idle();
    expect(letters(bot, anna.id)[1]!.plaintext).toBe('Das Meer ist heute blau.');
    expect(app.db.all('SELECT state, answered_by FROM central_bot_inbox')).toEqual([
      { state: 'arrived', answered_by: null },
    ]);
    // A letter read in the meantime stays as it is.
    app.db.run('UPDATE letters SET read = 1 WHERE recipient_id = ?', anna.id);
    texts.de.follow = 'Ganz anders.';
    expect(
      (
        await centre.json('PUT', `/api/bots/${bot}/events/${second}/content`, {
          token: await reauthToken('event_edit'),
          letter: { texts, media: [] },
          context: '',
        })
      ).body,
    ).toEqual({ changed: 0, rewriting: 0 });
    expect(letters(bot, anna.id)[1]!.plaintext).toBe('Das Meer ist heute blau.');
  });
});

describe('deleting an event that ran (SPEC 10.10)', () => {
  it('needs a fresh login; letters, replies and owls on their way vanish, gifts that arrived stay', async () => {
    const anna = await person(app, 'Anna', BERLIN);
    setGold(app, anna, 30);
    const bot = await newBot({ restHours: 24 });
    const event = await plan(bot, app.clock.now + TIME.HOUR, { gift: { gold: 25 } });
    await settle(app.clock.now + 6 * TIME.HOUR);
    // Anna got 2.5 gold and answers with the resting owl; Bea joins later and is not affected.
    expect(app.db.get<{ gold: number }>('SELECT gold FROM users WHERE id = ?', anna.id)?.gold).toBe(
      55,
    );
    await reply(anna, bot, 'Danke für das Gold!');
    expect(letters(anna.id, bot)).toMatchObject([{ status: 'in_flight' }]);
    expect(
      (
        await centre.json('POST', `/api/bots/${bot}/events/${event}/purge`, {
          token: 'x'.repeat(22),
        })
      ).body,
    ).toMatchObject({ code: 'reauth_required' });
    // A token for another purpose does not count; a wrong password gets none.
    const other = await reauthToken('two_factor');
    expect(
      (await centre.json('POST', `/api/bots/${bot}/events/${event}/purge`, { token: other })).body,
    ).toMatchObject({ code: 'reauth_required' });
    expect(await reauthToken('event_delete', 'falsches Passwort!!')).toBeNull();
    const token = await reauthToken('event_delete');
    const purged = await centre.json('POST', `/api/bots/${bot}/events/${event}/purge`, { token });
    expect(purged.body).toEqual({ letters: 1, replies: 1 });
    // The token is used up.
    expect(
      (await centre.json('POST', `/api/bots/${bot}/events/${event}/purge`, { token })).status,
    ).toBe(403);
    expect(letters(bot, anna.id)).toEqual([]);
    expect(letters(anna.id, bot)).toEqual([]);
    expect(app.db.get('SELECT 1 FROM central_bot_events WHERE id = ?', event)).toBeUndefined();
    expect(
      app.db.get("SELECT 1 FROM flights WHERE holder_id = ? AND state = 'active'", bot),
    ).toBeUndefined();
    expect(
      app.db.get('SELECT 1 FROM chats WHERE owner_id = ? AND peer_id = ?', anna.id, bot),
    ).toBeUndefined();
    expect(
      app.db.get<{ known: number; first_started: number }>(
        'SELECT known, first_started FROM central_bot_players WHERE user_id = ?',
        anna.id,
      ),
    ).toEqual({ known: 0, first_started: 0 });
    // The gold stays, with its booking.
    expect(app.db.get<{ gold: number }>('SELECT gold FROM users WHERE id = ?', anna.id)?.gold).toBe(
      55,
    );
    const contacts = await anna.agent.json<{ bots?: unknown[] }>('GET', '/api/sync');
    expect(JSON.stringify(contacts.body)).not.toContain('Kapitän Ahoi');
  });

  it('a bot owl still on its way vanishes with its gift; answers to the deleted letter wait again', async () => {
    const anna = await person(app, 'Anna', BERLIN);
    const bot = await newBot();
    const first = await plan(bot, app.clock.now + TIME.HOUR);
    const second = await plan(bot, app.clock.now + 2 * TIME.HOUR, {
      gift: { species: 'milchuhu' },
    });
    await settle(app.clock.now + 6 * TIME.HOUR);
    await reply(anna, bot, 'Hallo Kapitän, wie ist das Meer?');
    await storeApiKey(app.ctx, 'sk-test-0000000000000000', app.clock.now);
    // The second letter starts (personalised) but has not arrived yet.
    for (let step = 0; step < 48 && letters(bot, anna.id).length < 2; step++)
      await settle(app.clock.now + 30 * TIME.MINUTE);
    const flying = letters(bot, anna.id);
    expect(flying).toHaveLength(2);
    expect(flying[1]!.status).toBe('in_flight');
    const token = await reauthToken('event_delete');
    expect(
      (await centre.json('POST', `/api/bots/${bot}/events/${second}/purge`, { token })).body,
    ).toEqual({ letters: 1, replies: 0 });
    // Anna's letter (a reply to the first event) stays and waits for an answer again.
    expect(letters(bot, anna.id)).toHaveLength(1);
    expect(letters(anna.id, bot)).toHaveLength(1);
    expect(app.db.all('SELECT state FROM central_bot_inbox')).toEqual([{ state: 'arrived' }]);
    await settle(app.clock.now + 3 * TIME.DAY);
    expect(
      app.db.get("SELECT 1 FROM owls WHERE owner_id = ? AND species = 'milchuhu'", anna.id),
    ).toBe(undefined);
    // Deleting the first event takes Anna's reply with it.
    const again = await reauthToken('event_delete');
    const purged = await centre.json('POST', `/api/bots/${bot}/events/${first}/purge`, {
      token: again,
    });
    expect(purged.body).toMatchObject({ replies: 1 });
    expect(letters(anna.id, bot)).toEqual([]);
    expect(app.db.all('SELECT * FROM central_bot_inbox')).toEqual([]);
  });

  it('a planned event still goes without a password', async () => {
    const bot = await newBot();
    const event = await plan(bot, app.clock.now + TIME.DAY);
    expect((await centre.json('DELETE', `/api/bots/${bot}/events/${event}`)).status).toBe(200);
  });
});

describe('what came with a letter (SPEC 8.4)', () => {
  it('pouch gifts and owls of a bot are named on the letter', async () => {
    const anna = await person(app, 'Anna', BERLIN);
    const bot = await newBot({ owlMode: 'loan', restHours: 0 });
    await plan(bot, app.clock.now + TIME.HOUR, { gift: { biscuits: 3 } });
    await plan(bot, app.clock.now + 2 * TIME.HOUR, { gift: { species: 'schneeeule' } });
    await plan(bot, app.clock.now + 3 * TIME.HOUR);
    await settle(app.clock.now + 9 * TIME.HOUR);
    const shown = await anna.agent.json<{ letters: { kind: string; enclosure: unknown }[] }>(
      'GET',
      `/api/chats/${bot}/letters`,
    );
    expect(shown.body.letters.map((letter) => letter.enclosure)).toEqual([
      { bag: 'biscuits', count: 3 },
      // The owl of a bot has no name yet – the carrier's name would be wrong.
      { species: 'schneeeule' },
      null,
    ]);
  });
});

describe('the note on gifts (SPEC 9.1.5)', () => {
  it('names the moment a player who gave something may give again', async () => {
    const carla = await person(app, 'Carla');
    const dora = await person(app, 'Dora', HAMBURG);
    await couple(carla, dora);
    setGold(app, carla, 500);
    const owl = await buyOwl(app, carla, 'bartkauz');
    const profile = async () =>
      (
        await carla.agent.json<{ profile: { canGift: boolean; giftAgainAt: number | null } }>(
          'GET',
          '/api/sync',
        )
      ).body.profile;
    expect(await profile()).toMatchObject({ canGift: true, giftAgainAt: null });
    const today = utcDay(app.clock.now);
    // The test set-up keeps gifts open (temporary trigger) – not here.
    app.db.exec('DROP TRIGGER temp.test_gifts_open');
    app.db.run('UPDATE users SET last_gift_day = ? WHERE id = ?', today, carla.id);
    expect(await profile()).toMatchObject({
      canGift: false,
      giftAgainAt: Date.parse(`${today}T00:00:00Z`) + 14 * TIME.DAY,
    });
    const gold = await carla.agent.json('POST', '/api/gold/prepare', {
      recipient: dora.id,
      amount: 1,
      owlId: owl,
      withCover: false,
    });
    expect(gold.status).toBe(403);
    expect(gold.body).toMatchObject({ code: 'gift_recent' });
    // Other reasons keep the general sentence (no moment).
    app.db.run('UPDATE users SET last_gift_day = NULL WHERE id = ?', carla.id);
    app.db.run('DELETE FROM activity_days WHERE user_id = ?', carla.id);
    expect(await profile()).toMatchObject({ canGift: false, giftAgainAt: null });
  });
});

describe('migration 0031 (v1.5.2)', () => {
  it('keeps the deliveries of bots: no language yet, nothing to rewrite', () => {
    const db = openDatabase(path.join(tempDir(), 'db.sqlite'));
    const migrations = loadMigrations();
    migrate(db, migrations.slice(0, 30));
    db.run('PRAGMA foreign_keys = OFF');
    db.run(
      `INSERT INTO central_bot_deliveries (id, bot_id, event_id, user_id, state, not_before, variant, letter_id, personalized, created_at)
       VALUES ('d', 'b', 'e', 'u', 'started', 1, 'follow', 'l', 1, 1)`,
    );
    db.run('PRAGMA foreign_keys = ON');
    expect(migrate(db, migrations.slice(0, 31))).toEqual([31]);
    expect(
      db.get('SELECT state, variant, personalized, language, rewrite FROM central_bot_deliveries'),
    ).toEqual({ state: 'started', variant: 'follow', personalized: 1, language: null, rewrite: 0 });
    db.close();
  });
});
