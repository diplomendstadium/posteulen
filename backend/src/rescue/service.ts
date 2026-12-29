/**
 * The owl rescue centre (SPEC 8.13, 9.8): sick own owls are nursed here, together with two
 * wild sick owls per account – v3.0.1: one of the cheaper and one of the dearer half of the
 * species. Five interactions – medicine, biscuit, snack, petting, water – each
 * possible once a day (petting as often as one likes) and counted once a day. The server rolls
 * everything: interactions needed, the wild owls and whether a healed wild owl stays.
 */
import { GOLD, MOTIVATION, RESCUE } from '@posteulen/shared/constants.ts';
import { owlLabel } from '../owls/globe.ts';
import { assignLook } from '../owls/look.ts';
import { energyAfterFeeding, energyAfterSnack } from '@posteulen/shared/game/energy.ts';
import { owlBadge, type OwlBadge } from '@posteulen/shared/game/badges.ts';
import type { Interaction } from '@posteulen/shared/game/motivation.ts';
import { randomSex, speciesById } from '@posteulen/shared/game/owls.ts';
import {
  missingWildTier,
  ownCareNeeded,
  pickWildSpecies,
  rescueActionAllowed,
  rescueActionCounts,
  rescueProgress,
  wildCareNeeded,
  wildOwlStays,
  type RescueAction,
  type WildTier,
} from '@posteulen/shared/game/rescue.ts';
import { randomOwlName } from '@posteulen/shared/game/chance.ts';
import { owlNames } from '@posteulen/shared/names-data.ts';
import type { Context } from '../context.ts';
import { pruneOffersOfOwl } from '../bazaar/service.ts';
import { languageOf } from '../accounts/language.ts';
import { countInteraction } from '../accounts/stats.ts';
import { payCare } from '../gold/privilege.ts';
import { markReady, markUnready } from '../owls/pairs.ts';
import { HttpError } from '../http/errors.ts';
import { addSystemMessage } from '../messages/system.ts';
import { randomId, utcDay } from '../security/ids.ts';
import { interact, backHome } from '../owls/care.ts';
import { currentEnergy, type OwlRow } from '../owls/model.ts';
import { hasRoom } from '../owls/limit.ts';
import { sendOwlsOnVacation } from '../owls/vacation.ts';

type After = (work: () => void) => void;

const DAY_COLUMN: Readonly<Record<RescueAction, string>> = {
  medicine: 'medicine_on',
  feed: 'feed_on',
  snack: 'snack_on',
  pet: 'pet_on',
  water: 'water_on',
};

interface CareDays {
  readonly medicine_on: string | null;
  readonly feed_on: string | null;
  readonly snack_on: string | null;
  readonly pet_on: string | null;
  readonly water_on: string | null;
}

interface CaseRow extends CareDays {
  readonly owl_id: string;
  readonly needed: number;
  readonly done: number;
  readonly admitted_at: number;
}

interface WildRow extends CareDays {
  readonly id: string;
  readonly user_id: string;
  readonly slot: number;
  readonly species: string;
  readonly sex: 'f' | 'm';
  readonly name: string;
  readonly needed: number;
  readonly done: number;
  readonly created_at: number;
  readonly healed_at: number | null;
  readonly stays: number | null;
}

function lastOn(row: CareDays, action: RescueAction): string | null {
  return row[DAY_COLUMN[action] as keyof CareDays];
}

/** What was done today (for the buttons): each action, and whether it is possible right now. */
function todayOf(row: CareDays, today: string) {
  const done: Record<RescueAction, boolean> = {
    medicine: lastOn(row, 'medicine') === today,
    feed: lastOn(row, 'feed') === today,
    snack: lastOn(row, 'snack') === today,
    pet: lastOn(row, 'pet') === today,
    water: lastOn(row, 'water') === today,
  };
  return done;
}

// ── Admission ─────────────────────────────────────────────────────────────────────────────

/**
 * A sick own owl goes to the rescue centre (SPEC 9.8): it needs 6–25 interactions, rolled now;
 * the player only ever sees the progress in per cent.
 */
export function admit(ctx: Context, owl: OwlRow, at: number, after: After): void {
  ctx.db.run("UPDATE owls SET state = 'sick', pending_sickness = 0 WHERE id = ?", owl.id);
  markUnready(ctx, owl.id, at);
  ctx.db.run(
    'INSERT OR IGNORE INTO rescue_cases (owl_id, needed, admitted_at) VALUES (?, ?, ?)',
    owl.id,
    ownCareNeeded(ctx.random()),
    at,
  );
  // v3.1.0: with the picture of the sick owl, shown once at the next opportunity (SPEC 9.8).
  addSystemMessage(
    ctx,
    owl.owner_id,
    'owl_sick',
    { owl: owlLabel(owl) },
    at,
    after,
    `${owl.species}:sick`,
  );
  ctx.push.notify(owl.owner_id, 'owl_sick', owl.id, at, after);
  // v2.0.0: a sick owl cannot be swapped – its offer goes (SPEC 9.13).
  pruneOffersOfOwl(ctx, owl.id, at, after);
  after(() => ctx.hub.notify(owl.owner_id, 'owls'));
}

/** When the owl came into the rescue centre (null if not there). */
export function admittedAt(ctx: Context, owlId: string): number | null {
  return (
    ctx.db.get<{ admitted_at: number }>(
      'SELECT admitted_at FROM rescue_cases WHERE owl_id = ?',
      owlId,
    )?.admitted_at ?? null
  );
}

// ── Wild owls ─────────────────────────────────────────────────────────────────────────────

function rollWild(ctx: Context, userId: string, slot: number, tier: WildTier, now: number): string {
  const species = pickWildSpecies(ctx.random(), tier);
  const sex = randomSex(ctx.random());
  const name = randomOwlName(ctx.random(), owlNames(languageOf(ctx, userId), sex));
  ctx.db.run(
    `INSERT INTO rescue_wild (id, user_id, slot, species, sex, name, needed, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    randomId(),
    userId,
    slot,
    species.id,
    sex,
    name,
    wildCareNeeded(species.price, ctx.random()),
    now,
  );
  return species.id;
}

/**
 * v1.4.3: there are two wild sick owls (rolled on the first visit and after one leaves; v1.3.1:
 * one). Accounts that still have more wild owls from before (three until v1.3.0) get a new one
 * only once fewer than two are left. A new owl takes the lowest free slot. v3.0.1: a new owl
 * comes from the half of the species (cheap or dear) that is missing among those still there,
 * so there is always one that takes long and one that is well again quickly.
 */
export function ensureWild(ctx: Context, userId: string, now: number): void {
  const rows = ctx.db.all<{ slot: number; species: string }>(
    'SELECT slot, species FROM rescue_wild WHERE user_id = ?',
    userId,
  );
  const used = new Set(rows.map((row) => row.slot));
  const present = rows.map((row) => row.species);
  for (let slot = 0; used.size < RESCUE.WILD_SLOTS; slot++) {
    if (used.has(slot)) continue;
    present.push(rollWild(ctx, userId, slot, missingWildTier(present), now));
    used.add(slot);
  }
}

// ── View ──────────────────────────────────────────────────────────────────────────────────

export interface RescueOwlView {
  readonly id: string;
  readonly name: string;
  readonly species: string;
  readonly sex: 'f' | 'm';
  readonly progress: number;
  readonly today: Readonly<Record<RescueAction, boolean>>;
  readonly healed: boolean;
  /** Badge after the name (own owls only, SPEC 9.2.1). */
  readonly badge?: OwlBadge | null;
}

export function rescueView(
  ctx: Context,
  userId: string,
  now: number,
): { own: RescueOwlView[]; wild: RescueOwlView[]; prices: { feed: number; snack: number } } {
  const today = utcDay(now);
  ensureWild(ctx, userId, now);
  const own = ctx.db
    .all<CaseRow & { name: string | null; species: string; sex: 'f' | 'm'; km_flown: number }>(
      `SELECT c.*, o.name, o.species, o.sex, o.km_flown FROM rescue_cases c JOIN owls o ON o.id = c.owl_id
        WHERE o.owner_id = ? AND o.state = 'sick' ORDER BY c.admitted_at, o.id`,
      userId,
    )
    .map((row) => ({
      id: row.owl_id,
      name: row.name ?? '',
      species: row.species,
      sex: row.sex,
      progress: rescueProgress(row.done, row.needed),
      today: todayOf(row, today),
      healed: false,
      badge: owlBadge(row.km_flown),
    }));
  const wild = ctx.db
    .all<WildRow>('SELECT * FROM rescue_wild WHERE user_id = ? ORDER BY slot', userId)
    .map((row) => ({
      id: row.id,
      name: row.name,
      species: row.species,
      sex: row.sex,
      progress: rescueProgress(row.done, row.needed),
      today: todayOf(row, today),
      healed: row.healed_at !== null,
    }));
  return { own, wild, prices: { feed: GOLD.FEED_PRICE, snack: GOLD.SNACK_PRICE } };
}

// ── Interactions ──────────────────────────────────────────────────────────────────────────

export interface CareResult {
  readonly progress: number;
  /** The interaction counted towards getting well (once a day per kind). */
  readonly counted: boolean;
  /** Just got well with this interaction. */
  readonly healed: boolean;
}

function chargeFor(ctx: Context, userId: string, action: RescueAction, now: number): void {
  // v1.3.1: from the pouch while it holds some, free for privileged players (9.1.6, 9.1.7).
  if (action === 'feed') payCare(ctx.db, userId, 'feed', GOLD.FEED_PRICE, now);
  if (action === 'snack') payCare(ctx.db, userId, 'snack', GOLD.SNACK_PRICE, now);
}

/** An interaction with an own sick owl in the rescue centre (inside the caller's transaction). */
export function careForOwn(
  ctx: Context,
  userId: string,
  owlId: string,
  action: RescueAction,
  now: number,
  after: After,
): CareResult {
  const today = utcDay(now);
  const owl = ctx.db.get<OwlRow>(
    "SELECT * FROM owls WHERE id = ? AND owner_id = ? AND state = 'sick'",
    owlId,
    userId,
  );
  const rescue = ctx.db.get<CaseRow>('SELECT * FROM rescue_cases WHERE owl_id = ?', owlId);
  if (!owl || !rescue) throw new HttpError(404, 'not_found');
  const last = lastOn(rescue, action);
  if (!rescueActionAllowed(action, last, today)) throw new HttpError(400, 'rescue_done_today');
  chargeFor(ctx, userId, action, now);
  const counts = rescueActionCounts(last, today);
  const done = rescue.done + (counts ? 1 : 0);
  ctx.db.run(
    `UPDATE rescue_cases SET ${DAY_COLUMN[action]} = ?, done = ? WHERE owl_id = ?`,
    today,
    done,
    owlId,
  );
  // The four usual interactions work on an own owl as at home (energy, motivation, care days).
  if (action !== 'medicine') {
    const species = speciesById(owl.species);
    const energy =
      species && action === 'feed'
        ? energyAfterFeeding(currentEnergy(ctx, owl, now), species)
        : species && action === 'snack'
          ? energyAfterSnack(currentEnergy(ctx, owl, now), species)
          : undefined;
    interact(
      ctx,
      owl,
      action as Interaction,
      today,
      now,
      energy === undefined ? undefined : { value: energy, at: now },
    );
  } else {
    ctx.db.run('UPDATE owls SET cared_at = ? WHERE id = ?', now, owlId);
  }
  countInteraction(ctx, userId, action);
  const healed = done >= rescue.needed;
  if (healed) {
    // v3.3.4: read again – feeding has just changed its energy, and healing stores the energy.
    const cared = ctx.db.get<OwlRow>('SELECT * FROM owls WHERE id = ?', owlId);
    heal(ctx, cared ?? owl, now, after);
  }
  return { progress: rescueProgress(done, rescue.needed), counted: counts, healed };
}

/** An own owl got well: back home, healthy (SPEC 9.8). */
function heal(ctx: Context, owl: OwlRow, now: number, after: After): void {
  ctx.db.run('DELETE FROM rescue_cases WHERE owl_id = ?', owl.id);
  ctx.db.run(
    "UPDATE owls SET state = 'home', state_until = NULL, energy = ?, energy_at = ? WHERE id = ?",
    currentEnergy(ctx, { ...owl, state: 'sick' }, now),
    now,
    owl.id,
  );
  backHome(ctx, owl.id, now);
  markReady(ctx, owl.id, now);
  // v2.0.0: no system message any more – the player sees the healthy picture in the rescue
  // centre and the owl back in the overview (SPEC 8.13, Anhang C).
  // v1.4: healthy during a holiday – on to the island (9.12).
  sendOwlsOnVacation(ctx, owl.owner_id, now, after);
  after(() => ctx.hub.notify(owl.owner_id, 'owls'));
}

/** An interaction with a wild sick owl (inside the caller's transaction). */
export function careForWild(
  ctx: Context,
  userId: string,
  wildId: string,
  action: RescueAction,
  now: number,
): CareResult {
  const today = utcDay(now);
  const wild = ctx.db.get<WildRow>(
    'SELECT * FROM rescue_wild WHERE id = ? AND user_id = ?',
    wildId,
    userId,
  );
  if (!wild) throw new HttpError(404, 'not_found');
  if (wild.healed_at !== null) throw new HttpError(400, 'rescue_healed');
  const last = lastOn(wild, action);
  if (!rescueActionAllowed(action, last, today)) throw new HttpError(400, 'rescue_done_today');
  chargeFor(ctx, userId, action, now);
  const counts = rescueActionCounts(last, today);
  const done = wild.done + (counts ? 1 : 0);
  const healed = done >= wild.needed;
  ctx.db.run(
    `UPDATE rescue_wild SET ${DAY_COLUMN[action]} = ?, done = ?, healed_at = ?, stays = ? WHERE id = ?`,
    today,
    done,
    healed ? now : null,
    // Where it flies is rolled now by the server and only shown later (SPEC 8.13).
    healed ? (wildOwlStays(ctx.random()) ? 1 : 0) : null,
    wildId,
  );
  countInteraction(ctx, userId, action);
  return { progress: rescueProgress(done, wild.needed), counted: counts, healed };
}

/**
 * "Find out where [name] flies": a healed wild owl leaves the rescue centre – back into freedom,
 * or it stays with the player as a post owl. v1.4: at the most own owls it always flies off into
 * freedom (9.2.3). A new wild owl comes once none is left (v1.3.1).
 */
export function releaseWild(
  ctx: Context,
  userId: string,
  wildId: string,
  now: number,
  after: After,
): { stays: boolean; owlId: string | null } {
  const wild = ctx.db.get<WildRow>(
    'SELECT * FROM rescue_wild WHERE id = ? AND user_id = ?',
    wildId,
    userId,
  );
  if (!wild) throw new HttpError(404, 'not_found');
  if (wild.healed_at === null || wild.stays === null) throw new HttpError(400, 'rescue_not_healed');
  ctx.db.run('DELETE FROM rescue_wild WHERE id = ?', wildId);
  let owlId: string | null = null;
  const stays = wild.stays === 1 && hasRoom(ctx, userId);
  if (stays) {
    owlId = randomId();
    const species = speciesById(wild.species);
    ctx.db.run(
      `INSERT INTO owls (id, owner_id, kind, species, sex, name, energy, energy_at, owned_since, motivation, created_at)
       VALUES (?, ?, 'own', ?, ?, ?, ?, ?, ?, ?, ?)`,
      owlId,
      userId,
      wild.species,
      wild.sex,
      wild.name,
      species?.maxEnergy ?? 0,
      now,
      utcDay(now),
      MOTIVATION.START,
      now,
    );
    assignLook(ctx, owlId);
    addSystemMessage(ctx, userId, 'rescue_joined', { owl: wild.name }, now, after);
    sendOwlsOnVacation(ctx, userId, now, after);
  }
  ensureWild(ctx, userId, now);
  after(() => ctx.hub.notify(userId, 'owls'));
  return { stays, owlId };
}
