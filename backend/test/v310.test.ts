/**
 * Version 3.1.0: letter drafts on the server (SPEC 8.4) – one opaque blob per account and chat,
 * only for someone one can write to, gone with the chat, the account or after a year; an owl
 * that falls ill shows itself with its picture (SPEC 8.13, 9.8); and the translation of a single
 * event text in the control centre (SPEC 10.8).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DRAFT, LETTER, TIME } from '@posteulen/shared/constants.ts';
import * as client from '@posteulen/shared/crypto/opaque-client.ts';
import { setInitialAdminPassword } from '../src/admin/admin-auth.ts';
import { storeApiKey, type AiClient, type AiMessage } from '../src/bots/ai.ts';
import { FILTER_PROMPT } from '../src/bots/prompts.ts';
import { admit } from '../src/rescue/service.ts';
import { purgeOldLetters } from '../src/letters/retention.ts';
import {
  Agent,
  BOTS_ORIGIN,
  buyOwl,
  couple,
  person,
  setGold,
  testApp,
  withoutBots,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

class FakeAi implements AiClient {
  calls: (readonly AiMessage[])[] = [];
  fail = false;
  async complete(_key: string, _model: string, messages: readonly AiMessage[]) {
    if (messages[0]?.content === FILTER_PROMPT) return messages[1]?.content ?? '';
    this.calls.push(messages);
    if (this.fail) throw new Error('down');
    return 'Hello, I am new here!';
  }
  async listModels() {
    return ['gpt-test'];
  }
}

let app: TestApp;
let ai: FakeAi;
let anna: Person;
let ben: Person;

beforeEach(async () => {
  ai = new FakeAi();
  app = await testApp({ aiClient: ai });
  anna = await person(app, 'Anna');
  ben = await person(app, 'Ben');
  withoutBots(app);
});

afterEach(async () => {
  await app.ctx.centralBots.idle();
  await app.close();
});

const BLOB = 'A'.repeat(5500);

describe('letter drafts (SPEC 8.4)', () => {
  it('one per chat, replaced by every new one, readable only by its writer', async () => {
    await couple(anna, ben);
    const empty = await anna.agent.json('GET', `/api/drafts/${ben.id}`);
    expect(empty.body).toEqual({ draft: null });
    const saved = await anna.agent.json<{ savedAt: number }>('PUT', `/api/drafts/${ben.id}`, {
      blob: BLOB,
    });
    expect(saved.status).toBe(200);
    expect(saved.body.savedAt).toBe(app.clock.now);
    await anna.agent.json('PUT', `/api/drafts/${ben.id}`, { blob: 'B'.repeat(5500) });
    const read = await anna.agent.json<{ draft: { blob: string; savedAt: number } }>(
      'GET',
      `/api/drafts/${ben.id}`,
    );
    expect(read.body.draft.blob).toBe('B'.repeat(5500));
    expect(app.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM letter_drafts')?.n).toBe(1);
    // Ben sees nothing of it – not even for the same pair the other way round.
    expect((await ben.agent.json('GET', `/api/drafts/${anna.id}`)).body).toEqual({ draft: null });
    expect((await anna.agent.json('DELETE', `/api/drafts/${ben.id}`)).body).toEqual({ ok: true });
    expect((await anna.agent.json('GET', `/api/drafts/${ben.id}`)).body).toEqual({ draft: null });
  });

  it('only for someone one can write to, only opaque text of limited size', async () => {
    const stranger = 'S'.repeat(22);
    expect((await anna.agent.json('PUT', `/api/drafts/${ben.id}`, { blob: BLOB })).status).toBe(
      404,
    );
    expect((await anna.agent.json('PUT', `/api/drafts/${stranger}`, { blob: BLOB })).status).toBe(
      404,
    );
    expect((await anna.agent.json('GET', '/api/drafts/not-an-id')).status).toBe(400);
    await couple(anna, ben);
    for (const blob of ['', 'Klartext mit Leerzeichen', 'x'.repeat(DRAFT.MAX_BLOB_CHARS + 1)]) {
      expect((await anna.agent.json('PUT', `/api/drafts/${ben.id}`, { blob })).status).toBe(400);
    }
    expect(
      (await anna.agent.json('PUT', `/api/drafts/${ben.id}`, { blob: BLOB, text: 'x' })).status,
    ).toBe(400);
    expect(app.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM letter_drafts')?.n).toBe(0);
    // The largest draft fits (a long letter full of emoji).
    const largest = 'x'.repeat(DRAFT.MAX_BLOB_CHARS);
    expect((await anna.agent.json('PUT', `/api/drafts/${ben.id}`, { blob: largest })).status).toBe(
      200,
    );
  });

  it('gone with the chat, with the account, and after a year untouched', async () => {
    await couple(anna, ben);
    await anna.agent.json('PUT', `/api/drafts/${ben.id}`, { blob: BLOB });
    await ben.agent.json('PUT', `/api/drafts/${anna.id}`, { blob: BLOB });
    // A year untouched.
    purgeOldLetters(app.ctx, app.clock.now + LETTER.RETENTION_MAX_DAYS * TIME.DAY - 1);
    expect(app.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM letter_drafts')?.n).toBe(2);
    purgeOldLetters(app.ctx, app.clock.now + LETTER.RETENTION_MAX_DAYS * TIME.DAY + 1, anna.id);
    expect(app.db.all('SELECT owner_id FROM letter_drafts')).toEqual([{ owner_id: ben.id }]);
    // With the account (the table follows the user row).
    app.db.run('DELETE FROM users WHERE id = ?', ben.id);
    expect(app.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM letter_drafts')?.n).toBe(0);
  });

  it('gone when the chat is deleted', async () => {
    await couple(anna, ben);
    await anna.agent.json('PUT', `/api/drafts/${ben.id}`, { blob: BLOB });
    app.db.run(
      "INSERT OR IGNORE INTO chats (owner_id, peer_id, peer_kind, last_activity_at) VALUES (?, ?, 'user', ?)",
      anna.id,
      ben.id,
      app.clock.now,
    );
    const deleted = await anna.agent.json('DELETE', `/api/chats/${ben.id}`);
    expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
    expect((await anna.agent.json('GET', `/api/drafts/${ben.id}`)).body).toEqual({ draft: null });
  });
});

describe('an owl falls ill (SPEC 8.13, 9.8)', () => {
  it('the next visit shows it with the picture of a sick owl', async () => {
    setGold(app, anna, 500);
    const id = await buyOwl(app, anna, 'waldkauz');
    const owl = app.db.get<import('../src/owls/model.ts').OwlRow>(
      'SELECT * FROM owls WHERE id = ?',
      id,
    )!;
    app.db.transaction(() => admit(app.ctx, owl, app.clock.now, () => undefined));
    const messages = await anna.agent.json<{
      messages: { type: string; arrivalImage: string | null }[];
    }>('GET', '/api/system-messages');
    const sick = messages.body.messages.find((message) => message.type === 'owl_sick');
    expect(sick?.arrivalImage).toBe('waldkauz:sick');
    // The list of chats says so, so the picture comes at the next visit (not only in the chat).
    const chats = await anna.agent.json<{ system: { sick: number } }>('GET', '/api/chats');
    expect(chats.body.system.sick).toBe(1);
    app.db.run('UPDATE system_messages SET arrival_shown = 1 WHERE user_id = ?', anna.id);
    const later = await anna.agent.json<{ system: { sick: number } }>('GET', '/api/chats');
    expect(later.body.system.sick).toBe(0);
  });
});

describe('one event text for all four fields (SPEC 10.8)', () => {
  async function centre(): Promise<Agent> {
    const password = await setInitialAdminPassword(
      app.panelDb,
      app.secrets.opaqueServerSetup,
      'bots_admin',
    );
    const agent = new Agent(app.botsApi, BOTS_ORIGIN);
    await client.ready();
    const start = client.startLogin(password);
    const first = await agent.json<{ attemptId: string; loginResponse: string }>(
      'POST',
      '/api/login/start',
      { startLoginRequest: start.request },
    );
    const result = client.finishLogin(password, start.state, first.body.loginResponse)!;
    await agent.json('POST', '/api/login/finish', {
      attemptId: first.body.attemptId,
      finishLoginRequest: result.finishRequest,
    });
    app.panelDb.run('UPDATE bots_admin SET must_change_password = 0');
    return agent;
  }

  it('translates with the stored key, says so when there is none or it fails', async () => {
    const agent = await centre();
    const bot = (await agent.json<{ id: string }>('POST', '/api/bots', { name: 'Kapitän' })).body
      .id;
    const ask = { to: 'en', text: 'Hallo, ich bin neu hier!' };
    expect((await agent.json('POST', `/api/bots/${bot}/translate`, ask)).body).toEqual({
      problem: 'no_key',
    });
    expect(ai.calls).toHaveLength(0);
    await storeApiKey(app.ctx, 'sk-test-0000000000000000', app.clock.now);
    expect((await agent.json('POST', `/api/bots/${bot}/translate`, ask)).body).toEqual({
      text: 'Hello, I am new here!',
    });
    const call = ai.calls.at(-1)!;
    expect(call[0]?.content).toContain('britische Englisch');
    expect(call[1]).toEqual({ role: 'user', content: 'Hallo, ich bin neu hier!' });
    ai.fail = true;
    expect((await agent.json('POST', `/api/bots/${bot}/translate`, ask)).body).toEqual({
      problem: 'error',
    });
    // Only for a bot of the control centre, only de or en, never empty.
    expect((await agent.json('POST', `/api/bots/${'X'.repeat(22)}/translate`, ask)).status).toBe(
      404,
    );
    expect(
      (await agent.json('POST', `/api/bots/${bot}/translate`, { to: 'fr', text: 'x' })).status,
    ).toBe(400);
    expect(
      (await agent.json('POST', `/api/bots/${bot}/translate`, { to: 'de', text: '' })).status,
    ).toBe(400);
    // Players cannot use it.
    expect((await anna.agent.json('POST', `/api/bots/${bot}/translate`, ask)).status).not.toBe(200);
  });
});
