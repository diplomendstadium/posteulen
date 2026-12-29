/**
 * Version 2.0.1 (backend): chicks that hatched here may be given away at any time, free of the
 * rule for gifts (SPEC 9.9), a gifted owl stays on the giver's map until it arrives (9.2.7), and
 * the daily check for signs of an intrusion with „Ist in Ordnung“ in the panel (SPEC 13 item 13).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as client from '@posteulen/shared/crypto/opaque-client.ts';
import { TIME } from '@posteulen/shared/constants.ts';
import { setInitialAdminPassword } from '../src/admin/admin-auth.ts';
import { acceptedIds, acceptFindings, parseIoc } from '../src/ops/ioc.ts';
import {
  ADMIN_ORIGIN,
  advanceTo,
  Agent,
  buyOwl,
  couple,
  HAMBURG,
  person,
  setGold,
  testApp,
  withoutBots,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

const REPO = path.resolve(import.meta.dirname, '../..');

let app: TestApp;
let anna: Person;
let ben: Person;

beforeEach(async () => {
  // The rule on gifts applies, and new players are not active enough to give anything yet.
  app = await testApp({ giftRule: true });
  anna = await person(app, 'Anna');
  ben = await person(app, 'Ben', HAMBURG);
  await couple(anna, ben);
  withoutBots(app);
});
afterEach(async () => {
  await app.close();
});

function setRandom(value: number): void {
  (app.ctx as { random: () => number }).random = () => value;
}

interface OwlView {
  id: string;
  name: string | null;
  isChick: boolean;
  clutchId: string | null;
  actions: { gift: boolean };
}

async function owls(who: Person) {
  return (await who.agent.json<{ owls: OwlView[]; clutches: { id: string }[] }>('GET', '/api/owls'))
    .body;
}

/** A Waldkauz mother of Anna hatches two chicks; both get a name. */
async function brood(): Promise<{ clutchId: string; chicks: string[] }> {
  setGold(app, anna, 500);
  const mother = await buyOwl(app, anna, 'waldkauz', 'Mama');
  app.db.run("UPDATE owls SET sex = 'f' WHERE id = ?", mother);
  await anna.agent.json('POST', `/api/owls/${mother}/menagerie`, {});
  setRandom(0);
  advanceTo(app, app.clock.now + 7 * TIME.DAY);
  setRandom(0.5);
  advanceTo(app, app.clock.now + 7 * TIME.DAY);
  const list = await owls(anna);
  const chicks = list.owls.filter((owl) => owl.isChick).map((owl) => owl.id);
  for (const [index, id] of chicks.entries()) {
    await anna.agent.json('POST', `/api/owls/${id}/name`, { name: `Flaum ${index}` });
  }
  // v3.3.0: chicks are carried by owls that carry gold (SPEC 9.9) – two Schneeeulen for that.
  setGold(app, anna, 1000);
  await buyOwl(app, anna, 'schneeeule', 'Träger Eins');
  await buyOwl(app, anna, 'schneeeule', 'Träger Zwei');
  return { clutchId: list.clutches[0]!.id, chicks };
}

/** v3.3.0: the first owl offered to carry the chick (own owls come first). */
async function carrierOf(chickId: string, clutchId?: string): Promise<string> {
  const result = await anna.agent.json<{ carriers: { id: string }[] }>(
    'POST',
    '/api/chicks/carriers',
    { chickId, recipient: ben.id, ...(clutchId ? { clutchId } : {}) },
  );
  return result.body.carriers[0]!.id;
}

async function giftChickOfClutch(clutchId: string, chickId: string): Promise<void> {
  const prepared = await anna.agent.json<{ token: string }>(
    'POST',
    `/api/clutches/${clutchId}/gift/prepare`,
    { chickId, recipient: ben.id, withCover: false, carrier: await carrierOf(chickId, clutchId) },
  );
  expect(prepared.status).toBe(200);
  const sent = await anna.agent.json('POST', `/api/clutches/${clutchId}/gift/send`, {
    token: prepared.body.token,
  });
  expect(sent.status).toBe(200);
}

const lastGiftDay = (who: Person) =>
  app.db.get<{ last_gift_day: string | null }>(
    'SELECT last_gift_day FROM users WHERE id = ?',
    who.id,
  )?.last_gift_day ?? null;

describe('chicks given away at any time (SPEC 9.9)', () => {
  it('a chick of an open clutch goes only through the clutch; after that the others are free', async () => {
    const { clutchId, chicks } = await brood();
    // While the clutch still has a chick to give away, no chick has its own gift button.
    expect((await owls(anna)).owls.filter((owl) => owl.isChick && owl.actions.gift)).toEqual([]);
    const early = await anna.agent.json('POST', `/api/owls/${chicks[1]}/gift/prepare`, {
      recipient: ben.id,
      withCover: false,
    });
    expect(early.status).toBe(400);
    await giftChickOfClutch(clutchId, chicks[0]!);
    const second = (await owls(anna)).owls.find((owl) => owl.id === chicks[1]);
    expect(second?.actions.gift).toBe(true);
  });

  it('free of the rule for gifts: no gift day, no effect on gold, owls or the bazaar', async () => {
    const { clutchId, chicks } = await brood();
    await giftChickOfClutch(clutchId, chicks[0]!);
    // An adult owl may not be given (not active enough) – the chick may.
    const adult = (await owls(anna)).owls.find((owl) => !owl.isChick)!;
    app.db.run("UPDATE owls SET state = 'home' WHERE id = ?", adult.id);
    const blocked = await anna.agent.json<{ code: string }>(
      'POST',
      `/api/owls/${adult.id}/gift/prepare`,
      { recipient: ben.id, withCover: false },
    );
    expect(blocked.status).toBe(403);
    const prepared = await anna.agent.json<{ token: string; arrivesAt: number }>(
      'POST',
      `/api/owls/${chicks[1]}/gift/prepare`,
      { recipient: ben.id, withCover: false, carrier: await carrierOf(chicks[1]!) },
    );
    expect(prepared.status).toBe(200);
    expect(prepared.body.arrivesAt).toBeGreaterThan(app.clock.now);
    const sent = await anna.agent.json('POST', `/api/owls/${chicks[1]}/gift/send`, {
      token: prepared.body.token,
    });
    expect(sent.status).toBe(200);
    expect(lastGiftDay(anna)).toBeNull();
    // Each chick goes once: on its way it has no gift button, and a second send fails.
    const again = await anna.agent.json('POST', `/api/owls/${chicks[1]}/gift/send`, {
      token: prepared.body.token,
    });
    expect(again.status).toBe(410);
  });

  it('a chick received as a gift cannot be given on', async () => {
    const { clutchId, chicks } = await brood();
    await giftChickOfClutch(clutchId, chicks[0]!);
    const flight = app.db.get<{ ends_at: number }>(
      "SELECT ends_at FROM flights WHERE state = 'active'",
    );
    advanceTo(app, flight!.ends_at + TIME.MINUTE);
    const arrived = (await owls(ben)).owls.find((owl) => owl.id === chicks[0]);
    expect(arrived).toMatchObject({ isChick: true, clutchId: null });
    await ben.agent.json('POST', `/api/owls/${chicks[0]}/name`, { name: 'Neu' });
    expect((await owls(ben)).owls.find((owl) => owl.id === chicks[0])?.actions.gift).toBe(false);
    const prepared = await ben.agent.json('POST', `/api/owls/${chicks[0]}/gift/prepare`, {
      recipient: anna.id,
      withCover: false,
    });
    expect(prepared.status).toBe(400);
  });

  it('a token of the clutch does not work for the owl route, nor the other way round', async () => {
    const { clutchId, chicks } = await brood();
    const clutchToken = await anna.agent.json<{ token: string }>(
      'POST',
      `/api/clutches/${clutchId}/gift/prepare`,
      {
        chickId: chicks[0],
        recipient: ben.id,
        withCover: false,
        carrier: await carrierOf(chicks[0]!, clutchId),
      },
    );
    const crossed = await anna.agent.json('POST', `/api/owls/${chicks[0]}/gift/send`, {
      token: clutchToken.body.token,
    });
    expect(crossed.status).toBe(410);
    // The clutch is still open: nothing went.
    expect(
      app.db.get<{ gift_state: string }>('SELECT gift_state FROM clutches WHERE id = ?', clutchId)
        ?.gift_state,
    ).toBe('open');
    // Close the clutch with the first chick; then an owl-route token of the second chick must not
    // be usable on the clutch route of another clutch either.
    await giftChickOfClutch(clutchId, chicks[0]!);
    const owlToken = await anna.agent.json<{ token: string }>(
      'POST',
      `/api/owls/${chicks[1]}/gift/prepare`,
      { recipient: ben.id, withCover: false, carrier: await carrierOf(chicks[1]!) },
    );
    expect(owlToken.status).toBe(200);
    const misused = await anna.agent.json('POST', `/api/clutches/${clutchId}/gift/send`, {
      token: owlToken.body.token,
    });
    expect(misused.status).toBe(410);
  });
});

describe('a gifted owl on the map (SPEC 9.2.7)', () => {
  it('stays on the map of the giver until it has arrived', async () => {
    const { clutchId, chicks } = await brood();
    await giftChickOfClutch(clutchId, chicks[0]!);
    const flight = app.db.get<{ id: string; ends_at: number }>(
      "SELECT id, ends_at FROM flights WHERE state = 'active'",
    )!;
    const map = async () =>
      (await anna.agent.json<{ flights: { id: string }[] }>('GET', '/api/map')).body.flights.map(
        (entry) => entry.id,
      );
    expect(await map()).toContain(flight.id);
    advanceTo(app, Math.floor((app.clock.now + flight.ends_at) / 2));
    expect(await map()).toContain(flight.id);
    advanceTo(app, flight.ends_at + TIME.MINUTE);
    expect(await map()).not.toContain(flight.id);
  });
});

// ── Signs of an intrusion ───────────────────────────────────────────────────────────────

const STATE = [
  'checked_at=1795800000',
  'state=ok',
  'baseline_at=1795000000',
  'findings=3',
  'finding 0123456789ab port tcp 0.0.0.0:4444 nc',
  'finding abcdef012345 tmp /tmp/x',
  'finding 111111111111 bogus nothing',
  '',
].join('\n');

function tempDir(prefix = 'posteulen-ioc-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

describe('signs of an intrusion: the panel (SPEC 13 item 13)', () => {
  it('reads the file of the helper; unknown kinds and accepted findings are left out', () => {
    expect(parseIoc('')).toEqual({
      state: null,
      checkedAt: null,
      baselineAt: null,
      findings: [],
      more: 0,
    });
    expect(parseIoc(STATE)).toEqual({
      state: 'ok',
      checkedAt: 1_795_800_000_000,
      baselineAt: 1_795_000_000_000,
      findings: [
        { id: '0123456789ab', category: 'port', detail: 'tcp 0.0.0.0:4444 nc' },
        { id: 'abcdef012345', category: 'tmp', detail: '/tmp/x' },
      ],
      more: 1,
    });
    expect(parseIoc(STATE, new Set(['abcdef012345'])).findings.map((f) => f.id)).toEqual([
      '0123456789ab',
    ]);
    expect(parseIoc('checked_at=1795800000\nstate=failed\n').state).toBe('failed');
  });

  it('accepts only IDs of current findings and keeps those already waiting', () => {
    const dir = tempDir();
    try {
      const state = path.join(dir, 'ioc');
      const accept = path.join(dir, 'ioc-accept');
      fs.writeFileSync(state, STATE);
      const read = (file: string) => fs.readFileSync(file, 'utf8');
      expect(acceptFindings(state, accept, ['ffffffffffff'], read)).toBe(0);
      expect(fs.existsSync(accept)).toBe(false);
      expect(acceptFindings(state, accept, ['0123456789ab'], read)).toBe(1);
      expect(acceptFindings(state, accept, ['abcdef012345', 'ffffffffffff'], read)).toBe(2);
      expect([...acceptedIds(accept)].sort()).toEqual(['0123456789ab', 'abcdef012345']);
      expect(acceptedIds(path.join(dir, 'none'))).toEqual(new Set());
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('the panel shows the findings and „Ist in Ordnung“ hands them to the helper', async () => {
    const password = await setInitialAdminPassword(app.panelDb, app.secrets.opaqueServerSetup);
    app.panelDb.run('UPDATE admin SET must_change_password = 0');
    const admin = new Agent(app.adminApi, ADMIN_ORIGIN);
    await client.ready();
    const start = client.startLogin(password);
    const first = await admin.json<{ attemptId: string; loginResponse: string }>(
      'POST',
      '/api/login/start',
      { startLoginRequest: start.request },
    );
    const result = client.finishLogin(password, start.state, first.body.loginResponse)!;
    await admin.json('POST', '/api/login/finish', {
      attemptId: first.body.attemptId,
      finishLoginRequest: result.finishRequest,
    });
    expect((await admin.json('GET', '/api/server-info')).body).toMatchObject({
      ioc: { state: null, findings: [] },
    });
    fs.writeFileSync(app.config.iocFile, STATE);
    expect((await admin.json('GET', '/api/server-info')).body).toMatchObject({
      ioc: { state: 'ok', findings: [{ id: '0123456789ab' }, { id: 'abcdef012345' }] },
    });
    const accepted = await admin.json('POST', '/api/server-info/ioc-accept', {
      ids: ['0123456789ab'],
    });
    expect(accepted.status).toBe(200);
    expect(accepted.body).toMatchObject({ ioc: { findings: [{ id: 'abcdef012345' }] } });
    expect(fs.readFileSync(app.config.iocAcceptFile, 'utf8')).toBe('0123456789ab\n');
    for (const ids of [[], ['nicht-hex'], ['0123456789AB']]) {
      expect((await admin.json('POST', '/api/server-info/ioc-accept', { ids })).status).toBe(400);
    }
    expect(
      (
        await new Agent(app.adminApi, ADMIN_ORIGIN).json('POST', '/api/server-info/ioc-accept', {
          ids: ['0123456789ab'],
        })
      ).status,
    ).toBe(401);
  });
});

describe('signs of an intrusion: the root helper', () => {
  /** Runs a function of server-check.sh with the collectors replaced by the file `now`. */
  function run(dir: string, call: string) {
    return spawnSync(
      'bash',
      [
        '-c',
        `source "$1/deploy/server-check.sh" 2>/dev/null
         D="$2"
         as_service() { "$@"; }
         as_panel() { "$@"; }
         write_state() { cat >"$D/$1"; }
         ops_report() { printf 'report %s | %s\\n' "$1" "$3" >>"$D/reports"; }
         ioc_collect() { [[ -f $D/fail ]] && { echo kaputt >&2; return 1; }; cat "$D/now"; }
         ${call}`,
        '_',
        REPO,
        dir,
      ],
      { encoding: 'utf8', env: { ...process.env, PATH: process.env['PATH'] ?? '' } },
    );
  }
  const reports = (dir: string) =>
    fs.existsSync(path.join(dir, 'reports'))
      ? fs.readFileSync(path.join(dir, 'reports'), 'utf8').trim().split('\n')
      : [];

  it('first run takes the baseline; new findings once into the log; accepted ones leave', () => {
    const dir = tempDir();
    try {
      const base = path.join(dir, 'base');
      fs.writeFileSync(path.join(dir, 'now'), 'port tcp 0.0.0.0:22 sshd\n');
      const first = run(dir, 'check_ioc "$D/base"');
      expect(first.status, first.stderr).toBe(0);
      expect(fs.readFileSync(path.join(base, 'baseline'), 'utf8')).toBe(
        'port tcp 0.0.0.0:22 sshd\n',
      );
      expect(fs.readFileSync(path.join(dir, 'ioc'), 'utf8')).toMatch(
        /^checked_at=\d+\nstate=ok\nbaseline_at=\d+\nfindings=0\n$/,
      );
      expect(reports(dir)).toEqual([]);
      // Something new: a program in /tmp and a new port.
      fs.writeFileSync(
        path.join(dir, 'now'),
        'port tcp 0.0.0.0:22 sshd\nport tcp 0.0.0.0:4444 nc\ntmp /tmp/pe-ioc-test\n',
      );
      run(dir, 'check_ioc "$D/base"');
      run(dir, 'check_ioc "$D/base"'); // the same again: not reported twice
      expect(reports(dir)).toEqual([
        'report Einbruchsspuren | Auffälligkeit auf dem Server (neuer offener Port): tcp 0.0.0.0:4444 nc',
        'report Einbruchsspuren | Auffälligkeit auf dem Server (ausführbare Datei in einem temporären Ordner): /tmp/pe-ioc-test',
      ]);
      const state = parseIoc(fs.readFileSync(path.join(dir, 'ioc'), 'utf8'));
      expect(state.findings.map((f) => f.detail)).toEqual([
        'tcp 0.0.0.0:4444 nc',
        '/tmp/pe-ioc-test',
      ]);
      // „Ist in Ordnung“ for the port: it joins the baseline, the accept file is gone.
      const port = state.findings[0]!.id;
      fs.writeFileSync(path.join(dir, 'accept'), `${port}\nkein-id\n`);
      const accepted = run(dir, 'ioc_accept "$D/base" "$D/accept"');
      expect(accepted.status, accepted.stderr).toBe(0);
      expect(fs.existsSync(path.join(dir, 'accept'))).toBe(false);
      expect(fs.readFileSync(path.join(base, 'baseline'), 'utf8')).toContain(
        'port tcp 0.0.0.0:4444 nc\n',
      );
      expect(
        parseIoc(fs.readFileSync(path.join(dir, 'ioc'), 'utf8')).findings.map((f) => f.detail),
      ).toEqual(['/tmp/pe-ioc-test']);
      // Gone from the server: no longer a finding.
      fs.writeFileSync(path.join(dir, 'now'), 'port tcp 0.0.0.0:22 sshd\n');
      run(dir, 'check_ioc "$D/base"');
      expect(parseIoc(fs.readFileSync(path.join(dir, 'ioc'), 'utf8')).findings).toEqual([]);
      // A failed check is never an all-clear.
      fs.writeFileSync(path.join(dir, 'fail'), '');
      run(dir, 'check_ioc "$D/base"');
      expect(fs.readFileSync(path.join(dir, 'ioc'), 'utf8')).toMatch(/state=failed\n$/);
      expect(reports(dir).at(-1)).toContain('fehlgeschlagen');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('at most ten findings one by one, the rest in one line', () => {
    const dir = tempDir();
    try {
      fs.writeFileSync(path.join(dir, 'now'), '');
      run(dir, 'check_ioc "$D/base"');
      fs.writeFileSync(
        path.join(dir, 'now'),
        Array.from({ length: 13 }, (_, i) => `tmp /tmp/f${String(i).padStart(2, '0')}\n`).join(''),
      );
      run(dir, 'check_ioc "$D/base"');
      const lines = reports(dir);
      expect(lines).toHaveLength(11);
      expect(lines.at(-1)).toBe(
        'report Einbruchsspuren | Dazu 3 weitere Auffälligkeiten auf dem Server.',
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('installed like the other daily checks; skipped after a rollback', () => {
    const unit = (name: string) => fs.readFileSync(path.join(REPO, 'deploy/systemd', name), 'utf8');
    expect(unit('posteulen-ioc.service')).toMatch(
      /^ExecStart=\/opt\/posteulen\/current\/deploy\/server-check\.sh ioc$/m,
    );
    expect(unit('posteulen-ioc.service')).toMatch(
      /^ConditionPathExists=\/opt\/posteulen\/current\/deploy\/systemd\/posteulen-ioc\.service$/m,
    );
    expect(unit('posteulen-ioc-accept.service')).toMatch(/server-check\.sh ioc-accept$/m);
    expect(unit('posteulen-ioc-accept.path')).toMatch(
      /^PathModified=\/var\/lib\/posteulen-panel\/ioc-accept$/m,
    );
    const configure = fs.readFileSync(path.join(REPO, 'deploy/configure.sh'), 'utf8');
    for (const name of ['ioc.service', 'ioc.timer', 'ioc-accept.service', 'ioc-accept.path'])
      expect(configure).toMatch(
        new RegExp(`for unit in [^;]*posteulen-${name.replace('.', '\\.')}[ ;]`),
      );
    expect(configure).toMatch(
      /enable --now --quiet [^\n]*posteulen-osv\.timer \\\n\s+posteulen-ioc\.timer posteulen-ioc-accept\.path[ \n]/,
    );
  });
});
