import path from 'node:path';

export type Environment = 'production' | 'development' | 'test';

export interface Config {
  readonly env: Environment;
  readonly dataDir: string;
  readonly databaseFile: string;
  /**
   * v3.3.5: what only the panel process may touch (SPEC 3, 16.2): its database with the access
   * data and the files that start root helpers. On servers a directory of its own user.
   */
  readonly panelDir: string;
  readonly panelDatabaseFile: string;
  readonly secretsFile: string;
  /** Exact origins each API accepts (SPEC 4.3). */
  readonly userOrigin: string;
  readonly adminOrigin: string;
  /** v0.8: bots control centre (bots.<domain>, SPEC 10.12). */
  readonly botsOrigin: string;
  readonly host: '127.0.0.1';
  /**
   * v3.2.0 (SPEC 6, 16.2): on servers all listeners are Unix sockets in this directory (each
   * process has its own), which only Caddy may open (group `posteulen-web`). No other local process reaches the APIs or can
   * claim another client address. Undefined: TCP on loopback (development, preview, tests).
   */
  readonly socketDir: string | undefined;
  readonly userPort: number;
  readonly adminPort: number;
  readonly botsPort: number;
  /**
   * v0.9: the onion service (SPEC 16.5). Set once Tor is set up on the server: the same user
   * API also answers on `torPort`, reached only through the local Caddy listener of the onion
   * site, with this origin. Undefined without Tor.
   */
  readonly torOrigin: string | undefined;
  readonly torPort: number;
  /**
   * v1.4: the admin panel and the bots control centre each have an onion address of their own
   * (SPEC 4.3, 16.5): their APIs also answer on a local Tor listener with this origin.
   */
  readonly adminTorOrigin: string | undefined;
  readonly adminTorPort: number;
  readonly botsTorOrigin: string | undefined;
  readonly botsTorPort: number;
  /** v0.9: the Tor switch of the admin panel, mirrored for the root helper (SPEC 16.5). */
  readonly torSwitchFile: string;
  /** v3.3.4: the same for the onion sites of the admin panel and the bots control centre. */
  readonly torPanelSwitchFiles: { readonly admin: string; readonly bots: string };
  /** v3.3.4: exists while a changed switch still has to be applied by the root helper. */
  readonly torApplyFile: string;
  /** v1.2.1: measurements of posteulen-stats.timer for the server dashboard (SPEC 13 item 13). */
  readonly serverLoadFile: string;
  /**
   * v3.2.0 (audit S-06): the directory of the results of the root helpers (server-info,
   * auto-update, blocklists, osv, ioc). On servers it belongs to root and the service may only
   * read it – a taken-over service cannot fake the „all clear“ of these checks.
   */
  readonly statusDir: string;
  /** v1.4.3: what the root helpers found for „Server der Instanz“ (SPEC 13 item 13). */
  readonly serverInfoFile: string;
  readonly blocklistFile: string;
  readonly autoUpdateFile: string;
  /** v1.4.3: the switch of the nightly updates, read by deploy/auto-update.sh (SPEC 16.3). */
  readonly autoUpdateSwitchFile: string;
  /** v1.5.3: result and switch of the daily check at osv.dev (SPEC 13 item 13). */
  readonly osvFile: string;
  readonly osvSwitchFile: string;
  /** v2.0.1: findings of the daily check for signs of an intrusion and the accepted IDs. */
  readonly iocFile: string;
  readonly iocAcceptFile: string;
  /** v2.0.2: written at the start of a maintenance – posteulen-maintenance-backup.path makes a backup. */
  readonly maintenanceBackupFile: string;
  readonly logLevel: string;
  /**
   * v1.4.2: the instance runs in the Tor network only (SPEC 16.6, `install.sh --tor-only`): no
   * domain, the onion sites are the only way in, Tor cannot be switched off and there are no
   * notifications.
   */
  readonly torOnly: boolean;
}

function readEnvironment(value: string | undefined): Environment {
  if (value === undefined || value === 'production') return 'production';
  if (value === 'development' || value === 'test') return value;
  throw new Error(`POSTEULEN_ENV ungültig: ${value}`);
}

function readPort(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(`Port ungültig: ${value}`);
  return port;
}

function readDomain(value: string | undefined): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(value)) {
    throw new Error(`POSTEULEN_DOMAIN ungültig: ${value}`);
  }
  return value;
}

function readSocketDir(value: string | undefined): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (!/^\/[A-Za-z0-9._/-]{1,80}$/.test(value) || value.includes('..'))
    throw new Error(`POSTEULEN_SOCKET_DIR ungültig: ${value}`);
  return value.replace(/\/+$/, '');
}

/** The socket files of the listeners (v3.2.0, SPEC 16.2) – also used by the Caddyfile. */
export const SOCKETS = {
  user: 'user.sock',
  admin: 'admin.sock',
  bots: 'bots.sock',
  userTor: 'user-tor.sock',
  adminTor: 'admin-tor.sock',
  botsTor: 'bots-tor.sock',
} as const;

/** A v3 onion address: 56 base32 characters (SPEC 16.5). */
export const ONION_PATTERN = /^[a-z2-7]{56}\.onion$/;

function readOnion(value: string | undefined): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (!ONION_PATTERN.test(value)) throw new Error(`POSTEULEN_ONION ungültig: ${value}`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const environment = readEnvironment(env['POSTEULEN_ENV']);
  const dataDir = path.resolve(env['POSTEULEN_DATA_DIR'] ?? '/var/lib/posteulen');
  const panelDir = path.resolve(env['POSTEULEN_PANEL_DIR'] ?? path.join(dataDir, 'panel'));
  const torOnly = env['POSTEULEN_TOR_ONLY'] === '1';
  const statusDir = path.resolve(env['POSTEULEN_STATUS_DIR'] ?? dataDir);
  // v1.4.2: without a domain the regular listeners keep running on loopback, but nothing routes
  // to them – their origins are addresses that can never occur (RFC 6761).
  const given = readDomain(env['POSTEULEN_DOMAIN']);
  const domain = given ?? (torOnly ? 'tor-only.invalid' : undefined);
  const scheme = given === undefined && torOnly ? 'http' : 'https';
  const userOrigin = env['POSTEULEN_USER_ORIGIN'] ?? (domain ? `${scheme}://${domain}` : undefined);
  const adminOrigin =
    env['POSTEULEN_ADMIN_ORIGIN'] ?? (domain ? `${scheme}://admin.${domain}` : undefined);
  const botsOrigin =
    env['POSTEULEN_BOTS_ORIGIN'] ?? (domain ? `${scheme}://bots.${domain}` : undefined);
  const onion = readOnion(env['POSTEULEN_ONION']);
  const adminOnion = readOnion(env['POSTEULEN_ONION_ADMIN']);
  const botsOnion = readOnion(env['POSTEULEN_ONION_BOTS']);
  // The local preview simulates the onion sites on other local addresses (never on servers).
  const torOrigin = env['POSTEULEN_TOR_ORIGIN'] ?? (onion ? `http://${onion}` : undefined);
  const adminTorOrigin =
    env['POSTEULEN_ADMIN_TOR_ORIGIN'] ?? (adminOnion ? `http://${adminOnion}` : undefined);
  const botsTorOrigin =
    env['POSTEULEN_BOTS_TOR_ORIGIN'] ?? (botsOnion ? `http://${botsOnion}` : undefined);
  if (userOrigin === undefined || adminOrigin === undefined || botsOrigin === undefined) {
    throw new Error('POSTEULEN_DOMAIN (oder alle drei Origins) muss gesetzt sein.');
  }
  return {
    env: environment,
    dataDir,
    databaseFile: path.join(dataDir, 'posteulen.sqlite'),
    panelDir,
    panelDatabaseFile: path.join(panelDir, 'panel.sqlite'),
    secretsFile: path.resolve(env['POSTEULEN_SECRETS_FILE'] ?? '/etc/posteulen/secrets.json'),
    userOrigin: new URL(userOrigin).origin,
    adminOrigin: new URL(adminOrigin).origin,
    botsOrigin: new URL(botsOrigin).origin,
    host: '127.0.0.1',
    socketDir: readSocketDir(env['POSTEULEN_SOCKET_DIR']),
    userPort: readPort(env['POSTEULEN_USER_PORT'], 3001),
    adminPort: readPort(env['POSTEULEN_ADMIN_PORT'], 3002),
    botsPort: readPort(env['POSTEULEN_BOTS_PORT'], 3003),
    torOrigin: torOrigin === undefined ? undefined : new URL(torOrigin).origin,
    torPort: readPort(env['POSTEULEN_TOR_PORT'], 3004),
    adminTorOrigin: adminTorOrigin === undefined ? undefined : new URL(adminTorOrigin).origin,
    adminTorPort: readPort(env['POSTEULEN_ADMIN_TOR_PORT'], 3008),
    botsTorOrigin: botsTorOrigin === undefined ? undefined : new URL(botsTorOrigin).origin,
    botsTorPort: readPort(env['POSTEULEN_BOTS_TOR_PORT'], 3009),
    statusDir,
    torSwitchFile: path.join(panelDir, 'tor-switch'),
    torPanelSwitchFiles: {
      admin: path.join(panelDir, 'tor-admin-switch'),
      bots: path.join(panelDir, 'tor-bots-switch'),
    },
    torApplyFile: path.join(panelDir, 'tor-apply'),
    serverLoadFile: path.join(dataDir, 'server-load'),
    serverInfoFile: path.join(statusDir, 'server-info'),
    blocklistFile: path.join(statusDir, 'blocklists'),
    autoUpdateFile: path.join(statusDir, 'auto-update'),
    autoUpdateSwitchFile: path.join(panelDir, 'auto-update-switch'),
    osvFile: path.join(statusDir, 'osv'),
    osvSwitchFile: path.join(panelDir, 'osv-switch'),
    iocFile: path.join(statusDir, 'ioc'),
    iocAcceptFile: path.join(panelDir, 'ioc-accept'),
    // v2.0.2: the panel process asks the root helper for a backup at the start of a maintenance.
    maintenanceBackupFile: path.join(panelDir, 'maintenance-backup'),
    logLevel: env['POSTEULEN_LOG_LEVEL'] ?? 'info',
    torOnly,
  };
}
