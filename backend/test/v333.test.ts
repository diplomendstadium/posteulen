/**
 * Version 3.3.3: sound letters that were reported as unreadable before their keys had loaded
 * (until 21 November 2026) are checked once more (SPEC 8.4).
 */
import path from 'node:path';
import { expect, it } from 'vitest';
import { openDatabase } from '../src/db/database.ts';
import { loadMigrations, migrate } from '../src/db/migrate.ts';
import { tempDir } from './helpers.ts';

const FIXED = Date.UTC(2026, 10, 21);

it('migration 0040: letters reported before the fix are unread again, all others stay', () => {
  const db = openDatabase(path.join(tempDir(), 'db.sqlite'));
  const migrations = loadMigrations();
  migrate(db, migrations.slice(0, 39));
  db.exec('PRAGMA foreign_keys = OFF');
  const letter = (
    id: string,
    arrivesAt: number,
    over: { unreadable?: number; has?: number; plain?: boolean; from?: string } = {},
  ) =>
    db.run(
      `INSERT INTO letters (id, sender_id, recipient_id, kind, parchment, sent_at, arrives_at, status, read, unreadable, recipient_has, owl_name, owl_species, ciphertext, plaintext)
       VALUES (?, ?, 'b', 'letter', 'small', 1, ?, 'delivered', 1, ?, ?, 'Wilma', 'waldkauz', ${over.plain ? "NULL, 'Hallo'" : "x'00', NULL"})`,
      id,
      over.from ?? 'a',
      arrivesAt,
      over.unreadable ?? 1,
      over.has ?? 1,
    );
  letter('burnt', FIXED - 1, { has: 0 });
  letter('early', FIXED - 1);
  letter('fine', FIXED - 1, { unreadable: 0 });
  letter('late', FIXED);
  letter('plain', FIXED - 1, { plain: true, from: 'c' });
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
  expect(migrate(db, migrations.slice(0, 40))).toEqual([40]);
  expect(db.all('SELECT id, read, unreadable FROM letters ORDER BY id')).toEqual([
    { id: 'burnt', read: 1, unreadable: 1 },
    { id: 'early', read: 0, unreadable: 0 },
    { id: 'fine', read: 1, unreadable: 0 },
    { id: 'late', read: 1, unreadable: 1 },
    { id: 'plain', read: 1, unreadable: 1 },
  ]);
  expect(db.all('SELECT owner_id, peer_id, unread FROM chats ORDER BY owner_id, peer_id')).toEqual([
    { owner_id: 'a', peer_id: 'b', unread: 0 },
    { owner_id: 'b', peer_id: 'a', unread: 1 },
    { owner_id: 'b', peer_id: 'c', unread: 4 },
  ]);
  db.close();
});
