import fs from 'node:fs';
import path from 'node:path';
import * as opaque from '@serenity-kit/opaque';
import type { FastifyInstance } from 'fastify';
import { SOCKETS, type Config } from './config.ts';
import { openDatabase, shareWithGroup, type Database } from './db/database.ts';
import { migratePanel, openPanelDatabase, panelSchemaCurrent } from './db/panel-db.ts';
import {
  PanelHub,
  PanelPush,
  PanelQueue,
  PanelReplies,
  PanelRunner,
  SignalInbox,
  SignalOutbox,
} from './events/signals.ts';
import { prunePanelSessions } from './admin/admin-auth.ts';
import { TIME } from '@posteulen/shared/constants.ts';
import { loadMigrations, migrate, schemaState } from './db/migrate.ts';
import { buildApi, listenApi, listenTor, type ListenTarget } from './http/server.ts';
import { loadSecrets, secretsFingerprint, type Secrets } from './secrets.ts';
import { createContext, type Context, type ContextOptions } from './context.ts';
import { registerUserRoutes } from './auth/user-routes.ts';
import { registerAdminRoutes } from './admin/admin-routes.ts';
import { registerContactRoutes } from './contacts/routes.ts';
import { registerLetterHandlers, registerLetterRoutes } from './letters/routes.ts';
import { registerDiagnosisRoutes } from './letters/diagnosis.ts';
import { registerDraftRoutes } from './letters/drafts.ts';
import { registerPushRoutes } from './push/routes.ts';
import { PushService } from './push/service.ts';
import { registerFlightHandlers } from './flights/service.ts';
import { registerFlightRoutes } from './flights/routes.ts';
import { registerOwlRoutes } from './owls/routes.ts';
import { registerBazaarHandlers } from './bazaar/service.ts';
import { registerBazaarRoutes } from './bazaar/routes.ts';
import { registerRescueRoutes } from './rescue/routes.ts';
import { registerPrivilegeHandlers } from './gold/privilege.ts';
import { registerAdminInfoHandlers } from './admin/admin-info.ts';
import { setAdminInfoNotifier } from './admin/admin-info-store.ts';
import { registerLifecycleHandlers } from './owls/lifecycle.ts';
import { registerAccountHandlers } from './accounts/lifecycle.ts';
import { registerAccountRoutes } from './accounts/routes.ts';
import { ensureBotsForAllUsers, registerBotHandlers } from './bots/service.ts';
import {
  ensureDonationSchedules,
  registerDonationHandler,
  sendUpdateNotes,
} from './messages/periodic.ts';
import { initLetterMilestones, registerMilestoneHandler } from './messages/milestones.ts';
import { initGiftHoliday, registerGiftHolidayJob } from './messages/holidays.ts';
import { BotReplies, registerReplyHandler } from './bots/replies.ts';
import { registerBotRoutes } from './bots/routes.ts';
import { registerGoldJobs, registerGoldRoutes } from './gold/routes.ts';
import { backfillFlownKm } from './owls/distance.ts';
import { backfillStats } from './accounts/stats.ts';
import { announceAllBadges } from './owls/globe.ts';
import { removeRelatives } from './bots/relatives.ts';
import { logError } from './ops/error-log.ts';
import { CentralRunner } from './central/runner.ts';
import { registerCentralHandlers } from './central/service.ts';
import { registerBotsCentreRoutes } from './central/routes.ts';
import { keepTorOn, panelTorEnabled, syncTorSwitch, torEnabled } from './ops/tor.ts';
import { syncAutoUpdateSwitch, syncOsvSwitch } from './admin/server-info.ts';
import { registerVacationHandlers } from './owls/vacation.ts';
import { Maintenance } from './ops/maintenance.ts';
import { registerMaintenanceGate } from './ops/maintenance-gate.ts';

/**
 * v3.3.5: on servers two processes with a user of their own each (SPEC 3, 16.2): the app
 * (`main.ts`, posteulen.service) with the API of the players and everything that happens in the
 * world, and the panels (`main-panel.ts`, posteulen-panel.service) with the admin panel and the
 * bots control centre. Both work on the game database; only the panels open the panel database.
 * Development, preview and tests run both parts in one process (`createApp`) – with the same
 * separation of contexts and database connections.
 */
export interface UserPart {
  readonly config: Config;
  readonly db: Database;
  readonly secrets: Secrets;
  readonly ctx: Context;
  readonly userApi: FastifyInstance;
  readonly inbox: SignalInbox;
  close(): Promise<void>;
}

export interface PanelPart {
  readonly config: Config;
  readonly db: Database;
  readonly panelDb: Database;
  readonly ctx: Context;
  readonly adminApi: FastifyInstance;
  /** v0.8: the bots control centre. */
  readonly botsApi: FastifyInstance;
  readonly outbox: SignalOutbox;
  close(): Promise<void>;
}

export interface App {
  readonly config: Config;
  readonly db: Database;
  readonly secrets: Secrets;
  readonly userApi: FastifyInstance;
  readonly adminApi: FastifyInstance;
  readonly botsApi: FastifyInstance;
  /** The context of the app. */
  readonly ctx: Context;
  readonly user: UserPart;
  readonly panel: PanelPart;
  /** The database and the context of the panels. */
  readonly panelDb: Database;
  readonly panelCtx: Context;
  close(): Promise<void>;
}

export class StartupError extends Error {}

/** Checks that database and secrets file belong together (SPEC Anhang L.7). */
export async function verifySecretsFingerprint(db: Database, secrets: Secrets): Promise<void> {
  const expected = await secretsFingerprint(secrets);
  const row = db.get<{ value: string }>("SELECT value FROM meta WHERE key = 'secrets_fingerprint'");
  if (row === undefined) {
    db.run("INSERT INTO meta (key, value) VALUES ('secrets_fingerprint', ?)", expected);
  } else if (row.value !== expected) {
    throw new StartupError(
      'Die Geheimnis-Datei passt nicht zu dieser Datenbank. Bitte die zugehörige gesicherte Geheimnis-Datei zurückspielen.',
    );
  }
}

/** Opens the game database; on servers its schema must be current already (`cli migrate`). */
async function openGame(config: Config, secrets: Secrets): Promise<Database> {
  const db = openDatabase(config.databaseFile);
  try {
    const migrations = loadMigrations();
    const state = schemaState(db, migrations);
    if (state.kind === 'too_new') {
      throw new StartupError(
        `Die Datenbank (Schema ${state.version}) ist neuer als diese Programmversion (Schema ${state.latest}). Start abgebrochen.`,
      );
    }
    if (state.kind === 'pending') {
      if (config.env === 'production') {
        throw new StartupError(
          `Datenbank-Migrationen stehen aus (Schema ${state.version} → ${state.latest}). Bitte „posteulen-cli migrate“ ausführen.`,
        );
      }
      migrate(db, migrations);
    }
    await verifySecretsFingerprint(db, secrets);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

/** The app: API of the players, event queue, flights, bots, pushes. */
export async function createUserPart(
  config: Config,
  options: ContextOptions = {},
): Promise<UserPart> {
  await opaque.ready;
  const secrets = loadSecrets(config.secretsFile);
  fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
  if (config.env === 'production') shareWithGroup(config.databaseFile);
  const db = await openGame(config, secrets);
  const ctx = await createContext(config, db, secrets, options);
  const userApi = buildApi({
    kind: 'user',
    origin: config.userOrigin,
    db,
    hsts: config.env === 'production',
    logLevel: config.env === 'test' ? undefined : config.logLevel,
    // v0.9: the onion service – only once the server scripts have set up Tor (SPEC 16.5).
    tor:
      config.torOrigin === undefined
        ? undefined
        : { origin: config.torOrigin, enabled: () => torEnabled(db) },
    torOnly: config.torOnly,
  });
  ctx.push = new PushService(ctx, options.pushSender, options.pushTimer);
  ctx.botReplies = new BotReplies(ctx, ctx.ai);
  ctx.centralBots = new CentralRunner(ctx, ctx.ai);
  // v2.0.2: the maintenance mode – the queue rests while one runs (SPEC 13 item 17).
  ctx.maintenance = new Maintenance(ctx);
  ctx.queue.setGate(() => ctx.maintenance.active());
  registerLetterHandlers(ctx);
  registerFlightHandlers(ctx);
  registerBazaarHandlers(ctx);
  registerLifecycleHandlers(ctx);
  // v1.4: holiday mode (SPEC 9.12).
  registerVacationHandlers(ctx);
  registerAccountHandlers(ctx);
  registerBotHandlers(ctx);
  registerReplyHandler(ctx);
  registerCentralHandlers(ctx);
  registerPrivilegeHandlers(ctx);
  // v1.5.3: news from the admin panel for chosen players (SPEC 13 item 16).
  registerAdminInfoHandlers(ctx);
  setAdminInfoNotifier((userId) => ctx.hub.notify(userId, 'system'));
  // v0.8: aunt and uncle are gone – at every start, so also again after a rollback (SPEC Anhang T).
  // v0.8.1: a failure here must never keep the server from starting – it is logged and tried
  // again at the next start (the whole clean-up is one transaction).
  try {
    removeRelatives(ctx);
  } catch (error) {
    logError(
      db,
      {
        component: 'Bots',
        severity: 'error',
        what: 'Tante und Onkel konnten beim Start nicht entfernt werden.',
        cause: error instanceof Error ? error.message : 'Unerwarteter Fehler.',
        action: 'Wird beim nächsten Start erneut versucht. Bitte melden.',
      },
      ctx.now(),
    );
  }
  // Donation requests every five weeks, milestones and gift holidays: handlers first.
  registerDonationHandler(ctx);
  ensureDonationSchedules(ctx);
  registerMilestoneHandler(ctx);
  registerGiftHolidayJob(ctx);
  // The kilometres of the owls and the statistics from stored letters and flights, once.
  backfillFlownKm(ctx);
  backfillStats(ctx, ctx.now());
  // What players see after a start (an Erklärbär for accounts without one – D-82 –, the note
  // about an update, announced badges, milestones, a gift holiday): while a maintenance runs
  // the world rests, so this waits for its end (SPEC 13 item 17).
  const greet = (): void => {
    ensureBotsForAllUsers(ctx);
    sendUpdateNotes(ctx);
    announceAllBadges(ctx, ctx.now());
    initLetterMilestones(ctx);
    initGiftHoliday(ctx);
  };
  if (ctx.maintenance.active()) ctx.maintenance.afterEnd(greet);
  else greet();
  registerGoldJobs(ctx);
  // v2.0.2: the maintenance mode – the gate comes first, before every other route.
  registerMaintenanceGate(userApi, ctx, 'general');
  registerUserRoutes(userApi, ctx);
  await registerContactRoutes(userApi, ctx);
  registerLetterRoutes(userApi, ctx);
  registerDiagnosisRoutes(userApi, ctx);
  registerDraftRoutes(userApi, ctx);
  registerPushRoutes(userApi, ctx);
  registerOwlRoutes(userApi, ctx);
  registerBazaarRoutes(userApi, ctx);
  registerRescueRoutes(userApi, ctx);
  registerGoldRoutes(userApi, ctx);
  registerFlightRoutes(userApi, ctx);
  registerAccountRoutes(userApi, ctx);
  registerBotRoutes(userApi, ctx);

  const inbox = new SignalInbox(ctx);
  return {
    config,
    db,
    secrets,
    ctx,
    userApi,
    inbox,
    async close() {
      inbox.stop();
      ctx.queue.stop();
      ctx.maintenance.stop();
      ctx.push.stop();
      ctx.hub.shutdown();
      await Promise.allSettled([userApi.close()]);
      db.close();
    },
  };
}

/** The panels: admin panel and bots control centre. Everything else they leave to the app. */
export async function createPanelPart(
  config: Config,
  options: ContextOptions = {},
): Promise<PanelPart> {
  await opaque.ready;
  const secrets = loadSecrets(config.secretsFile);
  const panelDb = openPanelDatabase(config);
  let db: Database;
  try {
    if (!panelSchemaCurrent(panelDb))
      throw new StartupError(
        'Die Datenbank der Verwaltung ist nicht auf dem Stand dieser Programmversion. Bitte „posteulen-cli migrate“ ausführen.',
      );
    if (!fs.existsSync(config.databaseFile))
      throw new StartupError(`Datenbank fehlt: ${config.databaseFile}`);
    db = await openGame(config, secrets);
  } catch (error) {
    panelDb.close();
    throw error;
  }
  const outbox = new SignalOutbox(db);
  const ctx = await createContext(config, db, secrets, options, {
    db: panelDb,
    hub: new PanelHub(outbox),
    queue: new PanelQueue(db, options.now ?? Date.now, outbox),
  });
  const hsts = config.env === 'production';
  const logLevel = config.env === 'test' ? undefined : config.logLevel;
  // v1.4: the admin panel and the bots control centre have onion sites of their own (SPEC 16.5).
  const adminApi = buildApi({
    kind: 'admin',
    origin: config.adminOrigin,
    db,
    hsts,
    logLevel,
    tor:
      config.adminTorOrigin === undefined
        ? undefined
        : { origin: config.adminTorOrigin, enabled: () => panelTorEnabled(panelDb, 'admin') },
    torOnly: config.torOnly,
  });
  const botsApi = buildApi({
    kind: 'bots',
    origin: config.botsOrigin,
    db,
    hsts,
    logLevel,
    tor:
      config.botsTorOrigin === undefined
        ? undefined
        : { origin: config.botsTorOrigin, enabled: () => panelTorEnabled(panelDb, 'bots') },
    torOnly: config.torOnly,
  });
  ctx.push = new PanelPush(ctx, outbox);
  ctx.botReplies = new PanelReplies(ctx, outbox);
  ctx.centralBots = new PanelRunner(ctx, outbox);
  ctx.maintenance = new Maintenance(ctx);
  setAdminInfoNotifier((userId) => ctx.hub.notify(userId, 'system'));
  prunePanelSessions(panelDb, ctx.now());
  const pruning = setInterval(() => prunePanelSessions(panelDb, ctx.now()), TIME.HOUR);
  pruning.unref();
  // v1.4.2: a Tor-only instance cannot switch Tor off – also not with a restored backup of an
  // instance that had it switched off (SPEC 16.6).
  if (config.torOnly) keepTorOn(ctx);
  if (config.env === 'production') {
    // v0.9: hand the Tor switch of the admin panel to the root helper (also after a restore).
    syncTorSwitch(ctx);
    // v1.4.3: and the switch of the nightly automatic updates (SPEC 16.3).
    syncAutoUpdateSwitch(ctx);
    // v1.5.3: the switch of the daily check at osv.dev (SPEC 13 item 13).
    syncOsvSwitch(ctx);
  }
  // The control centre rests during a maintenance, the admin panel keeps working.
  registerMaintenanceGate(botsApi, ctx, 'bots');
  registerAdminRoutes(adminApi, ctx);
  registerBotsCentreRoutes(botsApi, ctx);

  return {
    config,
    db,
    panelDb,
    ctx,
    adminApi,
    botsApi,
    outbox,
    async close() {
      clearInterval(pruning);
      ctx.maintenance.stop();
      ctx.hub.shutdown();
      await Promise.allSettled([adminApi.close(), botsApi.close()]);
      db.close();
      panelDb.close();
    },
  };
}

/** Outside of servers the databases come up to date by themselves, in the order of an update. */
function prepareDatabases(config: Config): void {
  fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
  const db = openDatabase(config.databaseFile);
  try {
    // A database that is too new is left alone; opening it then says so.
    if (schemaState(db, loadMigrations()).kind === 'too_new') return;
    const panelDb = openPanelDatabase(config);
    try {
      migratePanel(panelDb, db);
    } finally {
      panelDb.close();
    }
    if (config.env !== 'production') migrate(db);
  } finally {
    db.close();
  }
}

/** Both parts in one process (development, preview, tests). */
export async function createApp(config: Config, options: ContextOptions = {}): Promise<App> {
  loadSecrets(config.secretsFile);
  prepareDatabases(config);
  const user = await createUserPart(config, options);
  let panel: PanelPart;
  try {
    panel = await createPanelPart(config, options);
  } catch (error) {
    await user.close();
    throw error;
  }
  // The news from the error log go straight to the live connections, signals arrive at once.
  setAdminInfoNotifier((userId) => user.ctx.hub.notify(userId, 'system'));
  panel.outbox.delivered = () => user.inbox.drain();
  return {
    config,
    db: user.db,
    secrets: user.secrets,
    userApi: user.userApi,
    adminApi: panel.adminApi,
    botsApi: panel.botsApi,
    ctx: user.ctx,
    user,
    panel,
    panelDb: panel.panelDb,
    panelCtx: panel.ctx,
    async close() {
      panel.outbox.delivered = undefined;
      await panel.close();
      await user.close();
    },
  };
}

/** Starts background work: event queue (with daily jobs) and pending pushes. */
export function startUserWorkers(part: UserPart): void {
  const { ctx } = part;
  // v2.0.2: first the maintenance (a running one keeps the queue resting).
  ctx.maintenance.start();
  ctx.queue.start();
  ctx.botReplies.kick();
  ctx.centralBots.kick();
  ctx.push.resendPending(ctx.now());
  part.inbox.start();
}

export function startPanelWorkers(part: PanelPart): void {
  part.ctx.maintenance.start();
}

export function startWorkers(app: App): void {
  startUserWorkers(app.user);
  startPanelWorkers(app.panel);
}

/** v3.2.0 (SPEC 6, 16.2): on servers Unix sockets only Caddy can open, else TCP on loopback. */
function target(config: Config, port: number, socket: string): ListenTarget {
  return config.socketDir === undefined
    ? { host: config.host, port }
    : { path: path.join(config.socketDir, socket) };
}

export async function listenUser(part: UserPart): Promise<void> {
  const { config, userApi } = part;
  await listenApi(userApi, target(config, config.userPort, SOCKETS.user));
  if (config.torOrigin !== undefined)
    await listenTor(userApi, target(config, config.torPort, SOCKETS.userTor));
}

export async function listenPanel(part: PanelPart): Promise<void> {
  const { config, adminApi, botsApi } = part;
  await listenApi(adminApi, target(config, config.adminPort, SOCKETS.admin));
  if (config.adminTorOrigin !== undefined)
    await listenTor(adminApi, target(config, config.adminTorPort, SOCKETS.adminTor));
  await listenApi(botsApi, target(config, config.botsPort, SOCKETS.bots));
  if (config.botsTorOrigin !== undefined)
    await listenTor(botsApi, target(config, config.botsTorPort, SOCKETS.botsTor));
}

export async function listen(app: App): Promise<void> {
  await listenUser(app.user);
  await listenPanel(app.panel);
}
