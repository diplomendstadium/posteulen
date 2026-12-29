/**
 * v3.2.0: the findings of the external audit of 3.1.1 (audits/, CHANGELOG). Each test fails
 * without its fix (counter-check).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPERATIONS, TIME } from '@posteulen/shared/constants.ts';
import * as client from '@posteulen/shared/crypto/opaque-client.ts';
import { rewrapMasterKey } from '@posteulen/shared/crypto/keypackage.ts';
import { toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { WRAPPED_KEY_BYTES } from '@posteulen/shared/crypto/hpke.ts';
import { ciphertextBytes, sealLetter } from '@posteulen/shared/crypto/letter.ts';
import { setInitialAdminPassword } from '../src/admin/admin-auth.ts';
import { purgeIfIdle } from '../src/accounts/lifecycle.ts';
import { aiTextOf } from '../src/bots/filter.ts';
import { onGrid } from '../src/central/routes.ts';
import { listen } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import type { TransportToken } from '../src/context.ts';
import { openDatabase } from '../src/db/database.ts';
import { checkLetters } from '../src/flights/transport.ts';
import { errorTrace, trustedProxy } from '../src/http/server.ts';
import { loggerOptions } from '../src/log.ts';
import { generateCaddyfile } from '../src/ops/caddyfile.ts';
import { EventQueue } from '../src/queue/queue.ts';
import { createSecretsFileIfMissing, loadSecrets } from '../src/secrets.ts';
import { ipKey } from '../src/security/ip.ts';
import { tempDir } from './helpers.ts';
import {
  ADMIN_ORIGIN,
  Agent,
  USER_ORIGIN,
  buyOwl,
  couple,
  person,
  register,
  setGold,
  login,
  testApp,
  type SentPush,
  type TestApp,
} from './auth-helpers.ts';

const REPO = path.resolve(import.meta.dirname, '../..');

let app: TestApp & { pushes: SentPush[] };
beforeEach(async () => {
  app = await testApp();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await app.ctx.centralBots.idle();
  await app.close();
});

// ── Background work (B-02, B-04) ──────────────────────────────────────────────────────────

describe('the event queue (audit B-02, B-04)', () => {
  it('a daily job never runs for today before its hour (catch-up after downtime)', () => {
    const ran: string[] = [];
    app.ctx.queue.registerDaily({
      name: 'v320',
      hourUtc: 10,
      catchUpEveryDay: false,
      run: (day) => ran.push(day),
    });
    const first = Date.UTC(2026, 10, 10, 10);
    app.db.run(
      "INSERT INTO scheduled_events (due_at, logical_at, type, ref) VALUES (?, ?, 'daily:v320', 'v320')",
      first,
      first,
    );
    // Back after two days, at 08:00 – today's 10:00 has not come yet.
    app.clock.now = Date.UTC(2026, 10, 12, 8);
    app.ctx.queue.runDue();
    expect(ran).toEqual(['2026-11-11']);
    const next = app.db.get<{ due_at: number }>(
      "SELECT due_at FROM scheduled_events WHERE type = 'daily:v320'",
    );
    expect(next?.due_at).toBe(Date.UTC(2026, 10, 12, 10));
  });

  it('a closed gate (maintenance) does not arm a timer of 0 ms', () => {
    const queue = new EventQueue(app.db, () => app.clock.now);
    queue.setGate(() => true);
    app.db.run(
      "INSERT INTO scheduled_events (due_at, logical_at, type, ref) VALUES (1, 1, 'nothing', 'x')",
    );
    const timers = vi.spyOn(globalThis, 'setTimeout');
    queue.start();
    queue.stop();
    const delays = timers.mock.calls.map((call) => call[1]);
    expect(delays).toContain(OPERATIONS.WORKER_MAX_SLEEP_MS);
    expect(delays).not.toContain(0);
  });
});

// ── Letters and flights (B-01, B-05) ──────────────────────────────────────────────────────

describe('transport of letters (audit B-05)', () => {
  it('the same prepared letter twice is a 400, not a failed insert', () => {
    const letter = (id: string) => ({ letterId: id, recipientId: 'r'.repeat(22), sentAt: 1 });
    const token = {
      parchment: 'small',
      letters: [letter('a'.repeat(22)), letter('b'.repeat(22))],
    } as unknown as TransportToken;
    const item = {
      letterId: 'a'.repeat(22),
      ciphertext: toBase64Url(new Uint8Array(ciphertextBytes('small'))),
      wrapRecipient: toBase64Url(new Uint8Array(WRAPPED_KEY_BYTES)),
      wrapSender: toBase64Url(new Uint8Array(WRAPPED_KEY_BYTES)),
    };
    expect(() => checkLetters(app.ctx, token, [item, item])).toThrow('bad_request');
  });

  it('a malformed request does not use up the prepared delivery', async () => {
    const anna = await person(app, 'Anna');
    const ben = await person(app, 'Ben');
    await couple(anna, ben);
    setGold(app, anna, 1000);
    const owlId = await buyOwl(app, anna);
    const prepared = await anna.agent.json<{
      token: string;
      letters: { letterId: string; sentAt: number }[];
    }>('POST', '/api/letters/prepare', { recipients: [ben.id], parchment: 'small', owlId });
    expect(prepared.status, JSON.stringify(prepared.body)).toBe(200);
    const letter = prepared.body.letters[0]!;
    const sealed = await sealLetter(
      {
        letterId: letter.letterId,
        senderId: anna.id,
        recipientId: ben.id,
        sentAt: letter.sentAt,
        kind: 'letter',
        parchment: 'small',
      },
      'Hallo!',
      {
        senderEd25519Secret: anna.identity.ed25519Secret,
        senderKemPublic: null,
        recipientKemPublic: null,
        senderX25519Public: anna.identity.x25519Public,
        recipientX25519Public: ben.identity.x25519Public,
      },
    );
    const item = {
      letterId: letter.letterId,
      ciphertext: toBase64Url(sealed.ciphertext),
      wrapRecipient: toBase64Url(sealed.wrapRecipient),
      wrapSender: toBase64Url(sealed.wrapSender),
    };
    const send = (items: (typeof item)[]) =>
      anna.agent.json('POST', '/api/letters/send', { token: prepared.body.token, items });
    expect((await send([item, item])).status).toBe(400);
    const sent = await send([item]);
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    // Used up after the delivery started: a repetition finds no prepared delivery.
    expect((await send([item])).status).toBe(410);
  });
});

// ── Deleting an account (B-06, S-16) ──────────────────────────────────────────────────────

describe('deleting an account (audit B-06, S-16)', () => {
  it('the letters with the bots and their plans go, too', async () => {
    const anna = await person(app, 'Anna');
    // The Erklärbär's welcome letter is there, its further letters are planned.
    const bot = app.db.get<{ id: string }>('SELECT id FROM bots WHERE owner_id = ?', anna.id)!;
    const count = () =>
      app.db.get<{ n: number }>(
        'SELECT COUNT(*) AS n FROM letters WHERE plaintext IS NOT NULL AND (sender_id = ? OR recipient_id = ?)',
        anna.id,
        anna.id,
      )?.n;
    expect(count()).toBeGreaterThan(0);
    app.db.run("UPDATE users SET state = 'deleting' WHERE id = ?", anna.id);
    const closed = vi.spyOn(app.ctx.hub, 'close');
    expect(purgeIfIdle(app.ctx, anna.id)).toBe(true);
    expect(count()).toBe(0);
    expect(
      app.db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM scheduled_events WHERE type LIKE 'bot!_%' ESCAPE '!' AND ref LIKE ?",
        `${bot.id}%`,
      )?.n,
    ).toBe(0);
    void closed;
  });

  it('a bot row removed by CASCADE takes its letters along (migration 0036)', async () => {
    const anna = await person(app, 'Anna');
    const bot = app.db.get<{ id: string }>('SELECT id FROM bots WHERE owner_id = ?', anna.id)!;
    app.db.run('DELETE FROM bots WHERE id = ?', bot.id);
    expect(
      app.db.get<{ n: number }>(
        'SELECT COUNT(*) AS n FROM letters WHERE sender_id = ? OR recipient_id = ?',
        bot.id,
        bot.id,
      )?.n,
    ).toBe(0);
  });
});

// ── Bots (B-07, B-11) ─────────────────────────────────────────────────────────────────────

describe('bots (audit B-07, B-11)', () => {
  it('the control centre places bot owls only on a coarse grid', () => {
    expect(onGrid(52.52)).toBe(52.5);
    expect(onGrid(53.99)).toBe(53.5);
    expect(onGrid(-0.3)).toBe(-0.5);
  });

  it('a letter that reads like a marker is a letter, not the used-up quota', async () => {
    const filtered = await aiTextOf(
      app.ctx,
      { complete: async () => 'limit', listModels: async () => [] },
      { routes: [{ provider: 'openai', key: 'key', model: 'model', zdr: false }] },
      { plaintext: 'limit' },
      'explainer',
    );
    expect(filtered).toEqual({ text: 'limit' });
  });
});

// ── Bazaar (B-12) ─────────────────────────────────────────────────────────────────────────

describe('the database guards its rules (audit B-12)', () => {
  it('an owl is offered in the bazaar at most once', async () => {
    const anna = await person(app, 'Anna');
    setGold(app, anna, 200);
    const owl = { id: await buyOwl(app, anna) };
    const offer = (id: string) =>
      app.db.run(
        `INSERT INTO bazaar_offers (id, user_id, owl_id, want_sex, created_at, expires_at)
         VALUES (?, ?, ?, 'f', 1, 2)`,
        id,
        anna.id,
        owl.id,
      );
    offer('o1');
    expect(() => offer('o2')).toThrow(/UNIQUE/);
  });
});

// ── Logging (B-14) ────────────────────────────────────────────────────────────────────────

describe('logging (audit B-14)', () => {
  it('errors are logged without their message', () => {
    const trace = errorTrace(new Error('Name: Geheime Eule, Passwort: 1234'));
    expect(JSON.stringify(trace)).not.toContain('Geheime');
    expect(trace.name).toBe('Error');
    const redact = (loggerOptions('info') as { redact: { paths: string[] } }).redact.paths;
    expect(redact).toEqual(expect.arrayContaining(['err.message', 'err.stack']));
  });
});

// ── Maintenance (S-11) ────────────────────────────────────────────────────────────────────

describe('maintenance stops all background work (audit S-11)', () => {
  it('work for after the maintenance waits until it ends', async () => {
    const now = app.clock.now;
    app.ctx.maintenance.plan({ startsAt: null, endsAt: now + TIME.HOUR, announceAt: null });
    expect(app.ctx.maintenance.active()).toBe(true);
    let ran = 0;
    app.ctx.maintenance.afterEnd(() => ran++);
    await Promise.resolve();
    expect(ran).toBe(0);
    app.ctx.maintenance.endNow();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ran).toBe(1);
  });

  it('no push notification goes out during a maintenance', async () => {
    const anna = await person(app, 'Anna');
    app.db.run(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, created_at)
       VALUES (?, 'https://push.example/x', ?, ?, 1)`,
      anna.id,
      'A'.repeat(87),
      'A'.repeat(22),
    );
    app.ctx.maintenance.plan({
      startsAt: null,
      endsAt: app.clock.now + TIME.HOUR,
      announceAt: null,
    });
    const after: (() => void)[] = [];
    app.db.transaction(() =>
      app.ctx.push.notify(anna.id, 'deletion_warning', null, app.clock.now, (w) => after.push(w)),
    );
    for (const work of after) work();
    await app.ctx.push.idle();
    expect(app.pushes).toEqual([]);
    // The end of the maintenance sends what waited.
    app.ctx.maintenance.endNow();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await app.ctx.push.idle();
    expect(app.pushes).toHaveLength(1);
  });
});

// ── Accounts and sessions (S-13, S-15, S-16) ──────────────────────────────────────────────

describe('accounts and sessions (audit S-13, S-16)', () => {
  async function reauth(a: Agent, password: string) {
    const start = client.startLogin(password);
    const first = await a.json<{ attemptId: string; loginResponse: string }>(
      'POST',
      '/api/reauth/start',
      { purpose: 'password', startLoginRequest: start.request },
    );
    const result = client.finishLogin(password, start.state, first.body.loginResponse)!;
    const second = await a.json<{ token: string }>('POST', '/api/reauth/finish', {
      attemptId: first.body.attemptId,
      finishLoginRequest: result.finishRequest,
    });
    return { ...second.body, exportKey: result.exportKey };
  }

  it('a new password removes the push subscription of the old devices', async () => {
    const password = 'ein sehr langes Passwort';
    const next = 'ein neues sehr langes Passwort';
    const agent = new Agent(app.userApi, USER_ORIGIN);
    const reg = await register(agent, 'Paula', password);
    await login(agent, 'Paula', password);
    app.db.run(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, created_at)
       VALUES (?, 'https://push.example/x', ?, ?, 1)`,
      reg.account!.userId,
      'A'.repeat(87),
      'A'.repeat(22),
    );
    const re = await reauth(agent, password);
    const start = client.startRegistration(next);
    const response = await agent.json<{ registrationResponse: string }>(
      'POST',
      '/api/password/start',
      { token: re.token, registrationRequest: start.request },
    );
    const finish = client.finishRegistration(next, start.state, response.body.registrationResponse);
    const keyPackage = await rewrapMasterKey(
      reg.account!.userId,
      reg.account!.keyPackage,
      re.exportKey,
      finish.exportKey,
    );
    const done = await agent.json('POST', '/api/password/finish', {
      token: re.token,
      registrationRecord: finish.record,
      keyPackage,
    });
    expect(done.status).toBe(200);
    expect(app.db.get('SELECT 1 FROM push_subscriptions')).toBeUndefined();
  });

  it('a live connection ends with its session at the next heartbeat', () => {
    const ended: string[] = [];
    const stream = (name: string) =>
      ({
        write: () => true,
        end: () => ended.push(name),
        on: () => undefined,
      }) as unknown as import('node:http').ServerResponse;
    let valid = true;
    app.ctx.hub.add('u1', stream('mit'), () => valid);
    app.ctx.hub.add('u1', stream('ohne'));
    app.ctx.hub.beat();
    expect(ended).toEqual([]);
    valid = false;
    app.ctx.hub.beat();
    expect(ended).toEqual(['mit']);
    expect(app.ctx.hub.connected('u1')).toBe(1);
  });

  it('a panel has one session: a new login ends the older one', async () => {
    await client.ready();
    const password = await setInitialAdminPassword(app.panelDb, app.secrets.opaqueServerSetup);
    app.panelDb.run('UPDATE admin SET must_change_password = 0');
    const panelLogin = async (agent: Agent) => {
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
    };
    const first = new Agent(app.adminApi, ADMIN_ORIGIN);
    const second = new Agent(app.adminApi, ADMIN_ORIGIN);
    await panelLogin(first);
    expect((await first.request('GET', '/api/stats')).statusCode).toBe(200);
    await panelLogin(second);
    expect((await second.request('GET', '/api/stats')).statusCode).toBe(200);
    expect((await first.request('GET', '/api/stats')).statusCode).toBe(401);
  });
});

// ── Files of the server (S-14, S-19) ──────────────────────────────────────────────────────

describe('files of the server (audit S-14, S-19)', () => {
  it('a secrets file others may write to is refused', async () => {
    const dir = tempDir();
    try {
      const file = path.join(dir, 'secrets.json');
      await createSecretsFileIfMissing(file);
      fs.chmodSync(file, 0o660);
      expect(() => loadSecrets(file)).toThrow(/für die Gruppe beschreibbar/);
      fs.chmodSync(file, 0o640);
      expect(() => loadSecrets(file)).not.toThrow();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('a new database file is readable only by its owner, whatever the umask', () => {
    const dir = tempDir();
    const old = process.umask(0o022);
    try {
      const file = path.join(dir, 'neu.sqlite');
      openDatabase(file).close();
      expect(fs.statSync(file).mode & 0o777).toBe(0o600);
    } finally {
      process.umask(old);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

// ── Caddy and the backend (S-02, S-12) ────────────────────────────────────────────────────

describe('only Caddy reaches the backend (audit S-02, S-12)', () => {
  it('only the first hop is trusted – no address deeper in X-Forwarded-For', () => {
    expect(trustedProxy(undefined, 0)).toBe(true);
    expect(trustedProxy('127.0.0.1', 0)).toBe(true);
    expect(trustedProxy('127.0.0.1', 1)).toBe(false);
    expect(trustedProxy('::1', 2)).toBe(false);
    expect(trustedProxy('203.0.113.9', 0)).toBe(false);
    expect(ipKey(undefined)).toBe('unknown');
  });

  it('on servers the APIs listen on Unix sockets (0660), not on TCP ports', async () => {
    const dir = tempDir();
    const sockets = path.join(dir, 'run');
    fs.mkdirSync(sockets);
    const secretsFile = path.join(dir, 'secrets.json');
    await createSecretsFileIfMissing(secretsFile);
    const { createApp } = await import('../src/app.ts');
    const server = await createApp(
      loadConfig({
        POSTEULEN_ENV: 'test',
        POSTEULEN_DATA_DIR: path.join(dir, 'data'),
        POSTEULEN_SECRETS_FILE: secretsFile,
        POSTEULEN_DOMAIN: 'posteulen.test',
        POSTEULEN_SOCKET_DIR: sockets,
        // Ports already taken must not matter: nothing listens on TCP.
        POSTEULEN_USER_PORT: '1',
      }),
    );
    try {
      await listen(server);
      for (const name of ['user.sock', 'admin.sock', 'bots.sock'])
        expect(fs.statSync(path.join(sockets, name)).mode & 0o777).toBe(0o660);
      const answer = await new Promise<{ status: number; body: string; ip: string }>(
        (resolve, reject) => {
          const request = http.get(
            {
              socketPath: path.join(sockets, 'user.sock'),
              path: '/api/health',
              headers: { 'x-forwarded-for': '203.0.113.7' },
            },
            (response) => {
              let body = '';
              response.on('data', (chunk: Buffer) => (body += chunk.toString()));
              response.on('end', () => resolve({ status: response.statusCode ?? 0, body, ip: '' }));
            },
          );
          request.on('error', reject);
        },
      );
      expect(answer.status).toBe(200);
      expect(answer.body).toContain('"api":"user"');
    } finally {
      await server.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('Caddy talks to the sockets and keeps its admin API on a socket of its own', () => {
    const caddyfile = generateCaddyfile({
      domain: 'posteulen.de',
      testMode: false,
      webRoot: '/opt/posteulen/current/web/dist',
      adminRoot: '/opt/posteulen/current/admin/dist',
      botsRoot: '/opt/posteulen/current/bots/dist',
      localDir: '/etc/posteulen/local',
      userPort: 3001,
      adminPort: 3002,
      botsPort: 3003,
      socketDir: '/run/posteulen',
      panelSocketDir: '/run/posteulen-panel',
      adminSocket: '/run/caddy/admin.sock',
      onion: {
        host: `${'a'.repeat(56)}.onion`,
        listenPort: 3005,
        apiPort: 3004,
        active: true,
      },
    });
    expect(caddyfile).toContain('\tadmin unix//run/caddy/admin.sock\n');
    expect(caddyfile).toContain('reverse_proxy unix//run/posteulen/user.sock');
    expect(caddyfile).toContain('reverse_proxy unix//run/posteulen-panel/admin.sock');
    expect(caddyfile).toContain('reverse_proxy unix//run/posteulen-panel/bots.sock');
    expect(caddyfile).toContain('reverse_proxy unix//run/posteulen/user-tor.sock');
    expect(caddyfile).not.toMatch(/reverse_proxy 127\.0\.0\.1/);
  });

  it('the service unit uses the sockets; Caddy gets the group and the admin socket', () => {
    const unit = fs.readFileSync(path.join(REPO, 'deploy/systemd/posteulen.service'), 'utf8');
    expect(unit).toMatch(/^Environment=POSTEULEN_SOCKET_DIR=\/run\/posteulen$/m);
    expect(unit).toMatch(/^Environment=POSTEULEN_STATUS_DIR=\/var\/lib\/posteulen-status$/m);
    expect(unit).toMatch(/^ExecStartPre=\+\/bin\/chmod 2750 \/run\/posteulen$/m);
    expect(unit).toMatch(/^ReadWritePaths=.* -\/run\/posteulen$/m);
    // systemd would reset owner and mode of a RuntimeDirectory before ExecStart (VM test).
    expect(unit).not.toMatch(/^RuntimeDirectory/m);
    const dropin = shell('caddy_dropin_text');
    expect(dropin.stdout).toMatch(/^SupplementaryGroups=posteulen-web$/m);
    expect(dropin.stdout).toMatch(/^RuntimeDirectoryMode=0700$/m);
    expect(dropin.stdout).toContain('--address unix//run/caddy/admin.sock');
  });
});

// ── Root helpers (S-05 to S-08, S-17, S-18) ───────────────────────────────────────────────

/** Runs bash with deploy/lib.sh (and server-check.sh) read in. */
function shell(script: string, args: string[] = []) {
  return spawnSync(
    'bash',
    ['-c', `source "$1/deploy/server-check.sh" 2>/dev/null; shift; ${script}`, '_', REPO, ...args],
    { encoding: 'utf8' },
  );
}

describe('root helpers (audit S-05 to S-08, S-17, S-18)', () => {
  const unit = (name: string) => fs.readFileSync(path.join(REPO, 'deploy/systemd', name), 'utf8');

  it('the results of the root helpers go to a directory of root', () => {
    expect(shell('printf %s "$PE_STATUS"').stdout).toBe('/var/lib/posteulen-status');
    const body = shell('declare -f write_state').stdout;
    expect(body).not.toContain('runuser');
    expect(body).toContain('$PE_STATUS');
    expect(loadConfig({ POSTEULEN_DOMAIN: 'x.de', POSTEULEN_STATUS_DIR: '/s' }).iocFile).toBe(
      '/s/ioc',
    );
  });

  it('root helpers are hardened, watched files trigger at most a few times', () => {
    for (const name of [
      'posteulen-check.service',
      'posteulen-blocklists.service',
      'posteulen-osv.service',
      'posteulen-ioc.service',
      'posteulen-ioc-accept.service',
      'posteulen-backup.service',
      'posteulen-maintenance-backup.service',
    ]) {
      expect(unit(name), name).toMatch(/^ProtectKernelModules=yes$/m);
      expect(unit(name), name).toMatch(/^RestrictSUIDSGID=yes$/m);
      expect(unit(name), name).toMatch(/^ProtectSystem=(full|strict)$/m);
    }
    for (const name of [
      'posteulen-ioc-accept.path',
      'posteulen-maintenance-backup.path',
      'posteulen-tor.path',
    ])
      expect(unit(name), name).toMatch(/^TriggerLimitBurst=5$/m);
  });

  it('only unchanged files of PostEulen count as its own autostarts', () => {
    const dir = tempDir();
    try {
      const release = path.join(dir, 'release');
      fs.mkdirSync(path.join(release, 'deploy/systemd'), { recursive: true });
      fs.writeFileSync(path.join(release, 'deploy/systemd/posteulen.service'), 'echt\n');
      const own = (file: string) => shell('ioc_own_file "$1" "$2"', [file, release]).status === 0;
      const fake = path.join(dir, 'etc');
      fs.mkdirSync(fake);
      fs.writeFileSync(path.join(fake, 'posteulen.service'), 'echt\n');
      // The path decides; outside /etc/systemd/system nothing is own.
      expect(own(path.join(fake, 'posteulen.service'))).toBe(false);
      expect(own('/etc/systemd/system/posteulen-hintertuer.service')).toBe(false);
      expect(own('/etc/cron.d/posteulen')).toBe(false);
      const body = shell('declare -f ioc_autostart').stdout;
      expect(body).not.toContain('grep -v posteulen');
      expect(body).toContain('ioc_own_file');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('the first baseline is taken on the freshly installed server', () => {
    const install = fs.readFileSync(path.join(REPO, 'deploy/install.sh'), 'utf8');
    expect(install).toMatch(/systemctl start --no-block posteulen-ioc\.service/);
  });

  it('the SSH hardening comes first and is checked with sshd -T', () => {
    expect(shell('printf %s "$PE_SSHD_CONF"').stdout).toBe(
      '/etc/ssh/sshd_config.d/00-posteulen.conf',
    );
    expect(shell('ssh_hardening_text').stdout).toMatch(/^PasswordAuthentication no$/m);
    expect(shell('declare -f apply_ssh_hardening').stdout).toContain('ssh_hardening_effective');
  });

  it('addresses are shown without credentials', () => {
    expect(shell('redact_url "$1"', ['https://eule:geheim@github.com/x/y.git']).stdout.trim()).toBe(
      'https://***@github.com/x/y.git',
    );
    expect(shell('redact_url "$1"', ['git@github.com:x/y.git']).stdout.trim()).toBe(
      'git@github.com:x/y.git',
    );
  });

  it('texts of a version are shown only after its signature was checked', () => {
    const update = fs.readFileSync(path.join(REPO, 'deploy/posteulen-update'), 'utf8');
    const check = update.slice(update.indexOf('if [[ $check -eq 1 ]]; then'));
    expect(check.indexOf('verify_release_tag')).toBeGreaterThan(-1);
    expect(check.indexOf('verify_release_tag')).toBeLessThan(check.indexOf('CHANGELOG.md'));
    expect(update).toContain('newest_signed_tag');
  });

  it('backups read files of the service only as the service user', () => {
    const backup = fs.readFileSync(path.join(REPO, 'deploy/backup.sh'), 'utf8');
    expect(backup).not.toMatch(/age --encrypt [^\n]*"\$plain"/);
    expect(shell('printf %s "$PE_SNAPSHOTS"').stdout).toBe('/var/backups/posteulen/snapshots');
  });
});
