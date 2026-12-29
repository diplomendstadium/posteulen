import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

/**
 * Thin wrapper around node:sqlite (D-05). Keeping all access here means a switch of the
 * driver would touch only this file.
 */
export interface Database {
  readonly raw: DatabaseSync;
  exec(sql: string): void;
  get<T>(sql: string, ...params: SqlValue[]): T | undefined;
  all<T>(sql: string, ...params: SqlValue[]): T[];
  run(sql: string, ...params: SqlValue[]): { changes: number };
  /** Runs `fn` inside BEGIN IMMEDIATE … COMMIT; rolls back on any error. */
  transaction<T>(fn: () => T): T;
  /** Runs `fn` atomically: inside the transaction already open, otherwise in a new one. */
  atomic<T>(fn: () => T): T;
  close(): void;
}

export type SqlValue = string | number | bigint | Uint8Array | null;

/**
 * v3.3.5: the game database is shared with the panel process through the group (SPEC 16.2). A file
 * put back from a backup often has 0600; its owner opens it to the group again.
 */
export function shareWithGroup(file: string): void {
  for (const name of [file, `${file}-wal`, `${file}-shm`]) {
    try {
      if ((fs.statSync(name).mode & 0o777) !== 0o660) fs.chmodSync(name, 0o660);
    } catch {
      // Not there, or it belongs to the other process.
    }
  }
}

export function openDatabase(file: string): Database {
  // A new database is readable only by its owner, whatever the umask of the caller (a CLI run
  // through sudo inherits root's 022). SQLite gives WAL and SHM the mode of the database file.
  if (file !== ':memory:' && !fs.existsSync(file)) fs.closeSync(fs.openSync(file, 'a', 0o600));
  const raw = new DatabaseSync(file, { enableForeignKeyConstraints: true });
  raw.exec('PRAGMA journal_mode = WAL');
  raw.exec('PRAGMA synchronous = NORMAL');
  raw.exec('PRAGMA secure_delete = ON');
  raw.exec('PRAGMA foreign_keys = ON');
  raw.exec('PRAGMA busy_timeout = 5000');
  let depth = 0;

  function transaction<T>(fn: () => T): T {
    if (depth > 0) throw new Error('nested transactions are not supported');
    depth++;
    raw.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      raw.exec('COMMIT');
      return result;
    } catch (error) {
      raw.exec('ROLLBACK');
      throw error;
    } finally {
      depth--;
    }
  }

  return {
    raw,
    exec: (sql) => raw.exec(sql),
    get: <T>(sql: string, ...params: SqlValue[]) =>
      raw.prepare(sql).get(...params) as T | undefined,
    all: <T>(sql: string, ...params: SqlValue[]) => raw.prepare(sql).all(...params) as T[],
    run: (sql, ...params) => {
      const result = raw.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    transaction,
    atomic: <T>(fn: () => T): T => (depth > 0 ? fn() : transaction(fn)),
    close: () => {
      try {
        raw.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      } finally {
        raw.close();
      }
    },
  };
}
