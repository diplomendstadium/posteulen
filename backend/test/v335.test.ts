/** v3.3.5: quantum-safe letter keys on the server and "any chick" at the bazaar. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fromBase64Url, toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { wrapFormat } from '@posteulen/shared/crypto/hpke.ts';
import { deriveKemKeys, signKemKey, type KemRecord } from '@posteulen/shared/crypto/kem.ts';
import { openLetter, sealLetter } from '@posteulen/shared/crypto/letter.ts';
import { loadMigrations, migrate } from '../src/db/migrate.ts';
import { openDatabase } from '../src/db/database.ts';
import { borrowOwl, couple, person, testApp, type Person, type TestApp } from './auth-helpers.ts';
import path from 'node:path';
import { tempDir } from './helpers.ts';

let app: TestApp;
beforeEach(async () => {
  app = await testApp();
});
afterEach(() => app.close());

async function kemRecord(who: Person): Promise<KemRecord> {
  const { publicKey } = await deriveKemKeys(who.vaultKey);
  return signKemKey(who.id, who.identity.ed25519Secret, publicKey);
}
const handIn = async (who: Person) =>
  who.agent.json<{ profile: { kemKey: boolean } }>(
    'PUT',
    '/api/account/kem-key',
    await kemRecord(who),
  );

interface Prepared {
  token: string;
  letters: { letterId: string; sentAt: number }[];
  keys: { x25519: string; kem: KemRecord | null }[];
}

async function prepare(from: Person, to: Person): Promise<Prepared> {
  const answer = await from.agent.json<Prepared>('POST', '/api/letters/prepare', {
    recipients: [to.id],
    parchment: 'small',
    owlId: await borrowOwl(from),
  });
  expect(answer.status).toBe(200);
  return answer.body;
}

async function sendWith(
  from: Person,
  to: Person,
  prepared: Prepared,
  hybrid: { sender: boolean; recipient: boolean },
) {
  const letter = prepared.letters[0]!;
  const sealed = await sealLetter(
    { ...letter, senderId: from.id, recipientId: to.id, kind: 'letter', parchment: 'small' },
    'Quantenpost',
    {
      senderEd25519Secret: from.identity.ed25519Secret,
      senderX25519Public: from.identity.x25519Public,
      recipientX25519Public: to.identity.x25519Public,
      senderKemPublic: hybrid.sender ? (await deriveKemKeys(from.vaultKey)).publicKey : null,
      recipientKemPublic: hybrid.recipient ? (await deriveKemKeys(to.vaultKey)).publicKey : null,
    },
  );
  return from.agent.json('POST', '/api/letters/send', {
    token: prepared.token,
    items: [
      {
        letterId: letter.letterId,
        ciphertext: toBase64Url(sealed.ciphertext),
        wrapRecipient: toBase64Url(sealed.wrapRecipient),
        wrapSender: toBase64Url(sealed.wrapSender),
      },
    ],
  });
}

describe('the X-Wing key of an account (SPEC 5.12)', () => {
  it('is handed in once, delivered to contacts and never replaced', async () => {
    const [anna, ben, carl] = [
      await person(app, 'Anna'),
      await person(app, 'Ben'),
      await person(app, 'Carl'),
    ];
    await couple(anna, ben);
    const keysOfBen = () =>
      anna.agent.json<{ kem: KemRecord | null }>('GET', `/api/contacts/${ben.id}/keys`);
    const flag = async () =>
      (await anna.agent.json<{ contacts: { kem: boolean }[] }>('GET', '/api/contacts')).body
        .contacts[0]?.kem;
    expect((await keysOfBen()).body.kem).toBeNull();
    expect(await flag()).toBe(false);

    // Signed by somebody else, or for another account: refused.
    const wrong = await kemRecord(anna);
    expect((await ben.agent.json('PUT', '/api/account/kem-key', wrong)).status).toBe(400);
    const done = await handIn(ben);
    expect(done).toMatchObject({ status: 200, body: { profile: { kemKey: true } } });
    expect((await handIn(ben)).status).toBe(200);
    expect((await keysOfBen()).body.kem).toEqual(await kemRecord(ben));
    expect(await flag()).toBe(true);

    // Another key, correctly signed: still refused.
    const { publicKey } = await deriveKemKeys(new Uint8Array(32).fill(9));
    const other = await signKemKey(ben.id, ben.identity.ed25519Secret, publicKey);
    expect((await ben.agent.json('PUT', '/api/account/kem-key', other)).status).toBe(400);
    expect((await keysOfBen()).body.kem).toEqual(await kemRecord(ben));

    // Nobody but contacts gets it, and it goes with the account.
    expect((await carl.agent.json('GET', `/api/contacts/${ben.id}/keys`)).status).toBe(404);
    app.db.run('DELETE FROM users WHERE id = ?', ben.id);
    expect(app.db.get('SELECT 1 FROM kem_keys')).toBeUndefined();
  });
});

describe('sending with X-Wing', () => {
  it('whoever has a key gets it used: X25519 alone is refused, the letter opens', async () => {
    const [anna, ben] = [await person(app, 'Anna'), await person(app, 'Ben')];
    await couple(anna, ben);
    await handIn(anna);
    await handIn(ben);
    const prepared = await prepare(anna, ben);
    expect(prepared.keys[0]?.kem).toEqual(await kemRecord(ben));
    for (const hybrid of [
      { sender: true, recipient: false },
      { sender: false, recipient: true },
    ])
      expect((await sendWith(anna, ben, prepared, hybrid)).status).toBe(400);
    expect((await sendWith(anna, ben, prepared, { sender: true, recipient: true })).status).toBe(
      200,
    );
    const { letters } = (
      await anna.agent.json<{
        letters: { id: string; sentAt: number; ciphertext: string; wrap: string }[];
      }>('GET', `/api/chats/${ben.id}/letters`)
    ).body;
    const letter = letters[0]!;
    expect(wrapFormat(fromBase64Url(letter.wrap))).toBe('hybrid');
    const opened = await openLetter({
      server: {
        letterId: letter.id,
        senderId: anna.id,
        recipientId: ben.id,
        sentAt: letter.sentAt,
        kind: 'letter',
        parchment: 'small',
      },
      role: 'sender',
      ownUserId: anna.id,
      ownX25519Secret: anna.identity.x25519Secret,
      ownX25519Public: anna.identity.x25519Public,
      ownKem: await deriveKemKeys(anna.vaultKey),
      senderEd25519Publics: [anna.identity.ed25519Public],
      ciphertext: fromBase64Url(letter.ciphertext),
      wrap: fromBase64Url(letter.wrap),
    });
    expect(opened).toMatchObject({ ok: true, text: 'Quantenpost' });
  });

  it('a contact without a key: only the known form, also if the key comes meanwhile', async () => {
    const [anna, ben] = [await person(app, 'Anna'), await person(app, 'Ben')];
    await couple(anna, ben);
    await handIn(anna);
    const prepared = await prepare(anna, ben);
    expect(prepared.keys[0]?.kem).toBeNull();
    expect((await sendWith(anna, ben, prepared, { sender: true, recipient: true })).status).toBe(
      400,
    );
    await handIn(ben);
    expect((await sendWith(anna, ben, prepared, { sender: true, recipient: false })).status).toBe(
      200,
    );
  });
});

describe('migration 0042 (SPEC L.3)', () => {
  it('keeps every offer of the bazaar and allows “any chick”, but not “anything”', () => {
    const db = openDatabase(path.join(tempDir(), 'm.sqlite'));
    const migrations = loadMigrations();
    migrate(db, migrations.slice(0, 41));
    db.exec('PRAGMA foreign_keys = OFF');
    const insert = (id: string, species: string | null, sex: string | null, age: string | null) =>
      db.run(
        `INSERT INTO bazaar_offers (id, user_id, owl_id, want_species, want_sex, want_age, created_at, expires_at)
         VALUES (?, 'u', ?, ?, ?, ?, 1, 2)`,
        id,
        `owl-${id}`,
        species,
        sex,
        age,
      );
    insert('a', 'waldkauz', null, 'adult');
    insert('b', null, 'f', null);
    expect(() => insert('c', null, null, 'chick')).toThrow();
    const before = db.all('SELECT * FROM bazaar_offers ORDER BY id');
    expect(migrate(db, migrations.slice(0, 42))).toEqual([42]);
    const after = db.all<Record<string, unknown>>('SELECT * FROM bazaar_offers ORDER BY id');
    expect(after.map((row) => ({ ...row }))).toEqual(before.map((row) => ({ ...(row as object) })));
    insert('c', null, null, 'chick');
    // The indexes came along: an owl is offered at most once.
    expect(() => db.run("UPDATE bazaar_offers SET owl_id = 'owl-a' WHERE id = 'b'")).toThrow(
      /UNIQUE/,
    );
    expect(() => insert('d', null, null, 'adult')).toThrow();
    expect(() => insert('e', null, null, null)).toThrow();
    db.close();
  });
});
