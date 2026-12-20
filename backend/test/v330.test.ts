/**
 * Version 3.3.0 (server side): the two rare species (SPEC 9.2.2), vouchers for chicks (13, 9.9)
 * and migration 0037.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OWL, TIME } from '@posteulen/shared/constants.ts';
import { maxOwnOwls } from '@posteulen/shared/game/owls.ts';
import { wildSpeciesOf } from '@posteulen/shared/game/rescue.ts';
import { SPECIES } from '@posteulen/shared/species.ts';
import { createVoucher } from '../src/admin/vouchers.ts';
import type { OwlRow } from '../src/owls/model.ts';
import {
  advanceTo,
  panelAgent,
  person,
  setGold,
  testApp,
  withoutBots,
  type Person,
  type SentPush,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp & { pushes: SentPush[] };
let anna: Person;

beforeEach(async () => {
  app = await testApp();
  anna = await person(app, 'Anna');
  withoutBots(app);
});
afterEach(async () => {
  await app.close();
});

const now = () => app.clock.now;
const RARE = ['zimtwangenkauz', 'moosohreule'];

describe('the rare species (SPEC 9.2.2)', () => {
  it('are not for sale, not in the post office and never wild, but count for the limit', async () => {
    expect(maxOwnOwls()).toBe(SPECIES.length);
    expect(maxOwnOwls()).toBe(23);
    setGold(app, anna, 5000);
    for (const species of RARE) {
      const bought = await anna.agent.json('POST', '/api/owls/buy', { species });
      expect(bought.status).toBe(400);
      expect(bought.body).toMatchObject({ code: 'owl_not_for_sale' });
    }
    const offer = await anna.agent.json<{ offer: { species: string }[] }>('GET', '/api/menagerie');
    expect(offer.body.offer.map((item) => item.species)).not.toContain(RARE[0]);
    expect(offer.body.offer.map((item) => item.species)).not.toContain(RARE[1]);
    for (const tier of ['cheap', 'dear'] as const)
      for (const species of wildSpeciesOf(tier)) expect(RARE).not.toContain(species.id);
  });

  it('come with a voucher – chosen or by a random voucher', async () => {
    for (const species of RARE) {
      const voucher = createVoucher(app.ctx, { kind: 'owl', species }, now());
      const redeemed = await anna.agent.json('POST', '/api/vouchers/redeem', {
        code: voucher.code,
      });
      expect(redeemed.body).toEqual({ kind: 'owl', species, chick: false });
    }
    // A random voucher draws among all species but the phoenix – the rare ones included.
    const seen = new Set<string>();
    for (let i = 0; i < 400 && seen.size < 2; i++) {
      app.db.run("DELETE FROM owls WHERE owner_id = ? AND species NOT IN ('x')", anna.id);
      const voucher = createVoucher(app.ctx, { kind: 'owl', species: 'random' }, now());
      const redeemed = await anna.agent.json<{ species: string }>('POST', '/api/vouchers/redeem', {
        code: voucher.code,
      });
      expect(redeemed.body.species).not.toBe('phoenix');
      if (RARE.includes(redeemed.body.species)) seen.add(redeemed.body.species);
    }
    expect([...seen].sort()).toEqual([...RARE].sort());
  });
});

describe('vouchers for chicks (SPEC 13, 9.9)', () => {
  it('bring a chick that grows up seven days later and cannot be given on before', async () => {
    const voucher = createVoucher(
      app.ctx,
      { kind: 'owl', species: 'moosohreule', chick: true },
      now(),
    );
    const listed = await (
      await panelAgent(app)
    ).json<{ vouchers: { chick: boolean }[] }>('GET', '/api/vouchers');
    expect(listed.body.vouchers[0]?.chick).toBe(true);
    const redeemed = await anna.agent.json('POST', '/api/vouchers/redeem', { code: voucher.code });
    expect(redeemed.body).toEqual({ kind: 'owl', species: 'moosohreule', chick: true });
    const chick = app.db.get<OwlRow>('SELECT * FROM owls WHERE owner_id = ?', anna.id)!;
    expect(chick.is_chick).toBe(1);
    expect(chick.name).toBeNull();
    expect(chick.clutch_id).toBeNull();
    expect(chick.adult_at).toBe(now() + OWL.CHICK_ADULT_AT_RECIPIENT_DAYS * TIME.DAY);
    // Naming it is the usual mandatory dialog; giving it away is not possible as a chick.
    expect(
      (await anna.agent.json('POST', `/api/owls/${chick.id}/name`, { name: 'Moosi' })).status,
    ).toBe(200);
    const list = await anna.agent.json<{
      owls: { id: string; isChick: boolean; canGift?: boolean }[];
    }>('GET', '/api/owls');
    expect(list.body.owls[0]).toMatchObject({ id: chick.id, isChick: true });
    expect(list.body.owls[0]?.canGift ?? false).toBe(false);
    advanceTo(app, now() + OWL.CHICK_ADULT_AT_RECIPIENT_DAYS * TIME.DAY + TIME.MINUTE);
    const grown = app.db.get<OwlRow>('SELECT * FROM owls WHERE id = ?', chick.id)!;
    expect(grown.is_chick).toBe(0);
    expect(grown.energy).toBe(630);
  });

  it('still bring an adult owl by default, and the phoenix always grown up', async () => {
    const adult = createVoucher(app.ctx, { kind: 'owl', species: 'waldkauz' }, now());
    expect(
      (await anna.agent.json('POST', '/api/vouchers/redeem', { code: adult.code })).body,
    ).toEqual({ kind: 'owl', species: 'waldkauz', chick: false });
    const phoenix = createVoucher(app.ctx, { kind: 'owl', species: 'phoenix', chick: true }, now());
    expect(
      (await anna.agent.json('POST', '/api/vouchers/redeem', { code: phoenix.code })).body,
    ).toEqual({ kind: 'owl', species: 'phoenix', chick: false });
  });

  it('accepts the chick flag only for owls (strict schema)', async () => {
    const admin = await panelAgent(app);
    expect(
      (await admin.json('POST', '/api/vouchers', { kind: 'owl', species: 'waldkauz', chick: true }))
        .status,
    ).toBe(200);
    expect(
      (await admin.json('POST', '/api/vouchers', { kind: 'gold', gold: 10, chick: true })).status,
    ).toBe(400);
  });
});
