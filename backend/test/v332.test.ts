/**
 * Version 3.3.2: a request the client breaks off is no fault of the server (SPEC 6, 13 item 7);
 * pages of the admin panel and the control centre from before an update are told to reload
 * (SPEC 16.3); cover letters of chicks reported as unreadable count as unread again (SPEC 5.8).
 */
import net from 'node:net';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { VERSION } from '@posteulen/shared/version.ts';
import { VERSION_HEADER } from '@posteulen/shared/security/headers.ts';
import { openDatabase } from '../src/db/database.ts';
import { loadMigrations, migrate } from '../src/db/migrate.ts';
import { listenApi, requestAborted } from '../src/http/server.ts';
import {
  ADMIN_ORIGIN,
  BOTS_ORIGIN,
  couple,
  HAMBURG,
  person,
  testApp,
  USER_ORIGIN,
  type TestApp,
} from './auth-helpers.ts';
import { tempDir } from './helpers.ts';

let app: TestApp;
beforeEach(async () => {
  app = await testApp();
});
afterEach(async () => {
  await app.close();
});

const errors = () =>
  app.db.all<{ what: string; cause: string; action: string }>(
    'SELECT what, cause, action FROM error_log',
  );

describe('requests the client breaks off (SPEC 6)', () => {
  it('leave no entry in the error log, and the server goes on', async () => {
    const socket = path.join(tempDir('posteulen-sock-'), 'user.sock');
    let failures = 0;
    app.userApi.addHook('onError', async () => {
      failures++;
    });
    await listenApi(app.userApi, { path: socket });
    const client = net.connect(socket);
    client.write(
      `POST /api/letters/send HTTP/1.1\r\nhost: x\r\norigin: ${USER_ORIGIN}\r\nx-posteulen: 1\r\n` +
        'content-type: application/json\r\ncontent-length: 5000\r\n\r\n{"token":"',
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    client.destroy();
    await expect.poll(() => failures).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(errors()).toEqual([]);
    expect((await app.userApi.inject({ url: '/api/health' })).statusCode).toBe(200);
  });

  it('a reset of another connection or after a complete request still counts as an error', async () => {
    const reset = Object.assign(new Error('x'), { code: 'ECONNRESET' });
    expect(requestAborted(reset, { complete: false, destroyed: true })).toBe(true);
    expect(requestAborted(reset, { complete: true, destroyed: true })).toBe(false);
    expect(requestAborted(new Error('x'), { complete: false, destroyed: true })).toBe(false);
    app.userApi.get('/api/test/reset', async () => {
      throw reset;
    });
    expect((await app.userApi.inject({ url: '/api/test/reset' })).statusCode).toBe(500);
    expect(errors().map((entry) => entry.what)).toEqual([
      'Unerwarteter Fehler bei GET /api/test/reset',
    ]);
  });
});

describe('pages from before an update (SPEC 16.3)', () => {
  const post = (kind: 'user' | 'admin' | 'bots', url: string, version?: string) => {
    const api = { user: app.userApi, admin: app.adminApi, bots: app.botsApi }[kind];
    const origin = { user: USER_ORIGIN, admin: ADMIN_ORIGIN, bots: BOTS_ORIGIN }[kind];
    return api.inject({
      method: 'POST',
      url,
      headers: {
        origin,
        'x-posteulen': '1',
        'content-type': 'application/json',
        ...(version !== undefined ? { 'x-posteulen-client-version': version } : {}),
      },
      payload: '{}',
    });
  };

  it('cannot sign in to the admin panel or the control centre, but learn why', async () => {
    for (const kind of ['admin', 'bots'] as const) {
      for (const step of ['start', 'finish', 'two-factor']) {
        // Pages up to 3.3.1 name no version at all, later ones an older one.
        for (const version of [undefined, '3.3.1']) {
          const refused = await post(kind, `/api/login/${step}`, version);
          expect([kind, step, refused.statusCode]).toEqual([kind, step, 409]);
          expect(refused.json()).toEqual({ code: 'client_outdated' });
          expect(refused.headers[VERSION_HEADER]).toBe(VERSION);
        }
        expect((await post(kind, `/api/login/${step}`, VERSION)).statusCode).not.toBe(409);
      }
    }
  });

  it('the app names its version already; a request without one is not refused', async () => {
    expect((await post('user', '/api/login/start')).statusCode).toBe(400);
    expect((await post('user', '/api/login/start', '3.3.1')).statusCode).toBe(409);
  });
});

describe('letters that could not be shown', () => {
  it('names the true cause: the key opened, the content did not', async () => {
    const anna = await person(app, 'Anna');
    const ben = await person(app, 'Ben', HAMBURG);
    await couple(anna, ben);
    app.db.run(
      `INSERT INTO letters (id, sender_id, recipient_id, kind, parchment, sent_at, arrives_at, status, owl_name, owl_species, ciphertext)
       VALUES ('LLLLLLLLLLLLLLLLLLLLLL', ?, ?, 'cover_chick', 'small', 1, 1, 'delivered', 'Wilma', 'waldkauz', x'00')`,
      anna.id,
      ben.id,
    );
    await ben.agent.json('POST', '/api/letters/unreadable', {
      ids: ['LLLLLLLLLLLLLLLLLLLLLL'],
      reason: 'decrypt',
    });
    expect(errors()).toHaveLength(1);
    expect(errors()[0]?.cause).toMatch(/Briefschlüssel \(HPKE\) ließ sich öffnen, der Inhalt/);
    expect(errors()[0]?.cause).toContain('Briefart');
    expect(errors()[0]?.action).toMatch(/^Mit den Schlüsseln der Kontakte hat das nichts zu tun/);
  });

  it('migration 0039: reported cover letters of chicks are unread again, others stay', () => {
    const db = openDatabase(path.join(tempDir(), 'db.sqlite'));
    const migrations = loadMigrations();
    migrate(db, migrations.slice(0, 38));
    db.exec('PRAGMA foreign_keys = OFF');
    const letter = (id: string, kind: string, unreadable: number, over: { has?: number } = {}) =>
      db.run(
        `INSERT INTO letters (id, sender_id, recipient_id, kind, parchment, sent_at, arrives_at, status, read, unreadable, recipient_has, owl_name, owl_species, ciphertext)
         VALUES (?, 'a', 'b', ?, 'small', 1, 1, 'delivered', 1, ?, ?, 'Wilma', 'waldkauz', x'00')`,
        id,
        kind,
        unreadable,
        over.has ?? 1,
      );
    letter('chick', 'cover_chick', 1);
    letter('chick-fine', 'cover_chick', 0);
    letter('chick-burnt', 'cover_chick', 1, { has: 0 });
    letter('letter', 'letter', 1);
    for (const [owner, peer, unread] of [
      ['b', 'a', 0],
      ['a', 'b', 0],
      ['b', 'c', 4],
    ] as const)
      db.run(
        "INSERT INTO chats (owner_id, peer_id, peer_kind, last_activity_at, unread) VALUES (?, ?, 'user', 1, ?)",
        owner,
        peer,
        unread,
      );
    expect(migrate(db, migrations.slice(0, 39))).toEqual([39]);
    expect(db.all('SELECT id, read, unreadable FROM letters ORDER BY id')).toEqual([
      { id: 'chick', read: 0, unreadable: 0 },
      { id: 'chick-burnt', read: 1, unreadable: 0 },
      { id: 'chick-fine', read: 1, unreadable: 0 },
      { id: 'letter', read: 1, unreadable: 1 },
    ]);
    expect(
      db.all('SELECT owner_id, peer_id, unread FROM chats ORDER BY owner_id, peer_id'),
    ).toEqual([
      { owner_id: 'a', peer_id: 'b', unread: 0 },
      { owner_id: 'b', peer_id: 'a', unread: 1 },
      { owner_id: 'b', peer_id: 'c', unread: 4 },
    ]);
    db.close();
  });
});
