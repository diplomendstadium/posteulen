/**
 * v3.3.0: voluntary error reports for letters that cannot be shown (SPEC 8.4.3, 13 item 7) –
 * only participants, once per side, a pseudonymous case ID, never letter contents, IDs or
 * names, 30 days, never merged with other entries, tower guards only learn that there is one.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIME } from '@posteulen/shared/constants.ts';
import { DIAGNOSIS, type DiagnosisData } from '@posteulen/shared/diagnosis.ts';
import { sampleReport } from '../../shared/test/diagnosis-fixture.ts';
import { logError } from '../src/ops/error-log.ts';
import { randomId } from '../src/security/ids.ts';
import {
  HAMBURG,
  advanceTo,
  couple,
  panelAgent,
  person,
  testApp,
  withoutBots,
  type Person,
  type SentPush,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp & { pushes: SentPush[] };
let anna: Person;
let ben: Person;

/** Bytes that must never show up anywhere outside the letter itself. */
const CANARY = 'KANARIENVOGEL-7f3a9c';

beforeEach(async () => {
  app = await testApp();
  anna = await person(app, 'Anna');
  ben = await person(app, 'Ben', HAMBURG);
  withoutBots(app);
  await couple(anna, ben);
});
afterEach(async () => {
  await app.close();
});

/** A delivered letter from `from` to `to` whose ciphertext carries the canary. */
function letter(from: Person, to: Person): string {
  const id = randomId();
  const canary = new TextEncoder().encode(CANARY.repeat(20));
  app.db.run(
    `INSERT INTO letters (id, sender_id, recipient_id, kind, parchment, sent_at, arrives_at,
                          ciphertext, wrap_recipient, wrap_sender, status, owl_name, owl_species)
     VALUES (?, ?, ?, 'letter', 'small', ?, ?, ?, ?, ?, 'delivered', 'Kanarius', 'waldkauz')`,
    id,
    from.id,
    to.id,
    app.clock.now - TIME.HOUR,
    app.clock.now - TIME.MINUTE,
    canary,
    canary,
    canary,
  );
  return id;
}

function report(
  who: Person,
  letterId: string,
  role: 'sender' | 'recipient',
  change: (data: DiagnosisData) => unknown = (data) => data,
) {
  return who.agent.json<{ ok?: boolean; code?: string }>(
    'POST',
    `/api/letters/${letterId}/diagnosis`,
    { report: change(sampleReport(role)) },
  );
}

interface AdminEntry {
  id: number;
  what: string;
  cause: string;
  diagnosis?: {
    caseId: string | null;
    reports: { role: string; data: DiagnosisData; text: string; backend: string }[];
  };
}

async function adminEntries(): Promise<AdminEntry[]> {
  const admin = await panelAgent(app);
  return (await admin.json<{ entries: AdminEntry[] }>('GET', '/api/errors')).body.entries;
}

/** Everything the server keeps or shows of the reports. */
async function everything(): Promise<string> {
  const admin = await panelAgent(app);
  return JSON.stringify([
    app.db.all('SELECT * FROM error_log'),
    app.db.all('SELECT * FROM diagnosis_reports'),
    app.db.all("SELECT params FROM system_messages WHERE type = 'admin_info_error'"),
    (await admin.json('GET', '/api/errors')).body,
    (await admin.json('GET', '/api/errors/export')).body,
  ]);
}

describe('who may report, and how often', () => {
  it('both sides of a letter, once each: the same case, side by side in one entry', async () => {
    const id = letter(anna, ben);
    expect((await report(ben, id, 'recipient')).body).toEqual({ ok: true });
    expect((await report(anna, id, 'sender')).body).toEqual({ ok: true });
    const entries = (await adminEntries()).filter((entry) => entry.diagnosis);
    expect(entries).toHaveLength(1);
    const { caseId, reports } = entries[0]!.diagnosis!;
    expect(caseId).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    expect(reports.map((r) => r.role).sort()).toEqual(['recipient', 'sender']);
    expect(reports[0]!.text).toContain(`Fall ${caseId}`);
    expect(entries[0]!.what).toBe(
      'Freiwilliger Fehlerbericht: Ein Gerät konnte einen Brief nicht anzeigen.',
    );
    // The letter list says so – to the side that reported only.
    const seen = async (who: Person, peer: Person) =>
      (
        await who.agent.json<{ letters: { id: string; diagnosed: boolean }[] }>(
          'GET',
          `/api/chats/${peer.id}/letters`,
        )
      ).body.letters.find((l) => l.id === id)?.diagnosed;
    expect(await seen(ben, anna)).toBe(true);
    expect(await seen(anna, ben)).toBe(true);
    const other = letter(ben, anna);
    await report(anna, other, 'recipient');
    expect(
      (
        await ben.agent.json<{ letters: { id: string; diagnosed: boolean }[] }>(
          'GET',
          `/api/chats/${anna.id}/letters`,
        )
      ).body.letters.find((l) => l.id === other)?.diagnosed,
    ).toBe(false);
  });

  it('a second report of the same side is refused – also in parallel and after deletion', async () => {
    const id = letter(anna, ben);
    const parallel = await Promise.all([
      report(ben, id, 'recipient'),
      report(ben, id, 'recipient'),
      report(ben, id, 'recipient'),
    ]);
    expect(parallel.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(parallel.find((r) => r.status === 409)!.body).toEqual({ code: 'diagnosis_sent' });
    expect(app.db.all('SELECT 1 FROM diagnosis_reports')).toHaveLength(1);
    // Deleting the entry deletes its reports – a new report is still refused.
    const entry = (await adminEntries()).find((e) => e.diagnosis)!;
    const admin = await panelAgent(app);
    expect((await admin.json('DELETE', `/api/errors/${entry.id}`)).status).toBe(200);
    expect(app.db.all('SELECT 1 FROM diagnosis_reports')).toEqual([]);
    expect((await report(ben, id, 'recipient')).status).toBe(409);
  });

  it('only participants, on their own side, with exactly the listed fields', async () => {
    const id = letter(anna, ben);
    const clara = await person(app, 'Clara');
    expect((await report(clara, id, 'recipient')).status).toBe(404);
    expect((await report(ben, randomId(), 'recipient')).status).toBe(404);
    expect((await report(ben, id, 'sender')).status).toBe(400);
    expect((await report(ben, 'kein-brief!', 'recipient')).status).toBe(400);
    // Unknown fields, free text, exact times, contents: refused.
    const bad: ((data: DiagnosisData) => unknown)[] = [
      (data) => ({ ...data, note: 'hallo' }),
      (data) => ({ ...data, letter: { ...data.letter, text: CANARY } }),
      (data) => ({ ...data, error: { ...data.error, code: 'TypeError: x is undefined' } }),
      (data) => ({ ...data, error: { ...data.error, at: data.error.at + 1234 } }),
      (data) => ({ ...data, versions: { ...data.versions, app: `3.3.0 ${CANARY}` } }),
      (data) => ({ ...data, device: { ...data.device, browser: 'Mozilla/5.0 (X11; Linux)' } }),
      (data) => ({ ...data, device: { ...data.device, browserVersion: 146.2 } }),
      (data) => ({ ...data, format: 2 }),
    ];
    for (const change of bad) expect((await report(ben, id, 'recipient', change)).status).toBe(400);
    const extra = await ben.agent.json('POST', `/api/letters/${id}/diagnosis`, {
      report: sampleReport('recipient'),
      letterId: id,
    });
    expect(extra.status).toBe(400);
    const huge = await ben.agent.json('POST', `/api/letters/${id}/diagnosis`, {
      report: sampleReport('recipient'),
      padding: 'x'.repeat(DIAGNOSIS.MAX_BODY_BYTES),
    });
    expect(huge.status).toBe(413);
    // None of it left a trace or used up the one report.
    expect(app.db.all('SELECT 1 FROM diagnosis_reports')).toEqual([]);
    expect((await report(ben, id, 'recipient')).status).toBe(200);
    // Not signed in: nothing.
    const { Agent, USER_ORIGIN } = await import('./auth-helpers.ts');
    const stranger = new Agent(app.userApi, USER_ORIGIN);
    expect(
      (
        await stranger.json('POST', `/api/letters/${id}/diagnosis`, {
          report: sampleReport('sender'),
        })
      ).status,
    ).toBe(401);
  });

  it('at most ten reports per account and day', async () => {
    const ids = Array.from({ length: DIAGNOSIS.MAX_PER_DAY + 1 }, () => letter(anna, ben));
    for (const id of ids.slice(0, DIAGNOSIS.MAX_PER_DAY))
      expect((await report(ben, id, 'recipient')).status).toBe(200);
    const last = ids.at(-1)!;
    expect((await report(ben, last, 'recipient')).body).toEqual({ code: 'diagnosis_limit' });
    // The refused report did not mark the letter: tomorrow it goes.
    advanceTo(app, app.clock.now + TIME.DAY);
    expect((await report(ben, last, 'recipient')).status).toBe(200);
  });

  it('too many reports on the instance in one hour: later', async () => {
    const id = letter(anna, ben);
    for (let i = 0; i < DIAGNOSIS.MAX_PER_HOUR; i++)
      app.db.run(
        "INSERT INTO error_log (at, last_at, component, severity, what, cause, action, diagnosis) VALUES (?, ?, 'x', 'error', 'x', 'x', 'x', 1)",
        app.clock.now,
        app.clock.now,
      );
    const errorId = app.db.get<{ id: number }>('SELECT MAX(id) AS id FROM error_log')!.id;
    for (let i = 0; i < DIAGNOSIS.MAX_PER_HOUR; i++)
      app.db.run(
        "INSERT INTO diagnosis_reports (error_id, case_id, role, received_at, backend, data) VALUES (?, ?, 'sender', ?, '3.3.0', '{}')",
        errorId,
        `X${i}`,
        app.clock.now - TIME.MINUTE,
      );
    expect((await report(ben, id, 'recipient')).body).toEqual({ code: 'diagnosis_busy' });
  });
});

describe('the case ID and what is kept', () => {
  it('differs between letters of the same two people; no IDs, names or contents anywhere', async () => {
    const first = letter(anna, ben);
    const second = letter(anna, ben);
    await report(ben, first, 'recipient');
    await report(ben, second, 'recipient');
    await report(anna, second, 'sender');
    const entries = (await adminEntries()).filter((entry) => entry.diagnosis);
    expect(entries).toHaveLength(2);
    const cases = entries.map((entry) => entry.diagnosis!.caseId);
    expect(new Set(cases).size).toBe(2);
    const all = await everything();
    for (const secret of [
      first,
      second,
      anna.id,
      ben.id,
      'Anna',
      'Ben',
      'Kanarius',
      CANARY,
      Buffer.from(CANARY).toString('base64').slice(0, 12),
    ])
      expect(all, secret).not.toContain(secret);
    // The export copies every entry with every report, as plain text.
    const admin = await panelAgent(app);
    const { text } = (await admin.json<{ text: string }>('GET', '/api/errors/export')).body;
    for (const caseId of cases) expect(text).toContain(`Fall ${caseId}`);
    expect(text).toContain('[error]');
    expect(text).toContain('code: signature');
    expect(text.match(/=== Eintrag /g)?.length).toBe(
      app.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM error_log')!.n,
    );
  });

  it('entries with reports are never merged with other messages of the hour', async () => {
    const id = letter(anna, ben);
    await report(ben, id, 'recipient');
    const entry = app.db.get<{ id: number; what: string; cause: string; component: string }>(
      'SELECT id, what, cause, component FROM error_log WHERE diagnosis = 1',
    )!;
    logError(
      app.db,
      {
        component: entry.component,
        severity: 'error',
        what: entry.what,
        cause: entry.cause,
        action: 'x',
      },
      app.clock.now,
    );
    logError(
      app.db,
      {
        component: entry.component,
        severity: 'error',
        what: entry.what,
        cause: entry.cause,
        action: 'x',
      },
      app.clock.now,
    );
    const rows = app.db.all<{ diagnosis: number; count: number }>(
      'SELECT diagnosis, count FROM error_log ORDER BY id',
    );
    expect(rows).toEqual([
      { diagnosis: 1, count: 1 },
      { diagnosis: 0, count: 2 },
    ]);
  });

  it('every report goes 30 days after it arrived – a later one does not extend it', async () => {
    const id = letter(anna, ben);
    await report(ben, id, 'recipient');
    advanceTo(app, app.clock.now + 20 * TIME.DAY);
    await report(anna, id, 'sender');
    advanceTo(app, app.clock.now + 10 * TIME.DAY + TIME.MINUTE);
    let reports = (await adminEntries()).find((entry) => entry.diagnosis)!.diagnosis!.reports;
    expect(reports.map((r) => r.role)).toEqual(['sender']);
    advanceTo(app, app.clock.now + 20 * TIME.DAY);
    const entries = await adminEntries();
    reports = entries.find((entry) => entry.diagnosis)?.diagnosis?.reports ?? [];
    expect(reports).toEqual([]);
    expect(app.db.all('SELECT 1 FROM diagnosis_reports')).toEqual([]);
  });
});

describe('tower guards (admin info)', () => {
  it('learn that a report exists – never its data or case ID, and they cannot read it', async () => {
    const admin = await panelAgent(app);
    const clara = await person(app, 'Clara');
    withoutBots(app);
    await admin.json('POST', '/api/admin-info', { name: 'Clara', until: null });
    const id = letter(anna, ben);
    await report(ben, id, 'recipient');
    const messages = app.db.all<{ params: string }>(
      "SELECT params FROM system_messages WHERE user_id = ? AND type = 'admin_info_error'",
      clara.id,
    );
    expect(messages).toHaveLength(1);
    const params = JSON.parse(messages[0]!.params) as Record<string, unknown>;
    expect(params['diagnosis']).toBe(1);
    expect(Object.keys(params).sort()).toEqual(
      ['action', 'cause', 'component', 'diagnosis', 'severity', 'what'].sort(),
    );
    const caseId = app.db.get<{ case_id: string }>(
      'SELECT case_id FROM diagnosis_reports',
    )!.case_id;
    expect(messages[0]!.params).not.toContain(caseId);
    expect(messages[0]!.params).not.toContain('firefox');
    // The second side's report adds no message.
    await report(anna, id, 'sender');
    expect(
      app.db.all(
        "SELECT 1 FROM system_messages WHERE user_id = ? AND type = 'admin_info_error'",
        clara.id,
      ),
    ).toHaveLength(1);
    // The player API has no error log.
    expect((await clara.agent.json('GET', '/api/errors')).status).toBe(404);
    expect((await clara.agent.json('GET', '/api/errors/export')).status).toBe(404);
  });
});
