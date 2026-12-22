/**
 * v3.3.0: a chick no longer flies itself – an adult owl that can carry gold brings it (SPEC 9.9).
 * The choice is the one of a gold transport: an own owl that carries gold and is ready, or a loan
 * owl of the day that carries gold, borrowed on sending at its regular price. A chick that must
 * be given away (a clutch) with neither of them goes with a free owl of the post office, just for
 * this transport; the lot after the deadline always sends such a free owl. The carrier flies by
 * its own rules (speed, energy, motivation, sleep), without any weight penalty; only it gets the
 * kilometres. An own owl flies home after the handover, loan owls and the free owl end there.
 */
import { createHash } from 'node:crypto';
import { MOTIVATION, TIME } from '@posteulen/shared/constants.ts';
import { canAfford } from '@posteulen/shared/game/gold.ts';
import {
  cargoOf,
  loanPrice,
  randomSex,
  speciesById,
  type Load,
} from '@posteulen/shared/game/owls.ts';
import { anyOwlNames } from '@posteulen/shared/names-data.ts';
import { FREE_CARRIER_REF, LOAN_REF_PREFIX } from '@posteulen/shared/schemas/owls.ts';
import { SPECIES } from '@posteulen/shared/species.ts';
import type { Context } from '../context.ts';
import { HttpError } from '../http/errors.ts';
import { languageOf } from '../accounts/language.ts';
import { balance } from '../gold/ledger.ts';
import { isPrivileged } from '../gold/privilege.ts';
import { randomId, utcDay } from '../security/ids.ts';
import { isReady, type OwlRow } from '../owls/model.ts';
import { sortByOwlOrder } from '../owls/order.ts';
import { loanProblem, offerOf } from '../owls/lifecycle.ts';
import { chooseOwl, type ChosenOwl } from './transport.ts';
import { planFlight } from './service.ts';

/** What a carrier must be able to carry: like gold (SPEC 9.9). */
export const CHICK_LOAD: Load = { parchment: 'small', gold: true };

/** Species the post office sends as free carriers: every species of the game that carries gold. */
function freeSpecies(): string[] {
  return SPECIES.filter(
    (species) => !species.mythical && !species.notForSale && species.cargo === 'gold',
  ).map((species) => species.id);
}

/** A number in [0, 1) from a text – the free owl stays the same between preview and sending. */
function share(text: string): number {
  return createHash('sha256').update(text).digest().readUInt32BE(0) / 2 ** 32;
}

/**
 * The free owl of the post office for this chick today: species, name and sex fixed by the chick
 * and the day (UTC), so the preview shows the owl that flies.
 */
export function freeCarrier(ctx: Context, userId: string, chickId: string, now: number): ChosenOwl {
  const seed = `${chickId}:${utcDay(now)}`;
  const pool = freeSpecies();
  const species = pool[Math.floor(share(`${seed}:species`) * pool.length)] ?? 'schneeeule';
  const names = anyOwlNames(languageOf(ctx, userId));
  return {
    id: '',
    kind: 'loan',
    name: names[Math.floor(share(`${seed}:name`) * names.length)] ?? '',
    species,
    sex: randomSex(share(`${seed}:sex`)),
    energy: speciesById(species)?.maxEnergy ?? 0,
    motivation: MOTIVATION.START,
    maxRecipients: 1,
    returnsHome: false,
  };
}

/** Own owls ready to carry a chick (own and borrowed loan owls that carry gold). */
function readyCarriers(ctx: Context, userId: string): OwlRow[] {
  const rows = ctx.db
    .all<OwlRow>(
      "SELECT * FROM owls WHERE owner_id = ? AND state = 'home' AND is_chick = 0 ORDER BY kind DESC, created_at, id",
      userId,
    )
    .filter((owl) => isReady(owl) && cargoOf(owl.species) === 'gold');
  // v3.3.1: in the order the player chose (SPEC 8.10).
  return sortByOwlOrder(ctx, userId, rows);
}

/** Loan owls of today's offer that carry gold and could be borrowed now (and paid). */
function loanCarriers(ctx: Context, userId: string, now: number): string[] {
  const gold = isPrivileged(ctx.db, userId, now)
    ? Number.POSITIVE_INFINITY
    : balance(ctx.db, userId);
  return offerOf(ctx, userId, utcDay(now)).filter(
    (species) =>
      cargoOf(species) === 'gold' &&
      canAfford(gold, loanPrice(species)) &&
      loanProblem(ctx, userId, species, now) === null,
  );
}

/** A chick that must be given away: of an open clutch of its holder (SPEC 9.9). */
export function mustGive(
  ctx: Context,
  userId: string,
  chickId: string,
  clutchId: string | undefined,
): boolean {
  if (clutchId === undefined) return false;
  return (
    ctx.db.get(
      `SELECT 1 FROM clutches c JOIN owls o ON o.clutch_id = c.id
        WHERE c.id = ? AND c.owner_id = ? AND c.gift_state = 'open' AND o.id = ? AND o.owner_id = ?`,
      clutchId,
      userId,
      chickId,
      userId,
    ) !== undefined
  );
}

/** The free owl only for a chick that must be given away and without any other choice. */
export function freeCarrierAllowed(ctx: Context, userId: string, now: number): boolean {
  return readyCarriers(ctx, userId).length === 0 && loanCarriers(ctx, userId, now).length === 0;
}

/**
 * The owl that carries a chick, for planning and sending (nothing is borrowed here): an own or
 * borrowed owl that carries gold, a `loan:<species>` offer that carries gold, or the free owl.
 */
export function chooseCarrier(
  ctx: Context,
  userId: string,
  ref: string,
  chickId: string,
  mandatory: boolean,
  now: number,
): ChosenOwl {
  if (ref === FREE_CARRIER_REF) {
    if (!mandatory || !freeCarrierAllowed(ctx, userId, now))
      throw new HttpError(400, 'carrier_not_free');
    return freeCarrier(ctx, userId, chickId, now);
  }
  if (ref === chickId) throw new HttpError(400, 'owl_cannot_carry');
  return chooseOwl(ctx, userId, ref, now, CHICK_LOAD);
}

export interface CarrierChoice {
  readonly id: string;
  readonly kind: 'own' | 'loan';
  /** A loan owl of the day borrowed on sending; `free`: the free owl of the post office. */
  readonly offer?: boolean;
  readonly free?: boolean;
  readonly name: string;
  readonly species: string;
  readonly sex?: 'f' | 'm';
  /** Price of a loan offer in tenths. */
  readonly price?: number;
  readonly arrivesAt: number;
}

/** Every owl that could carry this chick to `recipient` now, with its arrival. */
export function carrierChoices(
  ctx: Context,
  userId: string,
  chickId: string,
  recipient: string,
  mandatory: boolean,
  now: number,
): CarrierChoice[] {
  const arrival = (owl: ChosenOwl): number =>
    planFlight(ctx, { holderId: userId, owl, recipients: [recipient], returnsHome: false, now })
      .route[0]?.arrivesAt ?? now;
  const choices: CarrierChoice[] = [];
  for (const row of readyCarriers(ctx, userId)) {
    const owl = chooseOwl(ctx, userId, row.id, now, CHICK_LOAD);
    choices.push({
      id: row.id,
      kind: row.kind === 'loan' ? 'loan' : 'own',
      name: owl.name,
      species: owl.species,
      sex: row.sex,
      arrivesAt: arrival(owl),
    });
  }
  for (const species of loanCarriers(ctx, userId, now)) {
    const ref = `${LOAN_REF_PREFIX}${species}`;
    const owl = chooseOwl(ctx, userId, ref, now, CHICK_LOAD);
    choices.push({
      id: ref,
      kind: 'loan',
      offer: true,
      name: owl.name,
      species,
      price: loanPrice(species),
      arrivesAt: arrival(owl),
    });
  }
  if (mandatory && choices.length === 0) {
    const owl = freeCarrier(ctx, userId, chickId, now);
    choices.push({
      id: FREE_CARRIER_REF,
      kind: 'loan',
      free: true,
      name: owl.name,
      species: owl.species,
      ...(owl.sex ? { sex: owl.sex } : {}),
      arrivesAt: arrival(owl),
    });
  }
  return choices;
}

/**
 * The free owl of the post office takes off (inside the departure's transaction): a loan owl of
 * the holder for this one transport – no price, not one of the day's loans; it vanishes after
 * the handover (or after bringing the chick back).
 */
export function hireFreeCarrier(
  ctx: Context,
  userId: string,
  chickId: string,
  now: number,
): string {
  const owl = freeCarrier(ctx, userId, chickId, now);
  const id = randomId();
  ctx.db.run(
    `INSERT INTO owls (id, owner_id, kind, species, sex, name, energy, energy_at, owned_since, created_at,
                       loan_expires_at, motivation)
     VALUES (?, ?, 'loan', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    owl.species,
    owl.sex ?? 'f',
    owl.name,
    owl.energy,
    now,
    utcDay(now),
    now,
    now + TIME.DAY,
    owl.motivation,
  );
  return id;
}
