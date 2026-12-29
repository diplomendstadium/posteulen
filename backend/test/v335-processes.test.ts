/**
 * v3.3.5: admin panel and bots control centre as a process of their own (SPEC 3, 16.2, audit
 * S-01). `testApp` already runs both parts with separate contexts and database connections – here
 * are the things that belong to the separation itself, last with two real processes.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { TIME } from '@posteulen/shared/constants.ts';
import { adminExists, setInitialAdminPassword } from '../src/admin/admin-auth.ts';
import { createApp, createPanelPart, StartupError } from '../src/app.ts';
import { twoFactorActive } from '../src/auth/two-factor.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db/database.ts';
import { loadMigrations, migrate } from '../src/db/migrate.ts';
import { migratePanel, openPanelDatabase } from '../src/db/panel-db.ts';
import { SignalInbox, SignalOutbox } from '../src/events/signals.ts';
import { createSecretsFileIfMissing, loadSecrets } from '../src/secrets.ts';
import { panelTorEnabled, setPanelTorEnabled, syncTorSwitch } from '../src/ops/tor.ts';
import { panelAgent, person, testApp, type TestApp } from './auth-helpers.ts';
import { tempDir } from './helpers.ts';

const REPO = path.resolve(import.meta.dirname, '../..');
const read = (file: string): string => fs.readFileSync(path.join(REPO, file), 'utf8');

const open: { close(): Promise<void> }[] = [];
afterEach(async () => {
  while (open.length > 0) await open.pop()?.close();
});
async function start(options: Parameters<typeof testApp>[0] = {}): Promise<TestApp> {
  const app = await testApp(options);
  open.push(app);
  return app;
}

/** An instance as version 3.3.4 left it: one database, with the access data of both panels. */
async function oldInstance() {
  const dir = tempDir();
  const config = loadConfig({
    POSTEULEN_ENV: 'test',
    POSTEULEN_DATA_DIR: path.join(dir, 'data'),
    POSTEULEN_SECRETS_FILE: path.join(dir, 'secrets.json'),
    POSTEULEN_DOMAIN: 'posteulen.test',
  });
  await createSecretsFileIfMissing(config.secretsFile);
  fs.mkdirSync(config.dataDir, { recursive: true });
  const db = openDatabase(config.databaseFile);
  migrate(db, loadMigrations().slice(0, 41));
  const setup = loadSecrets(config.secretsFile).opaqueServerSetup;
  await setInitialAdminPassword(db, setup, 'admin');
  await setInitialAdminPassword(db, setup, 'bots_admin');
  db.run('UPDATE admin SET must_change_password = 0');
  db.run("INSERT INTO admin_sessions VALUES (x'01', 1, 1)");
  db.run(
    "INSERT INTO two_factor (subject, user_id, secret, since, last_step, backup) VALUES ('admin', NULL, x'aa', 5, 6, '[\"b\"]')",
  );
  for (const [key, value] of [
    ['auto_update', '0'],
    ['osv_check', '0'],
    ['tor_bots_enabled', '0'],
    ['registration_mode', 'invite'],
  ] as const)
    db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
  return { config, db };
}

describe('taking over the access data (SPEC 16.3, L.3)', () => {
  it('passwords, second factor and switches move; nothing of them stays in the game database', async () => {
    const { config, db } = await oldInstance();
    const before = db.get('SELECT * FROM admin');
    const panelDb = openPanelDatabase(config);
    expect(migratePanel(panelDb, db)).toEqual({ applied: [1], imported: true });
    migrate(db);
    expect(panelDb.get('SELECT * FROM admin')).toEqual(before);
    expect(adminExists(panelDb, 'bots_admin')).toBe(true);
    expect(panelDb.get('SELECT * FROM two_factor')).toMatchObject({
      subject: 'admin',
      since: 5,
      last_step: 6,
      backup: '["b"]',
    });
    // Everybody signs in to the panels once more.
    expect(panelDb.get('SELECT 1 FROM admin_sessions')).toBeUndefined();
    const left = db
      .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((row) => row.name);
    for (const table of ['admin', 'admin_sessions', 'bots_admin', 'bots_admin_sessions'])
      expect(left).not.toContain(table);
    expect(db.get('SELECT 1 FROM two_factor')).toBeUndefined();
    expect(
      db.all("SELECT key, value FROM settings WHERE key IN ('auto_update', 'osv_check')"),
    ).toEqual([]);
    const settings = Object.fromEntries(
      panelDb
        .all<{ key: string; value: string }>('SELECT key, value FROM settings')
        .map((row) => [row.key, row.value]),
    );
    expect(settings).toEqual({
      auto_update: '0',
      osv_check: '0',
      tor_bots_enabled: '0',
      imported: '1',
    });
    db.close();
    panelDb.close();
    open.push(await createApp(config));
  });

  it('happens once only: a password written into the game database later opens nothing', async () => {
    const { config, db } = await oldInstance();
    const panelDb = openPanelDatabase(config);
    migratePanel(panelDb, db);
    const access = panelDb.get('SELECT * FROM admin');
    panelDb.run('DELETE FROM bots_admin');
    // Whoever took over the app writes access data of their own there.
    db.run("UPDATE admin SET opaque_record = 'attacker'");
    db.run("UPDATE bots_admin SET opaque_record = 'attacker'");
    expect(migratePanel(panelDb, db)).toEqual({ applied: [], imported: false });
    expect(panelDb.get('SELECT * FROM admin')).toEqual(access);
    expect(adminExists(panelDb, 'bots_admin')).toBe(false);
    db.close();
    panelDb.close();
  });

  it('on a new server there is nothing to take over; the panel needs both databases', async () => {
    const dir = tempDir();
    const secretsFile = path.join(dir, 'secrets.json');
    await createSecretsFileIfMissing(secretsFile);
    const config = loadConfig({
      POSTEULEN_ENV: 'production',
      POSTEULEN_DATA_DIR: path.join(dir, 'data'),
      POSTEULEN_SECRETS_FILE: secretsFile,
      POSTEULEN_DOMAIN: 'posteulen.test',
    });
    await expect(createPanelPart(config)).rejects.toBeInstanceOf(StartupError);
    const db = openDatabase(config.databaseFile);
    migrate(db);
    const panelDb = openPanelDatabase(config);
    expect(migratePanel(panelDb, db)).toEqual({ applied: [1], imported: false });
    db.close();
    panelDb.close();
    open.push(await createPanelPart(config));
  });
});

describe('two contexts, one world', () => {
  it('the app has neither the access data nor a way to the root helpers', async () => {
    const app = await start();
    expect(app.ctx.panelDb).toBeUndefined();
    for (const forbidden of [
      () => twoFactorActive(app.ctx, 'admin'),
      () => syncTorSwitch(app.ctx),
      () => setPanelTorEnabled(app.ctx, 'admin', false),
    ])
      expect(forbidden).toThrow('only the panel process');
    // A switch changed in the game database does not count.
    setPanelTorEnabled(app.panelCtx, 'admin', false);
    app.db.run("UPDATE settings SET value = '1' WHERE key = 'tor_admin_enabled'");
    expect(panelTorEnabled(app.panelDb, 'admin')).toBe(false);
    // At the next start of the panel process the copy for the app is right again.
    syncTorSwitch(app.panelCtx);
    expect(panelTorEnabled(app.db, 'admin')).toBe(false);
  });

  it('what the panel does reaches the app within a second – also from another process', async () => {
    const app = await start();
    const anna = await person(app, 'Anna');
    app.panel.outbox.delivered = undefined; // As with two processes: only the database connects them.
    app.user.inbox.start();
    const hints: string[] = [];
    app.ctx.hub.notify = (user, ...topics) => void hints.push(`${user}:${topics.join()}`);
    app.ctx.hub.notifyAll = (...topics) => void hints.push(`*:${topics.join()}`);
    let kicked = 0;
    app.ctx.centralBots.kick = () => void kicked++;
    const admin = await panelAgent(app);
    const answer = await admin.json('POST', '/api/broadcasts', { text: 'Hallo zusammen' });
    expect(answer).toMatchObject({ status: 200, body: { recipients: 1 } });
    expect(hints).toEqual([]);
    app.panelCtx.centralBots.kick();
    await expect.poll(() => hints.length, { timeout: 3_000 }).toBeGreaterThan(0);
    expect(hints.join(' ')).toContain(`${anna.id}:`);
    expect(kicked).toBe(1);
    expect(app.db.get('SELECT 1 FROM panel_signals')).toBeUndefined();
    app.user.inbox.stop();
  });

  it('one step of the panel is one row; damaged rows are dropped without harm', async () => {
    const app = await start();
    app.panel.outbox.delivered = undefined;
    const outbox = new SignalOutbox(app.panel.db);
    outbox.hint('a', ['news']);
    outbox.hint('a', ['chats', 'news']);
    outbox.hint(null, ['banners']);
    outbox.pushNotification('p');
    outbox.ask('wake');
    await Promise.resolve();
    const rows = app.db.all<{ body: string }>('SELECT body FROM panel_signals');
    expect(rows.map((row) => JSON.parse(row.body) as unknown)).toEqual([
      {
        wake: true,
        central: false,
        replies: false,
        push: ['p'],
        hints: [
          { user: 'a', topics: ['news', 'chats'] },
          { user: null, topics: ['banners'] },
        ],
      },
    ]);
    app.db.run('DELETE FROM panel_signals');
    for (const body of ['', '{', '[]', '{"wake":1}'])
      app.db.run('INSERT INTO panel_signals (body) VALUES (?)', body);
    new SignalInbox(app.ctx).drain();
    expect(app.db.get('SELECT 1 FROM panel_signals')).toBeUndefined();
  });

  it('an event the panel cancels at the last moment does not run any more', async () => {
    const app = await start();
    let ran = 0;
    app.ctx.queue.on('test', () => void ran++);
    app.ctx.queue.schedule('test', 'x', app.clock.now);
    const { transaction } = app.db;
    // Between the look at the due event and its transaction, the panel deletes it.
    app.ctx.db.transaction = (work) => {
      app.panel.db.run("DELETE FROM scheduled_events WHERE type = 'test'");
      app.ctx.db.transaction = transaction;
      return transaction(work);
    };
    app.ctx.queue.runDue();
    expect(ran).toBe(0);
  });

  it('a maintenance: planned in the panel, carried out by both, the backup only by the panel', async () => {
    const app = await start({ env: { POSTEULEN_ENV: 'development' } });
    Object.assign(app.config, { env: 'production' });
    const { maintenanceBackupFile } = app.config;
    let closed = 0;
    app.ctx.hub.closeAll = () => void closed++;
    let caughtUp = 0;
    app.ctx.maintenance.start();
    app.panelCtx.maintenance.start();
    app.panelCtx.maintenance.plan({
      startsAt: null,
      endsAt: app.clock.now + TIME.HOUR,
      announceAt: null,
    });
    await Promise.resolve();
    expect(app.ctx.maintenance.active()).toBe(true);
    expect(closed).toBe(1);
    expect(fs.existsSync(maintenanceBackupFile)).toBe(true);
    // The app alone never asks a root helper.
    fs.rmSync(maintenanceBackupFile);
    app.ctx.maintenance.afterEnd(() => caughtUp++);
    app.panelCtx.maintenance.endNow();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(app.ctx.maintenance.active()).toBe(false);
    expect(caughtUp).toBe(1);
    // It begins while only the app looks: the panel asks for the backup as soon as it does.
    app.panelCtx.maintenance.plan({
      startsAt: app.clock.now + TIME.HOUR,
      endsAt: app.clock.now + 2 * TIME.HOUR,
      announceAt: null,
    });
    app.clock.now += TIME.HOUR;
    expect(app.ctx.maintenance.active()).toBe(true);
    expect(closed).toBe(2);
    expect(fs.existsSync(maintenanceBackupFile)).toBe(false);
    expect(app.panelCtx.maintenance.active()).toBe(true);
    expect(fs.existsSync(maintenanceBackupFile)).toBe(true);
  });
});

describe('two services (SPEC 16.2)', () => {
  const app = read('deploy/systemd/posteulen.service');
  const panel = read('deploy/systemd/posteulen-panel.service');

  it('own user, own sockets, own files; the app does not even see them', () => {
    expect(panel).toMatch(
      /^User=posteulen-panel\nGroup=posteulen-panel\nSupplementaryGroups=posteulen$/m,
    );
    expect(panel).toMatch(/^Environment=POSTEULEN_SOCKET_DIR=\/run\/posteulen-panel$/m);
    expect(panel).toMatch(/^Environment=POSTEULEN_PANEL_DIR=\/var\/lib\/posteulen-panel$/m);
    expect(panel).toMatch(/^ExecStart=.*\/main-panel\.ts$/m);
    expect(panel).toMatch(/^PartOf=posteulen\.service$/m);
    expect(app).toMatch(/^Wants=.*posteulen-panel\.service$/m);
    expect(app).toMatch(
      /^InaccessiblePaths=-\/var\/lib\/posteulen-panel -\/run\/posteulen-panel$/m,
    );
    expect(app).not.toMatch(/^(ReadWritePaths|Environment)=.*posteulen-panel/m);
  });

  it('is hardened like the app', () => {
    const block = (unit: string): string[] =>
      unit
        .slice(unit.indexOf('# Härtung'))
        .split('\n')
        .filter((line) => /^[A-Z]\w+=/.test(line) && !/Paths=|^WantedBy=/.test(line));
    expect(block(panel).length).toBeGreaterThan(20);
    expect(block(panel)).toEqual(block(app));
  });

  it('every trigger of a root helper lies in the directory of the panel', () => {
    for (const unit of fs.readdirSync(path.join(REPO, 'deploy/systemd')))
      for (const [, file] of read(`deploy/systemd/${unit}`).matchAll(
        /^Path(?:Exists|Modified|Changed)=(.*)$/gm,
      ))
        expect(file).toMatch(/^\/var\/lib\/posteulen-panel\//);
    // Whoever reads a switch looks there, too: the VM test found the start lock of Tor in the old place.
    const old = /\/var\/lib\/posteulen\/(tor|osv|auto-update|ioc-accept|maintenance)/;
    for (const unit of fs.readdirSync(path.join(REPO, 'deploy/systemd')))
      expect(read(`deploy/systemd/${unit}`), unit).not.toMatch(old);
    const lib = read('deploy/lib.sh');
    for (const name of [
      'TOR_SWITCH',
      'TOR_SWITCH_ADMIN',
      'TOR_SWITCH_BOTS',
      'TOR_APPLY',
      'AUTO_UPDATE_SWITCH',
      'OSV_SWITCH',
      'IOC_ACCEPT',
    ])
      expect(lib).toMatch(new RegExp(`^readonly PE_${name}=\\$PE_PANEL/`, 'm'));
    const { dataDir, panelDir, ...config } = loadConfig({
      POSTEULEN_DATA_DIR: '/data',
      POSTEULEN_PANEL_DIR: '/panel',
      POSTEULEN_DOMAIN: 'posteulen.test',
    });
    expect([dataDir, panelDir]).toEqual(['/data', '/panel']);
    for (const file of [
      config.torSwitchFile,
      config.torApplyFile,
      config.torPanelSwitchFiles.admin,
      config.torPanelSwitchFiles.bots,
      config.autoUpdateSwitchFile,
      config.osvSwitchFile,
      config.iocAcceptFile,
      config.maintenanceBackupFile,
      config.panelDatabaseFile,
    ])
      expect(file).toMatch(/^\/panel\//);
  });

  it('going back to an older version also puts back the units of its Tor switches', () => {
    const update = read('deploy/update.sh');
    const restore = update.slice(
      update.indexOf('restore() {'),
      update.indexOf('restore_panel() {'),
    );
    expect(restore).toContain('restore_tor_units "$release"');
    const units = update.split('restore_tor_units() {')[1]!.split('\n}')[0]!;
    // Everything `tor.sh` installs, so that nothing keeps watching the place of the other version.
    for (const [, unit] of read('deploy/tor.sh').matchAll(
      /(posteulen-tor[\w-]*\.(?:path|service))(?= |;)/g,
    ))
      expect(units).toContain(unit);
    expect(units).toContain('tor-posteulen.conf');
  });

  it('accounts of the panels are made and reset only as its user', () => {
    const cli = read('deploy/posteulen-cli');
    expect(cli).toMatch(
      /admin-init \| admin-reset \| bots-init \| bots-reset \| panel-\*\) as_panel /,
    );
    for (const script of ['deploy/install.sh', 'deploy/update.sh']) {
      expect(read(script)).not.toMatch(/as_service node [^\n]*(admin|bots)-init/);
      expect(read(script)).toMatch(/as_panel node [^\n]*admin-init/);
    }
    // The access data move before the migration that deletes them in the game database.
    const both = read('deploy/lib.sh').split('migrate_databases() {')[1]!;
    expect(both.indexOf('panel-migrate')).toBeLessThan(
      both.indexOf('&& as_service node "$cli" migrate'),
    );
  });
});

/** GET over a Unix socket. */
const get = (socketPath: string, url: string) =>
  new Promise<{ status: number; body: string }>((resolve, reject) => {
    http
      .get({ socketPath, path: url, timeout: 2_000 }, (response) => {
        let body = '';
        response.on('data', (chunk) => (body += chunk));
        response.on('end', () => resolve({ status: response.statusCode ?? 0, body }));
      })
      .on('error', reject);
  });

describe('two real processes', () => {
  it('start like on a server, share the database and stop in good order', async () => {
    const dir = tempDir();
    const run = (name: string) => path.join(dir, name);
    fs.mkdirSync(run('app'));
    fs.mkdirSync(run('panel-sockets'));
    const env = {
      PATH: process.env['PATH'],
      POSTEULEN_ENV: 'production',
      POSTEULEN_DOMAIN: 'posteulen.test',
      POSTEULEN_DATA_DIR: run('data'),
      POSTEULEN_PANEL_DIR: run('panel'),
      POSTEULEN_STATUS_DIR: run('status'),
      POSTEULEN_SECRETS_FILE: run('secrets.json'),
      POSTEULEN_LOG_LEVEL: 'error',
    };
    const cli = (...args: string[]) => {
      const result = spawnSync(process.execPath, ['backend/src/cli.ts', ...args], {
        cwd: REPO,
        env,
        encoding: 'utf8',
      });
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
      return result.stdout;
    };
    cli('setup');
    cli('migrate');
    cli('panel-migrate');
    expect(cli('admin-init')).toMatch(/^ADMIN-ERSTPASSWORT: /);
    expect(cli('admin-init')).toMatch(/unverändert/);
    // Shared through the group, the access data only for their owner – whatever the umask is.
    const mode = (file: string) => (fs.statSync(run(file)).mode & 0o777).toString(8);
    expect(mode('data/posteulen.sqlite')).toBe('660');
    expect(mode('panel/panel.sqlite')).toBe('600');

    const errors: string[] = [];
    const children: ChildProcess[] = [];
    const spawnServer = (script: string, socketDir: string): void => {
      const child = spawn(
        '/bin/sh',
        ['-c', `umask 077; exec "$0" "backend/src/${script}"`, process.execPath],
        {
          cwd: REPO,
          env: { ...env, POSTEULEN_SOCKET_DIR: run(socketDir) },
        },
      );
      child.stderr.on('data', (chunk) => errors.push(String(chunk)));
      children.push(child);
    };
    try {
      spawnServer('main.ts', 'app');
      spawnServer('main-panel.ts', 'panel-sockets');
      const health = (socket: string) =>
        get(run(socket), '/api/health').then(
          (answer) => (JSON.parse(answer.body) as { api: string }).api,
          () => '',
        );
      for (const [socket, api] of [
        ['app/user.sock', 'user'],
        ['panel-sockets/admin.sock', 'admin'],
        ['panel-sockets/bots.sock', 'bots'],
      ] as const)
        await expect.poll(() => health(socket), { timeout: 15_000 }).toBe(api);
      expect(fs.readdirSync(run('app'))).toEqual(['user.sock']);
      expect(fs.readFileSync(run('panel/auto-update-switch'), 'utf8')).toBe('on\n');
      expect(fs.readdirSync(run('data')).filter((name) => /switch|apply/.test(name))).toEqual([]);
      for (const file of ['posteulen.sqlite', 'posteulen.sqlite-wal', 'posteulen.sqlite-shm'])
        expect(mode(`data/${file}`)).toBe('660');

      // The process of the app takes a signal another process has written.
      const db = openDatabase(run('data/posteulen.sqlite'));
      new SignalOutbox(db).ask('wake');
      await Promise.resolve();
      expect(db.get('SELECT 1 FROM panel_signals')).toBeDefined();
      await expect
        .poll(() => db.get('SELECT 1 FROM panel_signals'), { timeout: 5_000 })
        .toBeUndefined();
      db.close();
    } finally {
      const ended = children.map((child) => new Promise((resolve) => child.on('exit', resolve)));
      for (const child of children) child.kill('SIGTERM');
      expect(await Promise.all(ended)).toEqual([0, 0]);
    }
    expect(errors.join('')).toBe('');
  }, 40_000);
});
