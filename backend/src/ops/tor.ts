/**
 * v0.9: the onion service (SPEC 16.5). The same player app answers on the clearnet domain and,
 * once the server scripts have set up Tor, on an onion address – same accounts, letters and game
 * states, and still one active session per account for the whole instance.
 *
 * - The admin panel switches Tor on and off (`tor_enabled`, default on). What counts is the value
 *   in the database of the panel process (v3.3.5); the game database holds a copy for the app
 *   (footer link, addresses). The panel mirrors the switch into a small file; a root helper (systemd path unit, deploy/tor.sh apply) then starts
 *   or stops the Tor service and adds or removes the onion site and the Onion-Location header.
 * - The server scripts report the state of Tor (`tor_status`: ok, error, off) through
 *   `posteulen-cli tor-status`; errors also land in the error log of the admin panel.
 * - The footer link „Tor-Netz“ appears only when Tor is set up, switched on and not failed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { panelStore, type Context } from '../context.ts';
import type { Database } from '../db/database.ts';
import { logError } from './error-log.ts';

export type TorState = 'ok' | 'error' | 'off';
const STATES: readonly TorState[] = ['ok', 'error', 'off'];

export interface TorStatus {
  readonly state: TorState;
  readonly at: number;
  readonly message: string | null;
}

function setting(db: Database, key: string): string | undefined {
  return db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', key)?.value;
}

function store(db: Database, key: string, value: string): void {
  db.run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

const SWITCHES = ['tor_enabled', 'tor_admin_enabled', 'tor_bots_enabled'] as const;

function storeSwitch(ctx: Context, key: (typeof SWITCHES)[number], value: string): void {
  store(panelStore(ctx), key, value);
  store(ctx.db, key, value);
}

/** At every start of the panel process: the copy for the app follows (e.g. after a restore). */
function mirrorSwitches(ctx: Context): void {
  for (const key of SWITCHES) {
    const value = setting(panelStore(ctx), key) ?? '1';
    if ((setting(ctx.db, key) ?? '1') !== value) store(ctx.db, key, value);
  }
}

/** Tor is on unless the admin switched it off (SPEC 16.5: on by default). */
export function torEnabled(db: Database): boolean {
  return setting(db, 'tor_enabled') !== '0';
}

export function torStatus(db: Database): TorStatus | null {
  const raw = setting(db, 'tor_status');
  if (raw === undefined) return null;
  try {
    const value = JSON.parse(raw) as Partial<TorStatus>;
    if (!STATES.includes(value.state as TorState) || typeof value.at !== 'number') return null;
    return {
      state: value.state as TorState,
      at: value.at,
      message: typeof value.message === 'string' ? value.message : null,
    };
  } catch {
    return null;
  }
}

export function setTorStatus(
  db: Database,
  state: TorState,
  now: number,
  message: string | null = null,
): void {
  store(db, 'tor_status', JSON.stringify({ state, at: now, message }));
}

/**
 * Reports a failure of Tor (server scripts, systemd OnFailure): status „error“ and an entry in the
 * error log. The regular site keeps running (SPEC 16.5).
 */
export function reportTorError(
  db: Database,
  now: number,
  entry: { what: string; cause: string; action: string },
): void {
  setTorStatus(db, 'error', now, entry.what);
  logError(db, { component: 'Tor', severity: 'error', ...entry }, now);
}

/** The content of the switch file the root helper reads: exactly „on“ or „off“. */
function switchContent(enabled: boolean): string {
  return enabled ? 'on\n' : 'off\n';
}

/**
 * Writes the switch files whose content differs (also at every start, e.g. after restoring a
 * backup with Tor switched off). Written atomically; a failure is logged and never breaks the
 * app – Tor then simply keeps its previous state. v3.3.4: also the switches of the admin panel
 * and the bots control centre, so Caddy stops serving a panel that is switched off there.
 *
 * Whatever changed is requested with a file of its own, written last. The helper removes it
 * before it reads the switches, and systemd starts the helper as long as the file is there – so
 * a change made while the helper is running is never lost (systemd does not watch meanwhile).
 */
export function syncTorSwitch(ctx: Context): void {
  const { torPanelSwitchFiles, torSwitchFile, torApplyFile } = ctx.config;
  const panelDb = panelStore(ctx);
  mirrorSwitches(ctx);
  const changed = [
    writeTorSwitch(ctx, torPanelSwitchFiles.admin, switchContent(panelSwitch(panelDb, 'admin'))),
    writeTorSwitch(ctx, torPanelSwitchFiles.bots, switchContent(panelSwitch(panelDb, 'bots'))),
    writeTorSwitch(ctx, torSwitchFile, switchContent(torEnabled(panelDb))),
  ];
  if (changed.includes(true)) writeTorSwitch(ctx, torApplyFile, `${ctx.now()}\n`);
}

/** True if the file had to be changed. */
function writeTorSwitch(ctx: Context, file: string, wanted: string): boolean {
  try {
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === wanted) return false;
    const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}`);
    fs.writeFileSync(temporary, wanted, { mode: 0o644 });
    fs.renameSync(temporary, file);
    return true;
  } catch (error) {
    logError(
      ctx.db,
      {
        component: 'Tor',
        severity: 'error',
        what: 'Der Tor-Schalter konnte nicht an den Server weitergegeben werden.',
        cause: error instanceof Error ? error.message : 'Unbekannter Fehler.',
        action: `Rechte von ${path.dirname(file)} prüfen und den Schalter erneut setzen.`,
      },
      ctx.now(),
    );
    return false;
  }
}

export function setTorEnabled(ctx: Context, enabled: boolean): void {
  storeSwitch(ctx, 'tor_enabled', enabled ? '1' : '0');
  syncTorSwitch(ctx);
}

/**
 * v1.4: the onion sites of the admin panel and the bots control centre each have a switch of
 * their own (default on). Tor itself keeps running for the player site; switched off, their API
 * answers there with 503 and the start page leaves out the link. v3.3.4: Caddy then serves no
 * page there either and no longer announces the address (Onion-Location).
 */
export type PanelSite = 'admin' | 'bots';

/** The switch of one panel alone, whatever the main switch says. */
function panelSwitch(db: Database, site: PanelSite): boolean {
  return setting(db, `tor_${site}_enabled`) !== '0';
}

export function panelTorEnabled(db: Database, site: PanelSite): boolean {
  return torEnabled(db) && panelSwitch(db, site);
}

export function setPanelTorEnabled(ctx: Context, site: PanelSite, enabled: boolean): void {
  storeSwitch(ctx, `tor_${site}_enabled`, enabled ? '1' : '0');
  syncTorSwitch(ctx);
}

/** v1.4.2: on a Tor-only instance all three onion sites are always on (SPEC 16.6). */
export function keepTorOn(ctx: Context): void {
  for (const key of SWITCHES) storeSwitch(ctx, key, '1');
}

/** The onion address of this instance (from the server configuration), if Tor is set up. */
export function onionAddress(ctx: Context): string | null {
  return ctx.config.torOrigin ?? null;
}

/** v1.4: the onion address of the admin panel or the bots control centre, if set up. */
export function panelOnionAddress(ctx: Context, site: PanelSite): string | null {
  return (site === 'admin' ? ctx.config.adminTorOrigin : ctx.config.botsTorOrigin) ?? null;
}

/**
 * v1.4: the six addresses of this instance for „Über diese Instanz“ (SPEC 8.1): start page,
 * admin panel and bots control centre on the web and – while Tor runs and their switch is on –
 * in the Tor network.
 */
export function instanceLinks(ctx: Context) {
  const running = torEnabled(ctx.db) && torStatus(ctx.db)?.state === 'ok';
  const onion = (origin: string | null, on: boolean): string | null =>
    origin !== null && running && on ? `${origin}/` : null;
  // v1.4.2: a Tor-only instance has no addresses on the web (SPEC 16.6).
  const web = (origin: string): string | null => (ctx.config.torOnly ? null : `${origin}/`);
  return {
    web: web(ctx.config.userOrigin),
    admin: web(ctx.config.adminOrigin),
    bots: web(ctx.config.botsOrigin),
    webOnion: onion(onionAddress(ctx), true),
    adminOnion: onion(panelOnionAddress(ctx, 'admin'), panelTorEnabled(ctx.db, 'admin')),
    botsOnion: onion(panelOnionAddress(ctx, 'bots'), panelTorEnabled(ctx.db, 'bots')),
  };
}

/**
 * Target of the footer link „Tor-Netz“ (SPEC 8.1): only when Tor is set up, switched on and has
 * not failed – and not on the onion site itself.
 */
export function footerOnionLink(ctx: Context, viaTor: boolean): string | null {
  const origin = onionAddress(ctx);
  if (origin === null || viaTor || !torEnabled(ctx.db)) return null;
  return torStatus(ctx.db)?.state === 'ok' ? `${origin}/` : null;
}

/** Overview for the admin panel (SPEC 13 item 9). */
export function torOverview(ctx: Context) {
  const status = torStatus(ctx.db);
  const panelDb = panelStore(ctx);
  return {
    // v1.4.2: Tor only – the switches are gone (SPEC 16.6).
    torOnly: ctx.config.torOnly,
    onion: onionAddress(ctx),
    enabled: torEnabled(panelDb),
    adminOnion: panelOnionAddress(ctx, 'admin'),
    adminEnabled: panelSwitch(panelDb, 'admin'),
    botsOnion: panelOnionAddress(ctx, 'bots'),
    botsEnabled: panelSwitch(panelDb, 'bots'),
    status: status?.state ?? null,
    statusAt: status?.at ?? null,
    message: status?.message ?? null,
  };
}
