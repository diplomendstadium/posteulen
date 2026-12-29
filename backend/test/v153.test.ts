/**
 * Version 1.5.3: changing an event that ran needs the password (SPEC 10.8), the admin info for up
 * to three players (SPEC 13 item 16), the daily check at osv.dev (SPEC 13 item 13) and
 * migration 0032.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_INFO, TIME } from '@posteulen/shared/constants.ts';
import * as client from '@posteulen/shared/crypto/opaque-client.ts';
import { adminInfoText } from '@posteulen/shared/texts/admin-info.ts';
import { setInitialAdminPassword } from '../src/admin/admin-auth.ts';
import { eventNotice, listAdminInfo, weeklyReport } from '../src/admin/admin-info.ts';
import { sendAdminInfo } from '../src/admin/admin-info-store.ts';
import { serverInfo, syncOsvSwitch } from '../src/admin/server-info.ts';
import { openDatabase } from '../src/db/database.ts';
import { loadMigrations, migrate } from '../src/db/migrate.ts';
import { logError } from '../src/ops/error-log.ts';
import { findingLine, lockPackages, osvFindings, osvQuery, parseOsv } from '../src/ops/osv.ts';
import { tempDir } from './helpers.ts';
import {
  ADMIN_ORIGIN,
  Agent,
  BERLIN,
  BOTS_ORIGIN,
  advanceTo,
  HAMBURG,
  PARIS,
  person,
  testApp,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp;

beforeEach(async () => {
  app = await testApp();
  app.clock.now = Date.UTC(2026, 11, 7, 9); // a Monday
});
afterEach(async () => {
  await app.ctx.centralBots.idle();
  await app.close();
});

async function panelLogin(agent: Agent, password: string): Promise<void> {
  await client.ready();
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
}

async function adminAgent(): Promise<Agent> {
  const password = await setInitialAdminPassword(app.panelDb, app.secrets.opaqueServerSetup);
  app.panelDb.run('UPDATE admin SET must_change_password = 0');
  const admin = new Agent(app.adminApi, ADMIN_ORIGIN);
  await panelLogin(admin, password);
  return admin;
}

async function centreAgent(): Promise<{ centre: Agent; password: string }> {
  const password = await setInitialAdminPassword(
    app.panelDb,
    app.secrets.opaqueServerSetup,
    'bots_admin',
  );
  const centre = new Agent(app.botsApi, BOTS_ORIGIN);
  await panelLogin(centre, password);
  app.panelDb.run('UPDATE bots_admin SET must_change_password = 0');
  return { centre, password };
}

const messages = (who: Person) =>
  app.db.all<{ type: string; params: string }>(
    'SELECT type, params FROM system_messages WHERE user_id = ? ORDER BY created_at, rowid',
    who.id,
  );
const types = (who: Person) => messages(who).map((row) => row.type);
const adminTypes = (who: Person) => types(who).filter((type) => type.startsWith('admin_info_'));

// ── Changing an event that ran (SPEC 10.8) ─────────────────────────────────────────────

describe('changing an event that ran needs the password (SPEC 10.8)', () => {
  it('without a fresh login nothing changes; a token for another purpose does not count', async () => {
    const { centre, password } = await centreAgent();
    await person(app, 'Anna', BERLIN);
    const bot = (await centre.json<{ id: string }>('POST', '/api/bots', { name: 'Kapitän' })).body
      .id;
    await centre.json('PUT', `/api/bots/${bot}/settings`, {
      name: 'Kapitän',
      character: 'Ein Seefahrer.',
      home: PARIS,
      owlMode: 'loan',
      owlSpecies: null,
      owlName: null,
      motivation: 200,
      restHours: 0,
      playerOwls: false,
    });
    await centre.json('POST', `/api/bots/${bot}/state`, { state: 'active' });
    const texts = {
      de: { first: 'Hallo!', follow: 'Wieder hallo!' },
      en: { first: 'Hello!', follow: 'Hello again!' },
    };
    const event = (
      await centre.json<{ id: string }>('POST', `/api/bots/${bot}/events`, {
        dueAt: app.clock.now + TIME.HOUR,
        move: null,
        letter: { parchment: 'small', owlMode: 'default', texts, media: [] },
        gift: null,
        context: '',
      })
    ).body.id;
    advanceTo(app, app.clock.now + 2 * TIME.HOUR);
    await app.ctx.centralBots.idle();
    app.panelDb.run('UPDATE bots_admin_sessions SET last_used_at = ?', app.clock.now);
    const changed = { de: { ...texts.de, first: 'Neu!' }, en: texts.en };
    const edit = (token: unknown) =>
      centre.json('PUT', `/api/bots/${bot}/events/${event}/content`, {
        letter: { texts: changed, media: [] },
        context: '',
        ...(token === undefined ? {} : { token }),
      });
    // The token is part of the request …
    expect((await edit(undefined)).status).toBe(400);
    // … and must be one of a fresh login for exactly this purpose.
    expect((await edit('x'.repeat(22))).body).toMatchObject({ code: 'reauth_required' });
    const reauth = async (purpose: string) => {
      const start = client.startLogin(password);
      const first = await centre.json<{ attemptId: string; loginResponse: string }>(
        'POST',
        '/api/reauth/start',
        { startLoginRequest: start.request, purpose },
      );
      const result = client.finishLogin(password, start.state, first.body.loginResponse)!;
      return (
        await centre.json<{ token: string }>('POST', '/api/reauth/finish', {
          attemptId: first.body.attemptId,
          finishLoginRequest: result.finishRequest,
        })
      ).body.token;
    };
    expect((await edit(await reauth('event_delete'))).body).toMatchObject({
      code: 'reauth_required',
    });
    const token = await reauth('event_edit');
    // A change that is refused keeps the token (the text can be corrected) …
    const refused = await centre.json('PUT', `/api/bots/${bot}/events/${event}/content`, {
      letter: { texts: { de: { first: '', follow: '' }, en: texts.en }, media: [] },
      context: '',
      token,
    });
    expect(refused.status).toBe(400);
    const done = await edit(token);
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    // … one that went through uses it up.
    expect((await edit(token)).body).toMatchObject({ code: 'reauth_required' });
  });
});

// ── Admin info (SPEC 13 item 16) ──────────────────────────────────────────────────────

describe('admin info for up to three players (SPEC 13 item 16)', () => {
  it('grant, list, at most three, revoke – with system messages; news only for them', async () => {
    const admin = await adminAgent();
    const anna = await person(app, 'Anna', BERLIN);
    const ben = await person(app, 'Ben', HAMBURG, 'en');
    const cleo = await person(app, 'Cleo', PARIS);
    const dora = await person(app, 'Dora', PARIS);
    expect(
      (await admin.json('POST', '/api/admin-info', { name: 'Niemand', until: null })).body,
    ).toMatchObject({ code: 'user_not_found' });
    expect(
      (await admin.json('POST', '/api/admin-info', { name: 'Anna', until: app.clock.now - 1 }))
        .body,
    ).toMatchObject({ code: 'admin_info_until' });
    const until = app.clock.now + 3 * TIME.DAY;
    expect(
      (await admin.json('POST', '/api/admin-info', { name: 'anna', until: null })).body,
    ).toMatchObject({ name: 'Anna', until: null });
    await admin.json('POST', '/api/admin-info', { name: 'Ben', until });
    await admin.json('POST', '/api/admin-info', { name: 'Cleo', until: null });
    expect(
      (await admin.json('POST', '/api/admin-info', { name: 'Dora', until: null })).body,
    ).toMatchObject({ code: 'admin_info_full' });
    // Changing the end of someone already there is fine with three.
    expect((await admin.json('POST', '/api/admin-info', { name: 'Cleo', until })).status).toBe(200);
    expect(
      (
        await admin.json<{ players: { name: string }[] }>('GET', '/api/admin-info')
      ).body.players.map((entry) => entry.name),
    ).toEqual(['Anna', 'Ben', 'Cleo']);
    expect(types(anna)).toContain('admin_info_granted');
    expect(JSON.parse(messages(ben).find((m) => m.type === 'admin_info_granted')!.params)).toEqual({
      until,
    });
    // News reach the three, nobody else.
    logError(
      app.db,
      { component: 'Test', severity: 'info', what: 'Etwas.', cause: 'Grund.', action: 'Nichts.' },
      app.clock.now,
    );
    for (const who of [anna, ben, cleo]) expect(adminTypes(who)).toContain('admin_info_error');
    expect(adminTypes(dora)).toEqual([]);
    // Ending: the news go, a farewell stays.
    expect(
      (await admin.json('POST', '/api/admin-info/revoke', { name: 'Dora' })).body,
    ).toMatchObject({ code: 'admin_info_not_found' });
    await admin.json('POST', '/api/admin-info/revoke', { name: 'Anna' });
    expect(adminTypes(anna)).toEqual(['admin_info_ended']);
    expect(types(anna)).not.toContain('admin_info_granted');
    expect(
      (await admin.json('POST', '/api/admin-info', { name: 'Dora', until: null })).status,
    ).toBe(200);
    // A limited access runs out by itself.
    advanceTo(app, until + 1);
    expect(adminTypes(ben)).toEqual(['admin_info_ended']);
    expect(adminTypes(cleo)).toEqual(['admin_info_ended']);
    expect(listAdminInfo(app.ctx, app.clock.now)).toEqual([
      expect.objectContaining({ name: 'Dora' }),
    ]);
    // Only for the admin.
    app.panelDb.run('UPDATE admin_sessions SET last_used_at = ?', app.clock.now);
    expect(
      (await new Agent(app.adminApi, ADMIN_ORIGIN).json('GET', '/api/admin-info')).status,
    ).toBe(401);
  });

  it('new error log entries (not recurrences) and messages to the admin with their text', async () => {
    const admin = await adminAgent();
    const anna = await person(app, 'Anna', BERLIN);
    const ben = await person(app, 'Ben', HAMBURG);
    await admin.json('POST', '/api/admin-info', { name: 'Anna', until: null });
    const entry = {
      component: 'Push',
      severity: 'warning' as const,
      what: 'Ein Push-Dienst lehnt ab.',
      cause: 'HTTP 410.',
      action: 'Nichts zu tun.',
    };
    logError(app.db, entry, app.clock.now);
    logError(app.db, entry, app.clock.now + TIME.MINUTE); // counted up, no new news
    const errors = messages(anna).filter((m) => m.type === 'admin_info_error');
    expect(errors).toHaveLength(1);
    expect(JSON.parse(errors[0]!.params)).toEqual({
      severity: 'warning',
      component: 'Push',
      what: 'Ein Push-Dienst lehnt ab.',
      cause: 'HTTP 410.',
      action: 'Nichts zu tun.',
    });
    expect(
      (await ben.agent.json('POST', '/api/feedback', { text: 'Bitte mehr Eulen!' })).status,
    ).toBe(200);
    const feedback = messages(anna).filter((m) => m.type === 'admin_info_feedback');
    expect(feedback.map((m) => JSON.parse(m.params))).toEqual([{ text: 'Bitte mehr Eulen!' }]);
    // No push for admin info.
    expect(
      app.db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND type LIKE 'admin%'",
        anna.id,
      )?.n ?? 0,
    ).toBe(0);
  });

  it('an event of the control centre an hour before, with what it holds', async () => {
    const admin = await adminAgent();
    const { centre } = await centreAgent();
    const anna = await person(app, 'Anna', BERLIN);
    await admin.json('POST', '/api/admin-info', { name: 'Anna', until: null });
    const bot = (await centre.json<{ id: string }>('POST', '/api/bots', { name: 'Kapitän' })).body
      .id;
    await centre.json('PUT', `/api/bots/${bot}/settings`, {
      name: 'Kapitän',
      character: 'Ein Seefahrer.',
      home: PARIS,
      owlMode: 'loan',
      owlSpecies: null,
      owlName: null,
      motivation: 200,
      restHours: 0,
      playerOwls: false,
    });
    await centre.json('POST', `/api/bots/${bot}/state`, { state: 'active' });
    const dueAt = app.clock.now + 5 * TIME.HOUR;
    const texts = {
      de: { first: 'Hallo!', follow: 'Wieder hallo!' },
      en: { first: 'Hello!', follow: 'Hello again!' },
    };
    const event = (
      await centre.json<{ id: string }>('POST', `/api/bots/${bot}/events`, {
        dueAt,
        move: PARIS,
        letter: { parchment: 'small', owlMode: 'default', texts, media: [] },
        gift: { gold: 50 },
        context: '',
      })
    ).body.id;
    // Moved later: the notice moves with it.
    await centre.json('PUT', `/api/bots/${bot}/events/${event}`, {
      dueAt: dueAt + TIME.HOUR,
      move: PARIS,
      letter: { parchment: 'small', owlMode: 'default', texts, media: [] },
      gift: { gold: 50 },
      context: '',
    });
    advanceTo(app, dueAt - ADMIN_INFO.EVENT_LEAD_MINUTES * TIME.MINUTE);
    expect(adminTypes(anna)).not.toContain('admin_info_event');
    advanceTo(app, dueAt);
    const notice = messages(anna).filter((m) => m.type === 'admin_info_event');
    expect(notice.map((m) => JSON.parse(m.params))).toEqual([
      { bot: 'Kapitän', at: dueAt + TIME.HOUR, letter: 1, move: 1, gold: 50 },
    ]);
    // A paused bot does not run its event – no notice.
    expect(eventNotice(app.ctx, 'x'.repeat(22))).toBeNull();
    await app.ctx.centralBots.idle();
  });

  it('the weekly report on Mondays; news go after 90 days', async () => {
    const anna = await person(app, 'Anna', BERLIN);
    app.db.run(
      'INSERT INTO admin_info_recipients (user_id, since_at, until_at) VALUES (?, ?, NULL)',
      anna.id,
      app.clock.now,
    );
    app.ctx.queue.ensureDailyJobs();
    const report = weeklyReport(app.ctx, app.clock.now);
    expect(report).toMatchObject({ accounts: expect.any(Number), cpu: -1, osv: 'none' });
    // The daily job of 08:00 UTC: Tuesday nothing, Monday the report.
    advanceTo(app, Date.UTC(2026, 11, 8, 9));
    expect(adminTypes(anna)).toEqual([]);
    advanceTo(app, Date.UTC(2026, 11, 14, 9));
    expect(adminTypes(anna)).toEqual(['admin_info_weekly']);
    sendAdminInfo(app.db, 'admin_info_feedback', { text: 'Alt' }, app.clock.now);
    advanceTo(app, app.clock.now + (ADMIN_INFO.RETENTION_DAYS + 1) * TIME.DAY);
    expect(adminTypes(anna).filter((type) => type !== 'admin_info_weekly')).toEqual([]);
    expect(
      messages(anna).filter(
        (m) => m.type === 'admin_info_weekly' && JSON.parse(m.params).accounts === undefined,
      ),
    ).toEqual([]);
  });

  it('every message reads in both languages', () => {
    const tools = {
      fill: (template: string, values: Readonly<Record<string, string | number>>) =>
        template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`)),
      dateTime: () => '7.12.2026, 10:00',
      gold: (tenths: number) => `${tenths / 10} Gold`,
      species: (id: string) => id,
    };
    const cases: [string, Record<string, string | number>][] = [
      ['admin_info_granted', { until: 1 }],
      ['admin_info_ended', {}],
      [
        'admin_info_error',
        { severity: 'error', component: 'A', what: 'B', cause: 'C', action: 'D' },
      ],
      ['admin_info_feedback', { text: 'Hallo' }],
      [
        'admin_info_event',
        {
          bot: 'K',
          at: 1,
          letter: 1,
          move: 1,
          species: 'uhu',
          biscuits: 2,
          treats: 3,
          mealworms: 4,
        },
      ],
      ['admin_info_weekly', { ...weeklyReport(app.ctx, app.clock.now), osv: 'ok', osvFound: 2 }],
    ];
    for (const language of ['de', 'en'] as const)
      for (const [type, params] of cases) {
        const text = adminInfoText(type, params, language, tools);
        expect(text?.title).toBeTruthy();
        for (const paragraph of text?.paragraphs ?? []) expect(paragraph).not.toMatch(/\{\w+\}/);
      }
    expect(adminInfoText('broadcast', {}, 'de', tools)).toBeUndefined();
  });
});

// ── osv.dev (SPEC 13 item 13) ───────────────────────────────────────────────────────────

const REPO = path.resolve(import.meta.dirname, '../..');

describe('daily check at osv.dev (SPEC 13 item 13)', () => {
  const lock = {
    lockfileVersion: 3,
    packages: {
      '': { name: 'posteulen' },
      'node_modules/fastify': { version: '5.0.0' },
      'node_modules/vitest': { version: '5.0.5', dev: true },
      'node_modules/@fastify/cookie': { version: '11.1.5' },
      'node_modules/a/node_modules/fastify': { version: '4.0.0' },
      'node_modules/@posteulen/shared': { link: true, resolved: 'shared' },
      shared: { version: '1.0.0' },
    },
  };

  it('asks only about the packages the release runs with', () => {
    const packages = lockPackages(lock);
    expect(packages).toEqual([
      { name: '@fastify/cookie', version: '11.1.5' },
      { name: 'fastify', version: '4.0.0' },
      { name: 'fastify', version: '5.0.0' },
    ]);
    expect(osvQuery(packages).queries[0]).toEqual({
      package: { name: '@fastify/cookie', ecosystem: 'npm' },
      version: '11.1.5',
    });
    expect(() => lockPackages({})).toThrow();
    expect(() => osvQuery([])).toThrow();
    // The real lock file of this repository works, too.
    const real = lockPackages(
      JSON.parse(fs.readFileSync(path.join(REPO, 'package-lock.json'), 'utf8')),
    );
    expect(real.length).toBeGreaterThan(50);
    expect(real.some((item) => item.name === 'vitest')).toBe(false);
  });

  it('reads the answer; anything unexpected is a failure, never an all-clear', () => {
    const packages = lockPackages(lock);
    const answer = { results: [{}, { vulns: [{ id: 'GHSA-aaaa-bbbb-cccc' }] }, { vulns: [] }] };
    const findings = osvFindings(answer, packages);
    expect(findings).toEqual([{ id: 'GHSA-aaaa-bbbb-cccc', name: 'fastify', version: '4.0.0' }]);
    expect(findingLine(findings[0]!)).toBe('finding GHSA-aaaa-bbbb-cccc fastify 4.0.0');
    expect(() => osvFindings({ results: [{}] }, packages)).toThrow();
    expect(() => osvFindings({ error: 'x' }, packages)).toThrow();
    expect(() =>
      osvFindings({ results: [{}, { vulns: [{ id: 'kaputt id' }] }, {}] }, packages),
    ).toThrow();
  });

  it('the result file: ok, failed, off; findings only when ok', () => {
    expect(parseOsv('')).toEqual({
      state: null,
      checkedAt: null,
      packages: null,
      findings: [],
      more: 0,
    });
    expect(
      parseOsv(
        'checked_at=1795700000\nstate=ok\npackages=135\nfinding GHSA-aaaa-bbbb-cccc fastify 4.0.0\nfinding <b> x 1\n',
      ),
    ).toEqual({
      state: 'ok',
      checkedAt: 1_795_700_000_000,
      packages: 135,
      findings: [{ id: 'GHSA-aaaa-bbbb-cccc', name: 'fastify', version: '4.0.0' }],
      more: 0,
    });
    expect(
      parseOsv('checked_at=1\nstate=failed\nfinding GHSA-aaaa-bbbb-cccc fastify 4.0.0\n'),
    ).toMatchObject({
      state: 'failed',
      findings: [],
    });
    const many = Array.from({ length: 55 }, (_, i) => `finding GHSA-${i}-x fastify 4.0.0`).join(
      '\n',
    );
    expect(parseOsv(`state=ok\npackages=1\n${many}`)).toMatchObject({ more: 5 });
  });

  it('the panel shows it and the switch reaches the helper (default on)', async () => {
    const admin = await adminAgent();
    expect((await admin.json('GET', '/api/server-info')).body).toMatchObject({
      osv: { enabled: true, state: null, findings: [] },
    });
    fs.writeFileSync(app.config.osvFile, 'checked_at=1795700000\nstate=ok\npackages=135\n');
    expect(serverInfo(app.panelCtx).osv).toMatchObject({ state: 'ok', packages: 135 });
    const off = await admin.json('PUT', '/api/settings/osv', { enabled: false });
    expect(off.body).toMatchObject({ osv: { enabled: false } });
    expect(fs.readFileSync(app.config.osvSwitchFile, 'utf8')).toBe('off\n');
    await admin.json('PUT', '/api/settings/osv', { enabled: true });
    fs.rmSync(app.config.osvSwitchFile);
    syncOsvSwitch(app.panelCtx);
    expect(fs.readFileSync(app.config.osvSwitchFile, 'utf8')).toBe('on\n');
    expect((await admin.json('PUT', '/api/settings/osv', { enabled: 'ja' })).status).toBe(400);
  });

  it('the helper: off writes „off“; findings once into the error log; a failure is reported', () => {
    const dir = tempDir('posteulen-osv-');
    try {
      const release = path.join(dir, 'release');
      fs.mkdirSync(path.join(release, 'backend/src/ops'), { recursive: true });
      fs.copyFileSync(
        path.join(REPO, 'backend/src/ops/osv-cli.ts'),
        path.join(release, 'backend/src/ops/osv-cli.ts'),
      );
      fs.copyFileSync(
        path.join(REPO, 'backend/src/ops/osv.ts'),
        path.join(release, 'backend/src/ops/osv.ts'),
      );
      fs.symlinkSync(path.join(REPO, 'node_modules'), path.join(release, 'node_modules'));
      fs.symlinkSync(path.join(REPO, 'shared'), path.join(release, 'shared'));
      fs.writeFileSync(path.join(release, 'package-lock.json'), JSON.stringify(lock));
      fs.writeFileSync(
        path.join(dir, 'answer.json'),
        JSON.stringify({ results: [{}, { vulns: [{ id: 'GHSA-aaaa-bbbb-cccc' }] }, {}] }),
      );
      const run = (switchState: string, curl: string) => {
        fs.writeFileSync(path.join(dir, 'switch'), switchState);
        return spawnSync(
          'bash',
          [
            '-c',
            `source "$1/deploy/server-check.sh" 2>/dev/null
             D="$2"
             as_service() { "$@"; }
             write_state() { cat >"$D/$1"; }
             ops_report() { printf 'report %s | %s\\n' "$1" "$3" >>"$D/reports"; }
             osv_post() { ${curl}; }
             check_osv "$D/release" https://osv.test "$D/osv" "$D/switch"`,
            '_',
            REPO,
            dir,
          ],
          { encoding: 'utf8', env: { ...process.env, PATH: process.env['PATH'] ?? '' } },
        );
      };
      const copyAnswer = `cp "${dir}/answer.json" "$2"`;
      run('off\n', copyAnswer);
      expect(fs.readFileSync(path.join(dir, 'osv'), 'utf8')).toMatch(
        /^checked_at=\d+\nstate=off\n$/,
      );
      const first = run('on\n', copyAnswer);
      expect(first.status, first.stderr).toBe(0);
      expect(fs.readFileSync(path.join(dir, 'osv'), 'utf8')).toMatch(
        /^checked_at=\d+\nstate=ok\npackages=3\nfinding GHSA-aaaa-bbbb-cccc fastify 4\.0\.0\n$/,
      );
      run('on\n', copyAnswer); // the same finding again: not reported twice
      expect(fs.readFileSync(path.join(dir, 'reports'), 'utf8').trim().split('\n')).toEqual([
        'report Sicherheitslücken | Bekannte Sicherheitslücke GHSA-aaaa-bbbb-cccc im Paket fastify 4.0.0.',
      ]);
      run('on\n', 'return 22');
      expect(fs.readFileSync(path.join(dir, 'osv'), 'utf8')).toMatch(/state=failed\n$/);
      expect(fs.readFileSync(path.join(dir, 'reports'), 'utf8')).toContain(
        'report Sicherheitslücken | Der tägliche Abgleich mit osv.dev ist fehlgeschlagen',
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('installed and switched on like the other daily checks; skipped after a rollback', () => {
    const service = fs.readFileSync(
      path.join(REPO, 'deploy/systemd/posteulen-osv.service'),
      'utf8',
    );
    expect(service).toMatch(/^ExecStart=\/opt\/posteulen\/current\/deploy\/server-check\.sh osv$/m);
    expect(service).toMatch(
      /^ConditionPathExists=\/opt\/posteulen\/current\/backend\/src\/ops\/osv-cli\.ts$/m,
    );
    const configure = fs.readFileSync(path.join(REPO, 'deploy/configure.sh'), 'utf8');
    expect(configure).toMatch(/for unit in [^;]*posteulen-osv\.timer[^;]*; do/);
    expect(configure).toMatch(/enable --now --quiet .*posteulen-osv\.timer/);
  });
});

// ── Migration 0032 ──────────────────────────────────────────────────────────────────────

describe('migration 0032 (v1.5.3)', () => {
  it('adds the recipients of the admin info', () => {
    const db = openDatabase(path.join(tempDir(), 'db.sqlite'));
    const migrations = loadMigrations();
    migrate(db, migrations.slice(0, 31));
    expect(migrate(db, migrations.slice(0, 32))).toEqual([32]);
    db.run('PRAGMA foreign_keys = OFF');
    db.run("INSERT INTO admin_info_recipients (user_id, since_at, until_at) VALUES ('u', 1, NULL)");
    expect(() =>
      db.run("INSERT INTO admin_info_recipients (user_id, since_at, until_at) VALUES ('v', 5, 2)"),
    ).toThrow();
    expect(db.all('SELECT user_id FROM admin_info_recipients')).toEqual([{ user_id: 'u' }]);
    db.close();
  });
});
