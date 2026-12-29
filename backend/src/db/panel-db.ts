/**
 * v3.3.5: the database of the panel process (SPEC 3, L.3) – passwords, sessions and second factor
 * of the admin panel and the bots control centre and the switches of the root helpers. On servers
 * it belongs to the user `posteulen-panel`; the process of the app cannot open it, so whoever
 * takes over the app can neither sign in to a panel nor trigger a root helper.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Config } from '../config.ts';
import { openDatabase, type Database } from './database.ts';
import { loadMigrations, migrate, schemaState, type Migration } from './migrate.ts';

export const PANEL_MIGRATIONS_DIR = path.resolve(import.meta.dirname, '../../migrations-panel');

export const loadPanelMigrations = (): Migration[] => loadMigrations(PANEL_MIGRATIONS_DIR);

/** Switches the panel decides; those of Tor are mirrored for the app (`ops/tor.ts`). */
const SETTINGS = [
  'tor_enabled',
  'tor_admin_enabled',
  'tor_bots_enabled',
  'auto_update',
  'osv_check',
];

export function openPanelDatabase(config: Config): Database {
  try {
    fs.mkdirSync(config.panelDir, { recursive: true, mode: 0o700 });
    return openDatabase(config.panelDatabaseFile);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EACCES')
      throw new Error(
        `Kein Zugriff auf ${config.panelDir}: Die Zugänge der Verwaltung gehören dem Benutzer posteulen-panel („sudo posteulen-cli …“ wählt ihn selbst).`,
        { cause: error },
      );
    throw error;
  }
}

export function panelSchemaCurrent(panelDb: Database): boolean {
  return schemaState(panelDb, loadPanelMigrations()).kind === 'current';
}

/**
 * Brings the panel database up to date and takes over the access data of a version before 3.3.5
 * from the game database – once only, marked in the same transaction. Never again afterwards: a
 * password someone writes into the game database later must not open a panel.
 * Runs before the migrations of the game database, which delete the old tables.
 */
export function migratePanel(
  panelDb: Database,
  gameDb: Database,
): { applied: number[]; imported: boolean } {
  const applied = migrate(panelDb, loadPanelMigrations());
  const imported = panelDb.transaction(() => {
    if (panelDb.get("SELECT 1 FROM settings WHERE key = 'imported'")) return false;
    panelDb.run("INSERT INTO settings (key, value) VALUES ('imported', '1')");
    return takeOver(panelDb, gameDb);
  });
  return { applied, imported };
}

/** Sessions stay behind: after the update both panels ask for the password once. */
function takeOver(panelDb: Database, gameDb: Database): boolean {
  const has = (table: string): boolean =>
    gameDb.get("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", table) !==
    undefined;
  let found = false;
  for (const table of ['admin', 'bots_admin'] as const) {
    if (!has(table)) continue;
    const row = gameDb.get<{ credential_id: string; opaque_record: string; must: number }>(
      `SELECT credential_id, opaque_record, must_change_password AS must FROM ${table} WHERE id = 1`,
    );
    if (!row) continue;
    found = true;
    panelDb.run(
      `INSERT INTO ${table} (id, credential_id, opaque_record, must_change_password) VALUES (1, ?, ?, ?)
       ON CONFLICT (id) DO NOTHING`,
      row.credential_id,
      row.opaque_record,
      row.must,
    );
  }
  if (has('two_factor')) {
    const rows = gameDb.all<{
      subject: string;
      secret: Uint8Array;
      since: number;
      last_step: number;
      backup: string;
    }>(
      "SELECT subject, secret, since, last_step, backup FROM two_factor WHERE subject IN ('admin', 'bots')",
    );
    for (const row of rows)
      panelDb.run(
        `INSERT INTO two_factor (subject, secret, since, last_step, backup) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (subject) DO NOTHING`,
        row.subject,
        row.secret,
        row.since,
        row.last_step,
        row.backup,
      );
  }
  if (has('settings')) {
    for (const key of SETTINGS) {
      const row = gameDb.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
      if (row)
        panelDb.run(
          'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING',
          key,
          row.value,
        );
    }
  }
  return found;
}
