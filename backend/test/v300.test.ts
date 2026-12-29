/**
 * Version 3.0.0: what the server contributes to the live view (SPEC 8.14) – the rest of the
 * flight plan with the owl list (no extra requests), and the exception in the CSP only on the
 * players' web address.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { sealLetter, type LetterMeta } from '@posteulen/shared/crypto/letter.ts';
import { TIME } from '@posteulen/shared/constants.ts';
import type { Segment } from '@posteulen/shared/game/flight.ts';
import type { VacationTrip } from '@posteulen/shared/game/vacation.ts';
import { trackAt, type LiveTrack } from '@posteulen/shared/live/live.ts';
import { CSP_APP, CSP_APP_LIVE } from '@posteulen/shared/security/headers.ts';
import { listenTor } from '../src/http/server.ts';
import { generateCaddyfile } from '../src/ops/caddyfile.ts';
import {
  advanceTo,
  borrowOwl,
  buyOwl,
  couple,
  HAMBURG,
  ONION,
  person,
  setGold,
  testApp,
  TorAgent,
  withoutBots,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp;
let anna: Person;
let ben: Person;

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

async function sendLetter(owlId: string) {
  const prepared = await anna.agent.json<{
    token: string;
    letters: { recipientId: string; letterId: string; sentAt: number }[];
  }>('POST', '/api/letters/prepare', { recipients: [ben.id], parchment: 'small', owlId });
  expect(prepared.status, JSON.stringify(prepared.body)).toBe(200);
  const letter = prepared.body.letters[0]!;
  const meta: LetterMeta = {
    letterId: letter.letterId,
    senderId: anna.id,
    recipientId: ben.id,
    sentAt: letter.sentAt,
    kind: 'letter',
    parchment: 'small',
  };
  const sealed = await sealLetter(meta, 'Hallo!', {
    senderEd25519Secret: anna.identity.ed25519Secret,
    senderKemPublic: null,
    recipientKemPublic: null,
    senderX25519Public: anna.identity.x25519Public,
    recipientX25519Public: ben.identity.x25519Public,
  });
  const sent = await anna.agent.json<{ letters: { arrivesAt: number }[]; returnsAt: number }>(
    'POST',
    '/api/letters/send',
    {
      token: prepared.body.token,
      items: [
        {
          letterId: letter.letterId,
          ciphertext: toBase64Url(sealed.ciphertext),
          wrapRecipient: toBase64Url(sealed.wrapRecipient),
          wrapSender: toBase64Url(sealed.wrapSender),
        },
      ],
    },
  );
  expect(sent.status, JSON.stringify(sent.body)).toBe(200);
  return sent.body;
}

interface OwlItem {
  id: string;
  state: string;
  live: LiveTrack | null;
}

const owls = async (): Promise<OwlItem[]> =>
  (await anna.agent.json<{ owls: OwlItem[] }>('GET', '/api/owls')).body.owls;

describe('the flight plan for the live view (v3.0, SPEC 8.14)', () => {
  it('own and loan owls on their way carry the rest of their plan, owls at home none', async () => {
    setGold(app, anna, 1000);
    const owl = await buyOwl(app, anna, 'virginiauhu', 'Uhu');
    expect((await owls()).find((item) => item.id === owl)?.live).toBeNull();
    app.db.run('UPDATE owls SET energy = 1300 WHERE id = ?', owl);
    const sent = await sendLetter(owl);
    const plan = JSON.parse(
      app.db.get<{ plan: string }>('SELECT plan FROM flights WHERE owl_id = ?', owl)!.plan,
    ) as Segment[];
    const now = app.clock.now;
    let live = (await owls()).find((item) => item.id === owl)!.live!;
    expect('segments' in live && live.segments).toEqual(plan.filter((s) => s.t1 >= now));
    // Half way: what lies behind is left out, the position is the same as on the map.
    advanceTo(app, Math.round((now + sent.letters[0]!.arrivesAt) / 2));
    live = (await owls()).find((item) => item.id === owl)!.live!;
    const segments = 'segments' in live ? live.segments : [];
    expect(segments.length).toBeLessThanOrEqual(plan.length);
    expect(segments.every((s) => s.t1 >= app.clock.now)).toBe(true);
    const map = await anna.agent.json<{ flights: { segments: Segment[] }[] }>('GET', '/api/map');
    const onMap = trackAt({ segments: map.body.flights[0]!.segments }, app.clock.now);
    expect(trackAt(live, app.clock.now)).toEqual(onMap);
    // Home again: nothing.
    advanceTo(app, sent.returnsAt + TIME.MINUTE);
    expect((await owls()).find((item) => item.id === owl)?.live).toBeNull();
  });

  it('loan owls as well', async () => {
    setGold(app, anna, 1000);
    const loan = await borrowOwl(anna);
    app.db.run('UPDATE owls SET energy = 1000 WHERE id = ?', loan);
    await sendLetter(loan);
    const live = (await owls()).find((item) => item.id === loan)?.live;
    expect(live && 'segments' in live && live.segments.length).toBeGreaterThan(0);
  });

  it('owls on holiday carry their trip to Inchlonaig and back', async () => {
    setGold(app, anna, 500);
    const owl = await buyOwl(app, anna, 'waldkauz', 'Waldi');
    const started = await anna.agent.json('POST', '/api/vacation', {
      startsAt: null,
      endsAt: app.clock.now + 14 * TIME.DAY,
    });
    expect(started.status).toBe(200);
    const item = (await owls()).find((entry) => entry.id === owl)!;
    expect(item.state).toBe('vacation');
    const trip = (item.live as { trip: VacationTrip }).trip;
    const map = await anna.agent.json<{ vacation: { owls: { id: string; trip: VacationTrip }[] } }>(
      'GET',
      '/api/map',
    );
    expect(trip).toEqual(map.body.vacation.owls.find((entry) => entry.id === owl)?.trip);
    expect(trackAt(item.live!, app.clock.now + TIME.HOUR)?.flying).toBe(true);
  });
});

describe('the CSP exception only for the players on the web (v3.0, SPEC 6, 8.14)', () => {
  it('neither the onion sites nor the panels may contact the picture service', () => {
    const host = (letter: string) => `${letter.repeat(56)}.onion`;
    const file = generateCaddyfile({
      domain: 'posteulen.test',
      testMode: true,
      webRoot: '/w',
      adminRoot: '/a',
      botsRoot: '/b',
      localDir: '/etc/posteulen/local',
      userPort: 3001,
      adminPort: 3002,
      botsPort: 3003,
      onion: { host: host('a'), listenPort: 3005, apiPort: 3004, active: true },
      adminOnion: { host: host('b'), listenPort: 3006, apiPort: 3008 },
      botsOnion: { host: host('c'), listenPort: 3007, apiPort: 3009 },
    });
    const block = (address: string) => file.slice(file.indexOf(address)).split('\n}\n')[0] ?? '';
    expect(block('posteulen.test {')).toContain(CSP_APP_LIVE);
    for (const address of [
      `http://${host('a')}:3005 {`,
      `http://${host('b')}:3006 {`,
      `http://${host('c')}:3007 {`,
      'admin.posteulen.test {',
      'bots.posteulen.test {',
    ]) {
      expect(block(address)).toContain(CSP_APP);
      expect(block(address)).not.toContain('geodatenzentrum');
    }
    // Tor only: no web site at all, so no exception anywhere.
    const torOnly = generateCaddyfile({
      domain: 'posteulen.test',
      testMode: true,
      torOnly: true,
      webRoot: '/w',
      adminRoot: '/a',
      botsRoot: '/b',
      localDir: '/etc/posteulen/local',
      userPort: 3001,
      adminPort: 3002,
      botsPort: 3003,
      onion: { host: host('a'), listenPort: 3005, apiPort: 3004, active: true },
      adminOnion: { host: host('b'), listenPort: 3006, apiPort: 3008 },
      botsOnion: { host: host('c'), listenPort: 3007, apiPort: 3009 },
    });
    expect(torOnly).not.toContain('geodatenzentrum');
  });
});

describe('the pages learn whether they came through Tor (v3.0, SPEC 8.14)', () => {
  it('via the onion address no live view is offered', async () => {
    const tor = await testApp({ env: { POSTEULEN_ONION: ONION } });
    try {
      const port = await listenTor(tor.userApi, '127.0.0.1', 0);
      const viaTor = await new TorAgent(tor, port).json('GET', '/api/edition');
      expect(viaTor.body).toEqual({ torOnly: false, viaTor: true });
      const web = await (await person(tor, 'Webby')).agent.json('GET', '/api/edition');
      expect(web.body).toEqual({ torOnly: false, viaTor: false });
    } finally {
      await tor.close();
    }
  });
});
