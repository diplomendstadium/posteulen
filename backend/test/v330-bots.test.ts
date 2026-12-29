/**
 * Version 3.3.0: owl gifts of bot events (SPEC 10.8) – several species, chicks carried by owls
 * that carry gold, owls beyond the most own owls, a letter with every owl, letter texts per
 * species and automatic names (each once per event before names repeat), drawn once.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OWL, TIME } from '@posteulen/shared/constants.ts';
import { cargoOf, maxOwnOwls } from '@posteulen/shared/game/owls.ts';
import { normalizeName } from '@posteulen/shared/names.ts';
import { OWL_NAMES_EN_F, OWL_NAMES_EN_M, owlNames } from '@posteulen/shared/names-data.ts';
import { FILTER_PROMPT } from '../src/bots/prompts.ts';
import type { AiClient, AiMessage } from '../src/bots/ai.ts';
import { insertEvent } from '../src/central/admin.ts';
import { GiftDrawer } from '../src/central/gift-draw.ts';
import type { Context } from '../src/context.ts';
import {
  advanceTo,
  BERLIN,
  PARIS,
  panelAgent,
  person,
  testApp,
  type Agent,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

class FakeAi implements AiClient {
  async complete(_key: string, _model: string, messages: readonly AiMessage[]) {
    if (messages[0]?.content === FILTER_PROMPT) return messages[1]?.content ?? '';
    return 'KI-Brief';
  }
  async listModels() {
    return ['gpt-test'];
  }
}

let app: TestApp;
let centre: Agent;

beforeEach(async () => {
  app = await testApp({ aiClient: new FakeAi() });
  centre = await panelAgent(app, 'bots');
});
afterEach(async () => {
  await app.ctx.centralBots.idle();
  await app.close();
});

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
const set = (tag: string) => ({
  de: { first: `${tag} erst`, follow: `${tag} folge` },
  en: { first: `${tag} first`, follow: `${tag} follow` },
});

async function newBot(settings: Record<string, unknown> = {}): Promise<string> {
  const created = await centre.json<{ id: string }>('POST', '/api/bots', { name: 'Kapitän Ahoi' });
  const id = created.body.id;
  const saved = await centre.json('PUT', `/api/bots/${id}/settings`, {
    name: 'Kapitän Ahoi',
    character: 'Ein freundlicher Seefahrer.',
    home: PARIS,
    owlMode: 'loan',
    owlSpecies: 'waldkauz',
    owlName: 'Möwe',
    motivation: 200,
    restHours: 0,
    playerOwls: false,
    ...settings,
  });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  const active = await centre.json('POST', `/api/bots/${id}/state`, { state: 'active' });
  expect(active.status, JSON.stringify(active.body)).toBe(200);
  return id;
}

function plan(botId: string, extra: Record<string, unknown> = {}) {
  return centre.json<{ id: string; code?: string }>('POST', `/api/bots/${botId}/events`, {
    dueAt: app.clock.now + TIME.HOUR,
    move: null,
    letter: { parchment: 'small', owlMode: 'default', texts: TEXTS, media: [] },
    gift: null,
    context: '',
    ...extra,
  });
}

async function planned(botId: string, extra: Record<string, unknown> = {}): Promise<string> {
  const result = await plan(botId, extra);
  expect(result.status, JSON.stringify(result.body)).toBe(200);
  return result.body.id;
}

interface GiftOwl {
  id: string;
  species: string;
  sex: string;
  name: string | null;
  is_chick: number;
  adult_at: number | null;
  created_at: number;
}

function giftOwls(who: Person): GiftOwl[] {
  return app.db.all<GiftOwl>(
    "SELECT id, species, sex, name, is_chick, adult_at, created_at FROM owls WHERE owner_id = ? AND kind = 'own' ORDER BY created_at, id",
    who.id,
  );
}

async function players(count: number): Promise<Person[]> {
  const list: Person[] = [];
  for (let i = 0; i < count; i++) list.push(await person(app, `Spieler${i}`, BERLIN));
  return list;
}

describe('owl gifts of events (v3.3.0, SPEC 10.8)', () => {
  it('several species: every player gets one of them, drawn once and stored with the delivery', async () => {
    const all = await players(6);
    const bot = await newBot();
    const species = ['schneeeule', 'bartkauz', 'zimtwangenkauz'];
    const event = await planned(bot, { gift: { species } });
    await settle(app.clock.now + 10 * TIME.HOUR);
    const deliveries = app.db.all<{ user_id: string; gift_species: string; gift_sex: string }>(
      'SELECT user_id, gift_species, gift_sex FROM central_bot_deliveries WHERE event_id = ?',
      event,
    );
    expect(deliveries).toHaveLength(6);
    for (const player of all) {
      const owls = giftOwls(player);
      expect(owls).toHaveLength(1);
      const delivery = deliveries.find((row) => row.user_id === player.id)!;
      expect(species).toContain(owls[0]!.species);
      expect(owls[0]).toMatchObject({
        species: delivery.gift_species,
        sex: delivery.gift_sex,
        name: null,
        is_chick: 0,
      });
    }
    const view = await centre.json<{ planned: unknown[]; past: { gift: unknown }[] }>(
      'GET',
      `/api/bots/${bot}/events`,
    );
    expect(JSON.stringify(view.body)).toContain(
      '"species":["schneeeule","bartkauz","zimtwangenkauz"]',
    );
  });

  it('every owl gift needs a letter; unknown or doubled species are refused', async () => {
    const bot = await newBot();
    expect(
      (await plan(bot, { letter: null, gift: { species: ['schneeeule'] } })).body,
    ).toMatchObject({ code: 'gift_owl_needs_letter' });
    expect((await plan(bot, { gift: { species: ['schneeeule', 'schneeeule'] } })).status).toBe(400);
    expect((await plan(bot, { gift: { species: ['phoenix'] } })).status).toBe(400);
    expect((await plan(bot, { gift: { species: [] } })).status).toBe(400);
    // The old form with one species still works.
    expect((await plan(bot, { gift: { species: 'schneeeule' } })).status).toBe(200);
  });

  it('owls of events move in even when the aviary is full (and only those)', async () => {
    const [anna] = await players(1);
    for (let i = 0; i < maxOwnOwls(); i++) {
      app.db.run(
        `INSERT INTO owls (id, owner_id, kind, species, sex, name, energy, energy_at, owned_since, created_at)
         VALUES (?, ?, 'own', 'waldkauz', 'm', ?, 100, 0, '2026-11-01', 0)`,
        `annafill${String(i).padStart(14, '0')}`,
        anna!.id,
        `Eule ${i}`,
      );
    }
    const bot = await newBot();
    await planned(bot, { gift: { species: ['moosohreule'], chick: true } });
    await settle(app.clock.now + 10 * TIME.HOUR);
    const owls = giftOwls(anna!);
    expect(owls).toHaveLength(maxOwnOwls() + 1);
    expect(owls.filter((owl) => owl.species === 'moosohreule')).toHaveLength(1);
    expect(
      app.db.all(
        "SELECT type FROM system_messages WHERE user_id = ? AND type LIKE 'bot_owl_gift%'",
        anna!.id,
      ),
    ).toEqual([{ type: 'bot_owl_gift' }]);
  });

  it('a chick grows up 7 days after it arrives and is carried by an owl that carries gold', async () => {
    const [anna] = await players(1);
    // The bot's own owl (Waldkauz) cannot carry gold: refused, also through the default mode.
    const own = await newBot({ owlMode: 'own' });
    expect(cargoOf('waldkauz')).not.toBe('gold');
    expect((await plan(own, { gift: { species: ['milchuhu'], chick: true } })).body).toMatchObject({
      code: 'gift_chick_carrier',
    });
    // With a loan owl for this event it works – the post office picks a species that carries gold.
    await planned(own, {
      letter: { parchment: 'small', owlMode: 'loan', texts: TEXTS, media: [] },
      gift: { species: ['milchuhu'], chick: true },
    });
    await settle(app.clock.now + 10 * TIME.HOUR);
    const letter = app.db.get<{ owl_species: string; flight_id: string }>(
      'SELECT owl_species, flight_id FROM letters WHERE sender_id = ? AND recipient_id = ?',
      own,
      anna!.id,
    )!;
    expect(cargoOf(letter.owl_species)).toBe('gold');
    const [chick] = giftOwls(anna!);
    expect(chick).toMatchObject({ species: 'milchuhu', is_chick: 1, name: null });
    const arrival = app.db.get<{ arrives_at: number }>(
      'SELECT arrives_at FROM central_bot_deliveries WHERE user_id = ?',
      anna!.id,
    )!.arrives_at;
    expect(chick!.adult_at).toBe(chick!.created_at + OWL.CHICK_ADULT_AT_RECIPIENT_DAYS * TIME.DAY);
    expect(Math.abs(chick!.created_at - arrival)).toBeLessThan(TIME.MINUTE);
    const message = app.db.get<{ params: string }>(
      "SELECT params FROM system_messages WHERE user_id = ? AND type = 'bot_owl_gift'",
      anna!.id,
    )!;
    expect(JSON.parse(message.params)).toMatchObject({ species: 'milchuhu', chick: 1, days: 7 });
    advanceTo(app, chick!.adult_at! + TIME.MINUTE);
    expect(
      app.db.get<{ is_chick: number }>('SELECT is_chick FROM owls WHERE id = ?', chick!.id),
    ).toEqual({ is_chick: 0 });
  });

  it('letter texts per species: every player reads the letter of their species', async () => {
    const all = await players(8);
    const bot = await newBot();
    const texts = { schneeeule: set('Schnee'), bartkauz: set('Bart') };
    // Only for 2 or 3 species, one set for each.
    expect(
      (
        await plan(bot, {
          letter: {
            parchment: 'small',
            owlMode: 'default',
            texts: TEXTS,
            media: [],
            speciesTexts: { schneeeule: set('Schnee') },
          },
          gift: { species: ['schneeeule', 'bartkauz'] },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await plan(bot, {
          letter: {
            parchment: 'small',
            owlMode: 'default',
            texts: TEXTS,
            media: [],
            speciesTexts: { schneeeule: set('Schnee') },
          },
          gift: { species: ['schneeeule'] },
        })
      ).status,
    ).toBe(400);
    const empty = { de: { first: '', follow: '' }, en: { first: '', follow: '' } };
    const event = await planned(bot, {
      // The common texts are not used and may stay empty.
      letter: {
        parchment: 'small',
        owlMode: 'default',
        texts: empty,
        media: [],
        speciesTexts: texts,
      },
      gift: { species: ['schneeeule', 'bartkauz'] },
    });
    await settle(app.clock.now + 10 * TIME.HOUR);
    for (const player of all) {
      const [owl] = giftOwls(player);
      const letter = app.db.get<{ plaintext: string }>(
        'SELECT plaintext FROM letters WHERE sender_id = ? AND recipient_id = ?',
        bot,
        player.id,
      )!;
      expect(letter.plaintext).toBe(owl!.species === 'schneeeule' ? 'Schnee erst' : 'Bart erst');
    }
    // Editing the texts after the event ran changes unread letters per species – the owls stay.
    const before = app.db.all('SELECT user_id, gift_species, gift_sex FROM central_bot_deliveries');
    const panel = await import('../src/central/event-changes.ts');
    app.db.transaction(() =>
      panel.editStartedEvent(
        app.ctx,
        app.db.get('SELECT * FROM central_bots WHERE id = ?', bot)!,
        event,
        {
          letter: {
            texts: empty,
            media: [],
            speciesTexts: { schneeeule: set('Eis'), bartkauz: set('Wald') },
          },
          context: '',
        },
        app.clock.now,
        () => undefined,
      ),
    );
    expect(
      app.db.all('SELECT user_id, gift_species, gift_sex FROM central_bot_deliveries'),
    ).toEqual(before);
    for (const player of all) {
      const [owl] = giftOwls(player);
      const letter = app.db.get<{ plaintext: string }>(
        'SELECT plaintext FROM letters WHERE sender_id = ? AND recipient_id = ?',
        bot,
        player.id,
      )!;
      expect(letter.plaintext).toBe(owl!.species === 'schneeeule' ? 'Eis erst' : 'Wald erst');
    }
  });

  it('automatic names: owls arrive named, from the standard list for sex and language', async () => {
    const all = await players(4);
    app.db.run('UPDATE users SET language = ? WHERE id = ?', 'en', all[0]!.id);
    const bot = await newBot();
    await planned(bot, { gift: { species: ['schneeeule'], naming: 'standard' } });
    await settle(app.clock.now + 10 * TIME.HOUR);
    const names = new Set<string>();
    for (const [index, player] of all.entries()) {
      const [owl] = giftOwls(player);
      expect(owl!.name).not.toBeNull();
      const language = index === 0 ? 'en' : 'de';
      expect(owlNames(language, owl!.sex as 'f' | 'm')).toContain(owl!.name);
      names.add(normalizeName(owl!.name!));
      const message = app.db.get<{ params: string }>(
        "SELECT params FROM system_messages WHERE user_id = ? AND type = 'bot_owl_gift'",
        player.id,
      )!;
      expect(JSON.parse(message.params)).toMatchObject({ owl: owl!.name });
    }
    // Every name once in the event.
    expect(names.size).toBe(4);
    // The letter names the owl that came with it.
    const shown = await all[1]!.agent.json<{ letters: { enclosure?: unknown }[] }>(
      'GET',
      `/api/chats/${bot}/letters`,
    );
    const [owl] = giftOwls(all[1]!);
    expect(shown.body.letters[0]!.enclosure).toEqual({ species: 'schneeeule', name: owl!.name });
    // A named owl is not asked for a name: renaming follows the usual rules.
    const list = await all[1]!.agent.json<{ owls: { id: string; name: string | null }[] }>(
      'GET',
      '/api/owls',
    );
    expect(list.body.owls.find((item) => item.id === owl!.id)?.name).toBe(owl!.name);
    expect(OWL_NAMES_EN_F.length + OWL_NAMES_EN_M.length).toBeGreaterThan(4);
  });

  it('own list of names: checked, trimmed, every name once; the owls carry those names', async () => {
    const all = await players(5);
    const bot = await newBot();
    expect(
      (
        await plan(bot, {
          gift: { species: ['schneeeule'], naming: 'event', names: { m: ['Kim'], f: [] } },
        })
      ).body,
    ).toMatchObject({ code: 'gift_names_missing' });
    expect(
      (
        await plan(bot, {
          gift: { species: ['schneeeule'], naming: 'event', names: { m: ['K!m'], f: ['Ida'] } },
        })
      ).body,
    ).toMatchObject({ code: 'gift_name_invalid' });
    const event = await planned(bot, {
      gift: {
        species: ['schneeeule', 'moosohreule'],
        chick: true,
        naming: 'event',
        names: { m: ['  Kim ', '', 'kim', 'Ole'], f: ['Kim', 'Ida', 'Ida'] },
      },
    });
    const stored = app.db.get<{ gift_owls: string }>(
      'SELECT gift_owls FROM central_bot_events WHERE id = ?',
      event,
    )!;
    expect(JSON.parse(stored.gift_owls)).toMatchObject({
      naming: 'event',
      names: { m: ['Kim', 'Ole'], f: ['Kim', 'Ida'] },
    });
    await settle(app.clock.now + 10 * TIME.HOUR);
    const owls = all.map((player) => giftOwls(player)[0]!);
    for (const owl of owls) {
      expect(owl.is_chick).toBe(1);
      expect((owl.sex === 'm' ? ['Kim', 'Ole'] : ['Kim', 'Ida']).includes(owl.name!)).toBe(true);
    }
    // Three different names exist: with 5 players at most two repeat, and "Kim" counts once
    // for both lists.
    const counts = new Map<string, number>();
    for (const owl of owls) counts.set(owl.name!, (counts.get(owl.name!) ?? 0) + 1);
    expect(counts.size).toBeGreaterThanOrEqual(2);
  });

  it('the drawing gives every name once before names repeat, across lists (property)', async () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const ctx = { ...app.ctx, random } as Context;
    const [anna] = await players(1);
    const gift = {
      species: ['schneeeule', 'bartkauz'],
      chick: false,
      naming: 'event' as const,
      names: { m: ['Kim', 'Ole', 'Max'], f: ['Kim', 'Ida'] },
    };
    const drawer = new GiftDrawer(ctx, gift);
    const uses = new Map<string, number>();
    for (let i = 0; i < 60; i++) {
      const draw = drawer.draw(anna!.id);
      const list = gift.names[draw.sex];
      const least = Math.min(...list.map((name) => uses.get(name) ?? 0));
      // The name chosen is always one of the names of its list used least so far.
      expect(uses.get(draw.name!) ?? 0).toBe(least);
      expect(gift.species).toContain(draw.species);
      drawer.keep(draw);
      uses.set(draw.name!, (uses.get(draw.name!) ?? 0) + 1);
    }
    // Without automatic naming: no name.
    expect(
      new GiftDrawer(ctx, { ...gift, naming: 'recipient', names: null }).draw(anna!.id).name,
    ).toBeNull();
  });

  it('events from before v3.3.0 still run: one species, adult, the recipient names it', async () => {
    const [anna] = await players(1);
    const bot = await newBot();
    const event = await planned(bot);
    app.db.run(
      "UPDATE central_bot_events SET gift_species = 'schneeeule', gift_owls = NULL WHERE id = ?",
      event,
    );
    await settle(app.clock.now + 10 * TIME.HOUR);
    expect(giftOwls(anna!)).toMatchObject([{ species: 'schneeeule', is_chick: 0, name: null }]);
    // Archived events of an old export may have an owl without a letter.
    expect(() =>
      app.db.transaction(() =>
        insertEvent(
          app.ctx,
          bot,
          {
            dueAt: app.clock.now - TIME.DAY,
            move: null,
            letter: null,
            gift: { species: 'milchuhu' },
            context: '',
          },
          app.clock.now,
          { state: 'archived' },
        ),
      ),
    ).not.toThrow();
  });

  it('export and import keep species, chick, naming, names and texts per species', async () => {
    const bot = await newBot();
    const gift = {
      species: ['schneeeule', 'bartkauz'],
      chick: true,
      naming: 'event',
      names: { m: ['Kim'], f: ['Ida'] },
    };
    const speciesTexts = { schneeeule: set('Schnee'), bartkauz: set('Bart') };
    const event = await planned(bot, {
      dueAt: app.clock.now + 5 * TIME.DAY,
      letter: { parchment: 'small', owlMode: 'default', texts: TEXTS, media: [], speciesTexts },
      gift,
    });
    const before = app.db.get(
      'SELECT gift_species, gift_owls, species_texts FROM central_bot_events WHERE id = ?',
      event,
    );
    const exported = await centre.request('POST', '/api/export', {});
    await centre.json('POST', `/api/bots/${bot}/delete`, { name: 'Kapitän Ahoi' });
    const imported = await centre.raw('/api/import', 'application/zip', exported.rawPayload);
    expect(imported.statusCode, imported.payload).toBe(200);
    expect(
      app.db.get(
        'SELECT gift_species, gift_owls, species_texts FROM central_bot_events WHERE id = ?',
        event,
      ),
    ).toEqual(before);
  });
});
