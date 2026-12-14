/**
 * Version 3.0.1: the rescue centre always nurses one wild owl of the cheaper and one of the
 * dearer half of the species, and refills the half that left (SPEC 8.13); a letter goes to at
 * most three recipients (SPEC 8.4).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LETTER } from '@posteulen/shared/constants.ts';
import { wildTierOf } from '@posteulen/shared/game/rescue.ts';
import {
  BERLIN,
  buyOwl,
  couple,
  HAMBURG,
  person,
  seededRandom,
  setGold,
  testApp,
  withoutBots,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp;
let anna: Person;

beforeEach(async () => {
  app = await testApp();
  anna = await person(app, 'Anna');
  withoutBots(app);
});

afterEach(async () => {
  await app.close();
});

function setRandom(value: number | (() => number)): void {
  (app.ctx as { random: () => number }).random = typeof value === 'number' ? () => value : value;
}

interface WildOwl {
  id: string;
  species: string;
}

async function wild(): Promise<WildOwl[]> {
  return (await anna.agent.json<{ wild: WildOwl[] }>('GET', '/api/rescue')).body.wild;
}

function tiers(owls: readonly WildOwl[]): string[] {
  return owls.map((owl) => wildTierOf(owl.species) ?? 'none').sort();
}

/** Heals a wild owl and lets it go (into freedom, or to Anna as a post owl). */
async function heal(owl: WildOwl): Promise<void> {
  app.db.run('UPDATE rescue_wild SET needed = 1 WHERE id = ?', owl.id);
  expect((await anna.agent.json('POST', `/api/rescue/wild/${owl.id}/pet`, {})).body).toMatchObject({
    healed: true,
  });
  expect((await anna.agent.json('POST', `/api/rescue/wild/${owl.id}/release`, {})).status).toBe(
    200,
  );
}

describe('rescue centre: one cheap and one dear wild owl (SPEC 8.13)', () => {
  it('the first visit brings one owl of each half, whatever the dice say', async () => {
    const random = seededRandom(11);
    for (let round = 0; round < 12; round++) {
      setRandom(random);
      app.db.run('DELETE FROM rescue_wild WHERE user_id = ?', anna.id);
      expect(tiers(await wild())).toEqual(['cheap', 'dear']);
    }
  });

  it('a healed owl is replaced by one of the same half', async () => {
    setRandom(seededRandom(5));
    for (const half of ['cheap', 'dear', 'cheap'] as const) {
      const before = await wild();
      const leaving = before.find((owl) => wildTierOf(owl.species) === half)!;
      const staying = before.find((owl) => owl.id !== leaving.id)!;
      await heal(leaving);
      const after = await wild();
      expect(tiers(after)).toEqual(['cheap', 'dear']);
      expect(after.map((owl) => owl.id)).toContain(staying.id);
      expect(after.map((owl) => owl.id)).not.toContain(leaving.id);
    }
  });

  it('wild owls from before of the same half: the next new one comes from the other half', async () => {
    setRandom(seededRandom(3));
    for (const slot of [0, 1]) {
      app.db.run(
        `INSERT INTO rescue_wild (id, user_id, slot, species, sex, name, needed, created_at)
         VALUES (?, ?, ?, 'waldkauz', 'f', 'Alt', 17, 0)`,
        `legacyWild${slot}00000000000`,
        anna.id,
        slot,
      );
    }
    const before = await wild();
    expect(tiers(before)).toEqual(['cheap', 'cheap']);
    await heal(before[0]!);
    expect(tiers(await wild())).toEqual(['cheap', 'dear']);
  });
});

describe('letters: at most three recipients (SPEC 8.4)', () => {
  it('a fourth recipient is refused, also with an owl of one’s own', async () => {
    expect(LETTER.MAX_RECIPIENTS).toBe(3);
    const friends: Person[] = [];
    for (const [index, home] of [HAMBURG, BERLIN, HAMBURG, BERLIN].entries()) {
      const friend = await person(app, `Freund${index}`, home);
      await couple(anna, friend);
      friends.push(friend);
    }
    setGold(app, anna, 500);
    const owlId = await buyOwl(app, anna, 'waldkauz');
    const prepare = (recipients: readonly Person[]) =>
      anna.agent.json<{ code?: string }>('POST', '/api/letters/prepare', {
        recipients: recipients.map((friend) => friend.id),
        parchment: 'small',
        owlId,
      });
    const four = await prepare(friends);
    expect(four.status).toBe(400);
    expect(
      (
        await anna.agent.json('POST', '/api/flights/preview', {
          recipients: friends.map((friend) => friend.id),
        })
      ).status,
    ).toBe(400);
    const three = await prepare(friends.slice(0, 3));
    expect(three.status, JSON.stringify(three.body)).toBe(200);
  });
});
