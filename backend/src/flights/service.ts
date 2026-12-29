/**
 * Owl flights on the server (SPEC 9.4, 9.5): the complete plan is simulated at departure
 * (shared/game/flight.ts), stored as a segment list and executed through the event queue –
 * one event per stop. Re-planning happens on a move (9.4.6), when turning back (9.5) and
 * (v0.7) whenever the owl takes off from a recipient: the motivation counts per leg, and the
 * owl may rest at each recipient, who can give it a reply to the sender (8.4, 9.4.2).
 */
import { FLIGHT, MOTIVATION, OWL, TIME } from '@posteulen/shared/constants.ts';
import {
  owlSpeedKmh,
  positionAt,
  replan,
  simulate,
  type FlightEnvironment,
  type FlightProfile,
  type FlightState,
  type PlannedStop,
  type Segment,
  type Simulation,
} from '@posteulen/shared/game/flight.ts';
import type { Point } from '@posteulen/shared/game/geo.ts';
import { speciesById } from '@posteulen/shared/game/owls.ts';
import { isDay } from '@posteulen/shared/game/sun.ts';
import { isLandAnywhere } from '@posteulen/shared/map/landmask.ts';
import { revealShare, revealTime } from '@posteulen/shared/game/bazaar.ts';
import { backHome } from '../owls/care.ts';
import { resetIdle, toPeople } from '../owls/boredom.ts';
import { assignLook, chickLookOf } from '../owls/look.ts';
import { checkLetterMilestone } from '../messages/milestones.ts';
import { sendOwlsOnVacation } from '../owls/vacation.ts';
import type { Context } from '../context.ts';
import type { OwlRow } from '../owls/model.ts';
import { randomId, utcDay } from '../security/ids.ts';
import { HttpError } from '../http/errors.ts';
import { credit } from '../gold/ledger.ts';
import { addSystemMessage } from '../messages/system.ts';
import { displayName } from '../contacts/model.ts';
import type { NotificationType } from '../push/service.ts';
import { afterReturnHome, scheduleAdult } from '../owls/lifecycle.ts';
import { noteVisit } from '../owls/pairs.ts';
import { addFlownKm, afterFlownKm, creditLanding } from '../owls/distance.ts';
import { flightOwlLabel, owlLabel } from '../owls/globe.ts';
import { countFlightKm } from '../accounts/stats.ts';
import { letterReachedBot } from '../bots/service.ts';

export type OwlKind = 'own' | 'loan' | 'stand_in' | 'bot';
export type Purpose = 'letter' | 'gold' | 'gift';

export interface RouteStop {
  readonly userId: string;
  readonly lat: number;
  readonly lon: number;
  readonly type: 'deliver' | 'home';
  /** v0.7: 'resting' – arrived, delivered, and resting there until `restUntil`. */
  status: 'pending' | 'resting' | 'done' | 'skipped';
  arrivesAt: number;
  energy: number;
  /** v0.7: planned rest at this recipient (ms; 0 or missing: none). */
  rest?: number;
  /** v0.7: end of the running rest. */
  restUntil?: number;
  /**
   * v1.5.1: planned delivery – the planned arrival at this (first) recipient and how far before
   * it the owl naps until then (km, 10–30, SPEC 9.4.2).
   */
  arriveAt?: number;
  waitKm?: number;
}

export interface FlightRow {
  readonly id: string;
  readonly holder_id: string;
  /** v0.8: 'bot' – an owl of a control-centre bot, flying to `bot_peer_id`. */
  readonly holder_kind?: 'user' | 'bot';
  readonly bot_peer_id?: string | null;
  readonly owl_id: string | null;
  readonly owl_kind: OwlKind;
  readonly owl_name: string;
  readonly owl_species: string;
  readonly purpose: Purpose;
  readonly gold: number;
  readonly gold_state: 'none' | 'carried' | 'delivered' | 'returning' | 'refunded';
  /** v1.3.1: 0 – a privileged player sent the gold for free (no refund, SPEC 9.1.7). */
  readonly gold_paid?: number;
  /** v1.3.1: sex of the owl carrying the flight (null for flights from before). */
  readonly owl_sex?: 'f' | 'm' | null;
  readonly profile: string;
  readonly route: string;
  readonly plan: string;
  readonly started_at: number;
  readonly ends_at: number;
  readonly state: 'active' | 'done';
  /**
   * v2.0.0: the flight of a swapped owl to its new holder (SPEC 9.13) – from this moment on the
   * new holder sees it on the map. NULL (or missing) for every other flight.
   */
  readonly reveal_at?: number | null;
  /** v3.3.0: the chick this owl carries to its recipient (SPEC 9.9); NULL otherwise. */
  readonly chick_id?: string | null;
}

/**
 * v3.3.0: a chick gift – an owl carrying a chick (`chick_id`), or a chick that flew itself
 * (flights from before v3.3.0, chick profile).
 */
export function isChickGift(flight: FlightRow): boolean {
  return flight.purpose === 'gift' && (Boolean(flight.chick_id) || isChickFlight(flight));
}

/** v2.0.0: the flight of a swapped owl to its new holder (it carries no letter, SPEC 9.13). */
export function isTradeFlight(flight: Pick<FlightRow, 'reveal_at'>): boolean {
  return flight.reveal_at !== null && flight.reveal_at !== undefined;
}

export function flightEnvironment(ctx: Context): FlightEnvironment {
  return {
    // v0.8: owls also sleep on land outside Europe (coarse world mask), SPEC 12.3.
    isLand: (lat, lon) => isLandAnywhere(ctx.landMask, ctx.worldMask, lat, lon),
    isDay,
  };
}

/** Home of a person or of a bot (bots live on the map too, SPEC 10.1). */
export function homeOf(ctx: Context, userId: string): Point {
  const row =
    ctx.db.get<{ home_lat: number; home_lon: number }>(
      'SELECT home_lat, home_lon FROM users WHERE id = ?',
      userId,
    ) ??
    ctx.db.get<{ home_lat: number; home_lon: number }>(
      'SELECT home_lat, home_lon FROM bots WHERE id = ?',
      userId,
    ) ??
    // v0.8: bots of the control centre (anywhere on land).
    ctx.db.get<{ home_lat: number; home_lon: number }>(
      'SELECT home_lat, home_lon FROM central_bots WHERE id = ? AND home_lat IS NOT NULL',
      userId,
    );
  if (!row) throw new Error('unknown user');
  return { lat: row.home_lat / 100, lon: row.home_lon / 100 };
}

/**
 * Flight profile of an owl (9.4, v0.5): the motivation at departure (tenths, 8–12) multiplies
 * speed, maximum energy and recovery for the whole trip; the owl recovers 10 % × recovery
 * factor × motivation of this maximum per hour of sleep. Chicks fly without motivation.
 */
export function profileFor(
  ctx: Context,
  speciesId: string,
  chick = false,
  motivation: number = MOTIVATION.START,
): FlightProfile {
  const species = speciesById(speciesId);
  if (!species) throw new Error(`unknown species ${speciesId}`);
  const factor = chick ? 1 : motivation / 10;
  const maxEnergy = species.maxEnergy * factor;
  return {
    // Chicks: 10 km/h, 1 hour of flight and 1 hour of rest, independent of energy (9.9).
    speedKmh: chick ? FLIGHT.CHICK_SPEED_KMH : owlSpeedKmh(species.speedFactor) * factor,
    maxEnergy,
    mode: chick ? 'chick' : 'adult',
    recoveryPerHour: maxEnergy * OWL.REGEN_SHARE_PER_HOUR * species.recoveryFactor * factor,
    // v0.7: resting at a recipient as at home (no motivation on the recovery).
    restRecoveryPerHour: maxEnergy * OWL.REGEN_SHARE_PER_HOUR * species.recoveryFactor,
    motivation: factor,
    // v0.7: the plan holds the owl's own energy, so the motivation can change at each stop.
    ownUnits: true,
    // v3.3.0: every leg at least five minutes in the air (SPEC 9.4.7).
    minLegMinutes: FLIGHT.MIN_LEG_MINUTES,
    ...(ctx.flightTimeScale !== 1 ? { timeScale: ctx.flightTimeScale } : {}),
  };
}

/**
 * Energy of the plan back to the owl's own energy, capped at its maximum. Plans before v0.7
 * hold motivated units (divided by the motivation of the trip); since v0.7 own energy.
 */
export function ownEnergy(
  flight: Pick<FlightRow, 'profile' | 'owl_species'>,
  energy: number,
): number {
  const profile = JSON.parse(flight.profile) as FlightProfile;
  const factor = profile.ownUnits ? 1 : (profile.motivation ?? 1);
  const max = speciesById(flight.owl_species)?.maxEnergy ?? Infinity;
  return Math.max(0, Math.min(max, energy / factor));
}

function isChickFlight(flight: FlightRow): boolean {
  return (JSON.parse(flight.profile) as FlightProfile).mode === 'chick';
}

export interface FlightOwl {
  readonly id: string | null;
  readonly kind: OwlKind;
  readonly name: string;
  readonly species: string;
  readonly energy: number;
  /** v0.5: motivation in tenths (8–12) at departure. */
  readonly motivation: number;
  /** v1.3.1: the sex, if the owl has no row (bot owls); otherwise read from its row. */
  readonly sex?: 'f' | 'm';
}

export interface PlanRequest {
  readonly holderId: string;
  readonly owl: FlightOwl;
  readonly recipients: readonly string[];
  /** Own owls fly home after the last recipient; loan, stand-in and gifted owls do not. */
  readonly returnsHome: boolean;
  readonly now: number;
  /**
   * A chick flying itself on its gift flight (9.9) – v3.3.0 only for the planning of the
   * holiday flights of chicks; gifts are carried by an adult owl (`chickId`).
   */
  readonly chick?: boolean;
  /** v3.3.0: the chick the owl carries to its recipient (SPEC 9.9). */
  readonly chickId?: string;
  /** v0.7: rest at each recipient (ms; letters between people only). */
  readonly restMs?: number;
  /** v0.8: the holder is a control-centre bot flying to this player. */
  readonly botPeerId?: string;
  /** v0.8.3: start somewhere else than at the holder's home (estimates for planned bot events). */
  readonly from?: Point;
  /**
   * v2.0.0: where the owl comes home to, if not where it starts (the flight of a swapped owl
   * from its former holder to its new one, SPEC 9.13).
   */
  readonly homeAt?: Point;
  /**
   * v1.5.1: planned arrival at the first recipient (planned delivery, SPEC 9.4.2). Earlier than
   * possible: as early as possible; later than 3 days after that: `arrive_too_late`.
   */
  readonly arriveAt?: number;
}

export interface PlannedFlight {
  readonly route: RouteStop[];
  readonly simulation: Simulation;
  readonly profile: FlightProfile;
}

/** Plans a flight without storing anything (preview, SPEC 8.4 step 4 and 9.4.3). */
export function planFlight(ctx: Context, request: PlanRequest): PlannedFlight {
  const profile = profileFor(
    ctx,
    request.owl.species,
    request.chick === true,
    request.owl.motivation,
  );
  const home = request.from ?? homeOf(ctx, request.holderId);
  const rest = request.chick === true ? 0 : (request.restMs ?? 0);
  const route: RouteStop[] = request.recipients.map((userId) => ({
    userId,
    ...homeOf(ctx, userId),
    type: 'deliver',
    status: 'pending',
    arrivesAt: 0,
    energy: 0,
    ...(rest > 0 ? { rest } : {}),
  }));
  if (request.returnsHome) {
    route.push({
      userId: request.holderId,
      ...(request.homeAt ?? home),
      type: 'home',
      status: 'pending',
      arrivesAt: 0,
      energy: 0,
    });
  }
  const plan = (): Simulation =>
    simulate(
      profile,
      // v0.7: the owl's own energy (the profile converts it for the motivated trip).
      { at: request.now, position: home, energy: request.owl.energy },
      route.map((stop, index) => plannedStop(stop, index)),
      flightEnvironment(ctx),
    );
  let simulation = plan();
  applyArrivals(route, simulation);
  // v1.5.1: planned delivery – nap before the first recipient until the planned arrival.
  const first = route.find((stop) => stop.type === 'deliver');
  if (request.arriveAt !== undefined && first) {
    const arriveAt = scheduledArrival(ctx, first.arrivesAt, request.arriveAt);
    if (arriveAt !== null) {
      first.arriveAt = arriveAt;
      first.waitKm = waitKm(ctx);
      simulation = plan();
      applyArrivals(route, simulation);
    }
  }
  return { route, simulation, profile };
}

/**
 * v1.5.1: the planned arrival as it is flown – null if it is not later than possible (the owl
 * flies straight there), at most 3 days after the earliest arrival (with 30 minutes of grace
 * for a choice made a little earlier; beyond: `arrive_too_late`).
 */
export function scheduledArrival(ctx: Context, earliest: number, wanted: number): number | null {
  const latest = earliest + FLIGHT.SCHEDULE_MAX_DELAY_HOURS * TIME.HOUR;
  if (wanted > latest + 30 * TIME.MINUTE) throw new HttpError(400, 'arrive_too_late');
  const minDelay = (FLIGHT.SCHEDULE_MIN_DELAY_MINUTES * TIME.MINUTE) / ctx.flightTimeScale;
  return wanted >= earliest + minDelay ? Math.min(wanted, latest) : null;
}

/** v1.5.1: how far before the recipient the owl waits – 10 to 30 km at random (0.1 km). */
function waitKm(ctx: Context): number {
  const span = FLIGHT.SCHEDULE_WAIT_MAX_KM - FLIGHT.SCHEDULE_WAIT_MIN_KM;
  return Math.round((FLIGHT.SCHEDULE_WAIT_MIN_KM + ctx.random() * span) * 10) / 10;
}

/** A stop of the route for the simulation (v0.7: with its rest; v1.5.1 planned arrival). */
function plannedStop(stop: RouteStop, index: number): PlannedStop {
  return {
    index,
    point: { lat: stop.lat, lon: stop.lon },
    ...(stop.type === 'deliver' && (stop.rest ?? 0) > 0 ? { restMs: stop.rest } : {}),
    ...(stop.type === 'deliver' && stop.arriveAt !== undefined
      ? { arriveAt: stop.arriveAt, waitKm: stop.waitKm ?? FLIGHT.SCHEDULE_WAIT_MIN_KM }
      : {}),
  };
}

function applyArrivals(route: RouteStop[], simulation: Simulation): void {
  for (const arrival of simulation.arrivals) {
    const stop = route[arrival.index];
    if (!stop) continue;
    stop.arrivesAt = arrival.at;
    stop.energy = arrival.energy;
  }
}

function eventRef(flightId: string, index: number): string {
  return `${flightId}:${index}`;
}

function scheduleStops(ctx: Context, flightId: string, route: readonly RouteStop[]): void {
  ctx.db.run(
    "DELETE FROM scheduled_events WHERE type = 'flight_stop' AND substr(ref, 1, 23) = ?",
    `${flightId}:`,
  );
  route.forEach((stop, index) => {
    if (stop.status === 'pending')
      ctx.queue.schedule('flight_stop', eventRef(flightId, index), stop.arrivesAt);
  });
}

function endOf(route: readonly RouteStop[], simulation: Simulation): number {
  return Math.max(simulation.end.at, ...route.map((stop) => stop.arrivesAt));
}

/** Stores a planned flight and schedules its stops (inside the caller's transaction). */
export function startFlight(
  ctx: Context,
  request: PlanRequest & { readonly purpose: Purpose; readonly gold?: number },
  planned: PlannedFlight = planFlight(ctx, request),
): { id: string; route: RouteStop[] } {
  const id = randomId();
  ctx.db.run(
    `INSERT INTO flights (id, holder_id, holder_kind, bot_peer_id, owl_id, owl_kind, owl_name, owl_species,
                          purpose, gold, gold_state, profile, route, plan, started_at, ends_at, owl_sex, chick_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    request.holderId,
    request.botPeerId ? 'bot' : 'user',
    request.botPeerId ?? null,
    request.owl.id,
    request.owl.kind,
    request.owl.name,
    request.owl.species,
    request.purpose,
    request.gold ?? 0,
    (request.gold ?? 0) > 0 ? 'carried' : 'none',
    JSON.stringify(planned.profile),
    JSON.stringify(planned.route),
    JSON.stringify(planned.simulation.segments),
    request.now,
    endOf(planned.route, planned.simulation),
    request.owl.sex ??
      (request.owl.id
        ? (ctx.db.get<{ sex: 'f' | 'm' }>('SELECT sex FROM owls WHERE id = ?', request.owl.id)
            ?.sex ?? null)
        : null),
    request.chickId ?? null,
  );
  scheduleStops(ctx, id, planned.route);
  return { id, route: planned.route };
}

/**
 * v2.0.0: the flight of a swapped owl from the home of its former holder to its new one (SPEC
 * 9.13): no letter, only the stop at home. The new holder sees it on the map only once it has
 * flown 5–25 % of its way (rolled now), so the place of the former holder stays hidden.
 */
export function startTradeFlight(
  ctx: Context,
  owl: {
    readonly id: string;
    readonly owner_id: string;
    readonly species: string;
    readonly motivation: number;
  },
  fromUserId: string,
  energy: number,
  now: number,
  /** v3.3.4: the owl of the post office that brings a chick (SPEC 9.13). */
  carrier?: Pick<FlightOwl, 'species' | 'energy' | 'motivation' | 'sex'>,
): void {
  const request: PlanRequest = {
    holderId: owl.owner_id,
    owl: {
      id: owl.id,
      kind: 'own',
      // Always without a name: the owl waits for the name of its new holder, and the one its
      // former holder gave it must never reach the new one (map, homecoming – SPEC 9.13).
      name: '',
      species: owl.species,
      energy,
      motivation: owl.motivation,
      // The carrier flies by its own rules; the row stays the chick's, so that it is found.
      ...(carrier
        ? {
            species: carrier.species,
            energy: carrier.energy,
            motivation: carrier.motivation,
            ...(carrier.sex ? { sex: carrier.sex } : {}),
          }
        : {}),
    },
    ...(carrier ? { chickId: owl.id } : {}),
    recipients: [],
    returnsHome: true,
    now,
    from: homeOf(ctx, fromUserId),
    homeAt: homeOf(ctx, owl.owner_id),
  };
  const planned = planFlight(ctx, request);
  const { id } = startFlight(ctx, { ...request, purpose: 'letter' }, planned);
  const revealAt = Math.round(
    revealTime(
      planned.simulation.segments,
      revealShare(() => ctx.random()),
    ),
  );
  ctx.db.run('UPDATE flights SET reveal_at = ? WHERE id = ?', revealAt, id);
  // From then on the new holder's map shows it.
  ctx.queue.schedule('trade_reveal', id, revealAt);
  ctx.db.run(
    "UPDATE owls SET state = 'flying', energy = ?, energy_at = ? WHERE id = ?",
    energy,
    now,
    owl.id,
  );
}

export function loadFlight(ctx: Context, id: string): FlightRow | undefined {
  return ctx.db.get<FlightRow>('SELECT * FROM flights WHERE id = ?', id);
}

export function routeOf(flight: FlightRow): RouteStop[] {
  return JSON.parse(flight.route) as RouteStop[];
}

export function planOf(flight: FlightRow): Segment[] {
  return JSON.parse(flight.plan) as Segment[];
}

/** Current position and energy of a flying owl (energy as its own, without motivation). */
export function flightPosition(flight: FlightRow, now: number): ReturnType<typeof positionAt> {
  const info = positionAt(planOf(flight), now);
  return info ? { ...info, energy: ownEnergy(flight, info.energy) } : info;
}

function saveRoute(
  ctx: Context,
  flight: FlightRow,
  route: RouteStop[],
  simulation?: Simulation,
): void {
  if (simulation) {
    ctx.db.run(
      'UPDATE flights SET route = ?, plan = ?, ends_at = ? WHERE id = ?',
      JSON.stringify(route),
      JSON.stringify(simulation.segments),
      endOf(route, simulation),
      flight.id,
    );
  } else {
    ctx.db.run('UPDATE flights SET route = ? WHERE id = ?', JSON.stringify(route), flight.id);
  }
}

export interface ReplanOptions {
  /**
   * v0.7: the owl takes off from a recipient (or rests there and takes off later): the next
   * leg flies with the motivation it has now. Only for plans with own energy units (v0.7).
   */
  readonly newLeg?: boolean;
  /** v0.7: changes the state first (rest ends now, more energy after feeding). */
  readonly adjust?: (state: FlightState) => FlightState;
  /** v0.8.3: a new profile for the rest of the flight (care of a visiting bot owl). */
  readonly profile?: FlightProfile;
  /**
   * v3.3.0: the owl turns back (SPEC 9.5) – a new leg from where it is, with a minimum flight
   * time of its own (9.4.7); also for flights planned before v3.3.0. Any other re-plan (a move,
   * care, a rest that ends) keeps what the current leg has flown.
   */
  readonly turnBack?: boolean;
}

/** Re-plans the pending stops from the state at `now` and replaces the events (9.4.6, 9.5). */
export function replanFlight(
  ctx: Context,
  flight: FlightRow,
  route: RouteStop[],
  now: number,
  options: ReplanOptions = {},
): void {
  const pending = route
    .map((stop, index) => ({ stop, index }))
    .filter(({ stop }) => stop.status === 'pending');
  const stored = JSON.parse(flight.profile) as FlightProfile;
  const chosen =
    options.profile ??
    (options.newLeg && stored.ownUnits ? legProfile(ctx, flight, stored) : stored);
  const profile =
    options.turnBack && chosen.minLegMinutes === undefined
      ? { ...chosen, minLegMinutes: FLIGHT.MIN_LEG_MINUTES }
      : chosen;
  const adjust = options.adjust ?? ((state: FlightState) => state);
  const simulation = replan(
    profile,
    planOf(flight),
    now,
    pending.map(({ stop, index }) => plannedStop(stop, index)),
    flightEnvironment(ctx),
    options.turnBack ? (state) => newCourse(adjust(state)) : adjust,
  );
  applyArrivals(route, simulation);
  saveRoute(ctx, flight, route, simulation);
  if (profile !== stored) {
    ctx.db.run('UPDATE flights SET profile = ? WHERE id = ?', JSON.stringify(profile), flight.id);
  }
  scheduleStops(ctx, flight.id, route);
  for (const stop of route) {
    if (stop.status !== 'pending') continue;
    // v0.7: replies travel to the holder and arrive with the owl at home.
    ctx.db.run(
      "UPDATE letters SET arrives_at = ? WHERE flight_id = ? AND recipient_id = ? AND status = 'in_flight'",
      stop.arrivesAt,
      flight.id,
      stop.type === 'home' ? flight.holder_id : stop.userId,
    );
  }
}

/** v0.7: the profile of the next leg – with the motivation the owl has now. */
function legProfile(ctx: Context, flight: FlightRow, stored: FlightProfile): FlightProfile {
  if (!flight.owl_id || stored.mode === 'chick') return stored;
  const owl = ctx.db.get<{ motivation: number }>(
    'SELECT motivation FROM owls WHERE id = ?',
    flight.owl_id,
  );
  return owl ? profileFor(ctx, flight.owl_species, false, owl.motivation) : stored;
}

export function finishFlight(ctx: Context, flightId: string): void {
  // v1.2.4: the owl's kilometres grow by the distance of the whole flight (SPEC 9.2.1);
  // v2.0.2: by what is left after the landings at the recipients.
  const flight = ctx.db.get<{
    id: string;
    owl_id: string | null;
    plan: string;
    route: string;
    holder_id: string;
    holder_kind: string;
    owl_kind: string;
  }>(
    "SELECT id, owl_id, plan, route, holder_id, holder_kind, owl_kind FROM flights WHERE id = ? AND state = 'active'",
    flightId,
  );
  if (flight) {
    addFlownKm(ctx, flight);
    afterFlownKm(ctx, flight, ctx.now());
    // v1.3: the player's statistics count kilometres flown between people (SPEC 8.10).
    countFlightKm(ctx, flight);
  }
  ctx.db.run("UPDATE flights SET state = 'done' WHERE id = ?", flightId);
  ctx.db.run(
    "DELETE FROM scheduled_events WHERE type IN ('flight_stop', 'flight_rest_end') AND substr(ref, 1, 23) = ?",
    `${flightId}:`,
  );
}

type After = (work: () => void) => void;

/**
 * v0.8: what happens with flights of control-centre bots and letters to them (central/flights.ts).
 * Set at start-up; kept here as hooks so the flight engine does not depend on the bots.
 */
export interface CentralFlightHooks {
  /** A bot owl reached its player. */
  deliver(ctx: Context, flight: FlightRow, stop: RouteStop, at: number, after: After): void;
  /** A bot owl is back at its bot (with replies of the player on board). */
  arriveHome(ctx: Context, flight: FlightRow, at: number, after: After): void;
  /** Letters of a player reached a bot (with the player's own or loan owl). */
  lettersArrived(ctx: Context, botId: string, letterIds: readonly string[], at: number): void;
  /** A flight of a bot ended (its owl is free again, the event may go to the archive). */
  flightEnded(ctx: Context, flight: FlightRow, at: number): void;
  isCentralBot(ctx: Context, id: string): boolean;
}

let central: CentralFlightHooks | undefined;

export function setCentralFlightHooks(hooks: CentralFlightHooks): void {
  central = hooks;
}

function isBotFlight(flight: FlightRow): boolean {
  return flight.holder_kind === 'bot';
}

/**
 * v0.7: the replies an owl brought home – letters to the holder handed to it by recipients
 * while it rested there (8.4). Delivered now; returns how many.
 */
function deliverReplies(
  ctx: Context,
  flight: FlightRow,
  at: number,
  after: After,
  atWindow: boolean,
): number {
  const replies = ctx.db.all<{ id: string; sender_id: string }>(
    "SELECT id, sender_id FROM letters WHERE flight_id = ? AND recipient_id = ? AND status = 'in_flight'",
    flight.id,
    flight.holder_id,
  );
  // An own owl at the window already shows itself (homecoming picture); a loan owl – and
  // (v2.0.0) a swapped owl that flies on to its new holder – lands with the letters in the chat
  // (arrival picture).
  const seen = atWindow ? 1 : 0;
  const senders = new Map<string, number>();
  for (const letter of replies) {
    ctx.db.run(
      "UPDATE letters SET status = 'delivered', arrives_at = ?, arrival_seen = ? WHERE id = ?",
      at,
      seen,
      letter.id,
    );
    senders.set(letter.sender_id, (senders.get(letter.sender_id) ?? 0) + 1);
  }
  for (const [sender, count] of senders) {
    ctx.db.run(
      `INSERT INTO chats (owner_id, peer_id, peer_kind, last_activity_at, unread) VALUES (?, ?, 'user', ?, ?)
       ON CONFLICT (owner_id, peer_id) DO UPDATE SET last_activity_at = excluded.last_activity_at,
                                                     unread = unread + excluded.unread`,
      flight.holder_id,
      sender,
      at,
      count,
    );
    after(() => ctx.hub.notify(sender, 'chats'));
  }
  if (replies.length > 0) {
    ctx.db.run(
      `INSERT INTO stats_daily (day, human_letters) VALUES (?, ?)
       ON CONFLICT (day) DO UPDATE SET human_letters = human_letters + excluded.human_letters`,
      utcDay(at),
      replies.length,
    );
    checkLetterMilestone(ctx, at);
  }
  return replies.length;
}

/** Owl at home again: energy from the plan, gold of a returned transfer, system message. */
/** Gold that comes back with the owl goes back to its sender. */
function refundGold(ctx: Context, flight: FlightRow, at: number): void {
  if (flight.gold_state !== 'returning') return;
  // v1.3.1: gold a privileged player sent for free is not refunded (SPEC 9.1.7).
  if (flight.gold_paid !== 0) credit(ctx.db, flight.holder_id, 'transfer_refund', flight.gold, at);
  ctx.db.run("UPDATE flights SET gold_state = 'refunded' WHERE id = ?", flight.id);
}

/**
 * v2.0.0: a swapped owl lands at its new holder (SPEC 9.13): it is at home from now on, shows
 * itself with its arrival picture at the window and starts counting afresh (9.2.9).
 */
function arriveSwapped(
  ctx: Context,
  flight: FlightRow,
  stop: RouteStop,
  at: number,
  after: After,
): void {
  if (!flight.owl_id) return;
  const owl = ctx.db.get<OwlRow>('SELECT * FROM owls WHERE id = ?', flight.owl_id);
  if (!owl) return;
  // v3.3.4: a chick was carried – it keeps the energy it left with, and grows up here (9.9).
  const chick = flight.chick_id === flight.owl_id;
  ctx.db.run(
    "UPDATE owls SET state = 'home', energy = ?, energy_at = ?, owned_since = ? WHERE id = ?",
    chick ? owl.energy : ownEnergy(flight, stop.energy),
    at,
    utcDay(at),
    flight.owl_id,
  );
  backHome(ctx, flight.owl_id, at);
  resetIdle(ctx, flight.owl_id, at);
  if (chick) scheduleAdult(ctx, flight.owl_id, at + OWL.CHICK_ADULT_AT_RECIPIENT_DAYS * TIME.DAY);
  ctx.db.run(
    `INSERT INTO homecomings (id, user_id, owl_name, species, letters, created_at, kind)
     VALUES (?, ?, ?, ?, 0, ?, 'trade')`,
    randomId(),
    flight.holder_id,
    flightOwlLabel(ctx, loadFlight(ctx, flight.id) ?? flight),
    // `species:chick:<look>` as for arrival pictures (9.2.6).
    chick ? `${owl.species}:chick:${chickLookOf(ctx, flight.owl_id)}` : flight.owl_species,
    at,
  );
  after(() => ctx.hub.notify(flight.holder_id, 'homecomings'));
  ctx.push.notify(flight.holder_id, 'bazaar_owl', null, at, after);
  afterReturnHome(ctx, flight.owl_id, at, after);
  sendOwlsOnVacation(ctx, flight.holder_id, at, after);
  after(() => ctx.hub.notify(flight.holder_id, 'owls', 'profile', 'map'));
}

/** v3.3.0: a carried chick that came back with its owl (turned back, SPEC 9.9). */
function chickBack(
  ctx: Context,
  chickId: string,
  holderId: string,
  at: number,
  after: After,
): void {
  const chick = ctx.db.get<{ hatched_at: number | null }>(
    "SELECT hatched_at FROM owls WHERE id = ? AND owner_id = ? AND state = 'gift_flight'",
    chickId,
    holderId,
  );
  if (!chick) return;
  ctx.db.run("UPDATE owls SET state = 'home' WHERE id = ?", chickId);
  // A returned chick grows up at home, not before day 14 after hatching (9.9).
  const adultAt = (chick.hatched_at ?? at) + OWL.CHICK_ADULT_AT_MOTHER_DAYS * TIME.DAY;
  scheduleAdult(ctx, chickId, Math.max(at, adultAt));
  sendOwlsOnVacation(ctx, holderId, at, after);
  after(() => ctx.hub.notify(holderId, 'owls'));
}

function arriveHome(
  ctx: Context,
  flight: FlightRow,
  stop: RouteStop,
  at: number,
  after: After,
): void {
  if (isBotFlight(flight)) {
    central?.arriveHome(ctx, flight, at, after);
    return;
  }
  // v3.3.0: a chick that was not delivered (the owl turned back) is at home again (SPEC 9.9).
  if (flight.chick_id && !isTradeFlight(flight))
    chickBack(ctx, flight.chick_id, flight.holder_id, at, after);
  if (flight.owl_kind === 'own' && isTradeFlight(flight)) {
    arriveSwapped(ctx, flight, stop, at, after);
    return;
  }
  // v2.0.0: an own owl swapped in the bazaar while it was on its way finishes this flight for
  // its former holder and flies on to its new one at once (SPEC 9.13) – no homecoming here.
  const owner =
    flight.owl_kind === 'own' && flight.owl_id
      ? ctx.db.get<OwlRow>('SELECT * FROM owls WHERE id = ?', flight.owl_id)
      : undefined;
  const handedOn = flight.owl_kind === 'own' && owner?.owner_id !== flight.holder_id;
  const replies = deliverReplies(ctx, flight, at, after, flight.owl_kind === 'own' && !handedOn);
  if (handedOn) {
    refundGold(ctx, flight, at);
    if (replies > 0) ctx.push.notify(flight.holder_id, 'letter_arrived', null, at, after);
    if (owner) {
      startTradeFlight(ctx, owner, flight.holder_id, ownEnergy(flight, stop.energy), at);
      after(() => ctx.hub.notify(owner.owner_id, 'owls', 'map'));
    }
    after(() => ctx.hub.notify(flight.holder_id, 'owls', 'profile', 'map', 'chats'));
    return;
  }
  if (flight.owl_kind !== 'own') {
    // v0.7: a loan owl only comes "home" with replies; it vanishes afterwards (9.6). v2.0.0: no
    // system message any more – the replies land in the chats with their arrival pictures.
    if (replies > 0) ctx.push.notify(flight.holder_id, 'letter_arrived', null, at, after);
    after(() => ctx.hub.notify(flight.holder_id, 'owls', 'chats', 'map'));
    return;
  }
  if (flight.owl_id) {
    ctx.db.run(
      "UPDATE owls SET state = 'home', energy = ?, energy_at = ?, owner_id = ? WHERE id = ?",
      ownEnergy(flight, stop.energy),
      at,
      flight.holder_id,
      flight.owl_id,
    );
    backHome(ctx, flight.owl_id, at);
    // v3.3.4: a gift that turned back – its idle time stood still on the way (9.2.9).
    if (flight.purpose === 'gift' && !flight.chick_id)
      ctx.db.run('UPDATE owls SET idle_at = ? WHERE id = ?', at, flight.owl_id);
    // v1.4: home from people – it starts counting again (9.2.9).
    const route = routeOf(flight);
    if (
      toPeople(
        ctx,
        route
          .filter((visit) => visit.type === 'deliver' && visit.status === 'done')
          .map((visit) => visit.userId),
      )
    )
      resetIdle(ctx, flight.owl_id, at);
  }
  refundGold(ctx, flight, at);
  // v0.7.2: no system message any more – the homecoming waits until the app shows it as an
  // overlay with the picture at the window (by day or night where the user lives, at the moment
  // it is shown): at once if the app is open, otherwise when it is opened or after signing in.
  // With replies on board, the caption says so; and a push.
  ctx.db.run(
    'INSERT INTO homecomings (id, user_id, owl_name, species, letters, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    randomId(),
    flight.holder_id,
    flightOwlLabel(ctx, flight),
    flight.owl_species,
    replies,
    at,
  );
  after(() => ctx.hub.notify(flight.holder_id, 'homecomings'));
  ctx.push.notify(flight.holder_id, replies > 0 ? 'owl_home_letters' : 'owl_home', null, at, after);
  if (flight.owl_id) {
    const owl = ctx.db.get<{ is_chick: number; hatched_at: number | null }>(
      'SELECT is_chick, hatched_at FROM owls WHERE id = ?',
      flight.owl_id,
    );
    if (owl?.is_chick === 1) {
      // A returned chick grows up at home, not before day 14 after hatching (9.9).
      const adultAt = (owl.hatched_at ?? at) + OWL.CHICK_ADULT_AT_MOTHER_DAYS * TIME.DAY;
      scheduleAdult(ctx, flight.owl_id, Math.max(at, adultAt));
    } else {
      // Eggs or a sickness rolled during the flight (9.8, 9.9).
      afterReturnHome(ctx, flight.owl_id, at, after);
    }
    // v1.4: home during a holiday – on to the island (9.12).
    sendOwlsOnVacation(ctx, flight.holder_id, at, after);
  }
  after(() => ctx.hub.notify(flight.holder_id, 'owls', 'profile', 'map', 'chats'));
}

/** Delivery at a recipient: letters, gold, gifted owl – exactly one push (SPEC 11.2). */
function deliver(ctx: Context, flight: FlightRow, stop: RouteStop, at: number, after: After): void {
  const recipient = stop.userId;
  if (isBotFlight(flight)) {
    central?.deliver(ctx, flight, stop, at, after);
    return;
  }
  if (central?.isCentralBot(ctx, recipient)) {
    // v0.8: a letter of a player reached a control-centre bot (no push, no statistics).
    const letters = ctx.db.all<{ id: string }>(
      "SELECT id FROM letters WHERE flight_id = ? AND recipient_id = ? AND status = 'in_flight'",
      flight.id,
      recipient,
    );
    for (const letter of letters) {
      ctx.db.run(
        "UPDATE letters SET status = 'delivered', arrives_at = ? WHERE id = ?",
        at,
        letter.id,
      );
    }
    central.lettersArrived(
      ctx,
      recipient,
      letters.map((letter) => letter.id),
      at,
    );
    after(() => ctx.hub.notify(flight.holder_id, 'chats', 'map', 'owls'));
    return;
  }
  const bot = ctx.db.get<{ id: string }>('SELECT id FROM bots WHERE id = ?', recipient);
  if (bot) {
    // A letter to a bot: no push, no statistics; the reply is due 2 hours later (SPEC 10.1).
    const letters = ctx.db.all<{ id: string }>(
      "SELECT id FROM letters WHERE flight_id = ? AND recipient_id = ? AND status = 'in_flight'",
      flight.id,
      recipient,
    );
    for (const letter of letters) {
      ctx.db.run(
        "UPDATE letters SET status = 'delivered', arrives_at = ? WHERE id = ?",
        at,
        letter.id,
      );
      letterReachedBot(ctx, letter.id, bot.id, at);
    }
    after(() => ctx.hub.notify(flight.holder_id, 'chats', 'map', 'owls'));
    return;
  }
  const letters = ctx.db.all<{ id: string; kind: string }>(
    "SELECT id, kind FROM letters WHERE flight_id = ? AND recipient_id = ? AND status = 'in_flight'",
    flight.id,
    recipient,
  );
  for (const letter of letters) {
    ctx.db.run(
      "UPDATE letters SET status = 'delivered', arrives_at = ? WHERE id = ?",
      at,
      letter.id,
    );
  }
  if (letters.length > 0) {
    ctx.db.run(
      `INSERT INTO chats (owner_id, peer_id, peer_kind, last_activity_at, unread) VALUES (?, ?, 'user', ?, ?)
       ON CONFLICT (owner_id, peer_id) DO UPDATE SET last_activity_at = excluded.last_activity_at,
                                                     unread = unread + excluded.unread`,
      recipient,
      flight.holder_id,
      at,
      letters.length,
    );
    // Admin statistics: only a daily counter of letters between people (SPEC 13).
    ctx.db.run(
      `INSERT INTO stats_daily (day, human_letters) VALUES (?, ?)
       ON CONFLICT (day) DO UPDATE SET human_letters = human_letters + excluded.human_letters`,
      utcDay(at),
      letters.length,
    );
    // v1.5.0: 1,000, 5,000 … letters between people are celebrated (SPEC 11.1).
    checkLetterMilestone(ctx, at);
  }
  const hasCover = letters.some((letter) => letter.kind !== 'letter');
  const senderName = displayName(ctx.db, flight.holder_id) ?? '';
  // Arrival image for deliveries without a letter: shown with the system message (9.2.6).
  const image = hasCover ? null : flight.owl_species;
  let push: NotificationType = 'letter_arrived';
  if (flight.purpose === 'gold' && flight.gold_state === 'carried') {
    credit(ctx.db, recipient, 'transfer_in', flight.gold, at, flight.holder_id);
    ctx.db.run("UPDATE flights SET gold_state = 'delivered' WHERE id = ?", flight.id);
    // v2.0.0: with a cover letter the letter shows the gold ("Mit dabei"); a system message only
    // for gold without one (SPEC 8.4, Anhang C).
    if (!hasCover)
      addSystemMessage(
        ctx,
        recipient,
        'gold_arrived',
        { name: senderName, amount: flight.gold, owl: flightOwlLabel(ctx, flight) },
        at,
        after,
        image,
      );
    push = 'gold_arrived';
    after(() => ctx.hub.notify(recipient, 'profile', 'finance'));
  }
  // v3.3.0: a chick carried by an adult owl changes hands; the owl flies on (home, or it
  // vanishes as a loan owl). Before, the gifted owl or chick flew itself (SPEC 9.9).
  const carried = flight.purpose === 'gift' && flight.chick_id ? flight.chick_id : null;
  const gifted = carried ?? (flight.purpose === 'gift' ? flight.owl_id : null);
  const giftRow = gifted
    ? ctx.db.get<OwlRow>("SELECT * FROM owls WHERE id = ? AND state = 'gift_flight'", gifted)
    : undefined;
  if (gifted && giftRow) {
    ctx.db.run(
      "UPDATE owls SET owner_id = ?, state = 'home', energy = ?, energy_at = ?, owned_since = ? WHERE id = ?",
      recipient,
      // A carried chick did not fly – it keeps the energy it had when it left.
      carried ? giftRow.energy : ownEnergy(flight, stop.energy),
      at,
      utcDay(at),
      gifted,
    );
    assignLook(ctx, gifted);
    backHome(ctx, gifted, at);
    const chick = carried !== null || isChickFlight(flight);
    if (chick) {
      // At the recipient a chick grows up 7 days after its arrival (9.9).
      ctx.db.run('UPDATE owls SET clutch_id = NULL WHERE id = ?', gifted);
      scheduleAdult(ctx, gifted, at + OWL.CHICK_ADULT_AT_RECIPIENT_DAYS * TIME.DAY);
    }
    const label = carried
      ? owlLabel({ name: giftRow.name, km_flown: giftRow.km_flown })
      : flightOwlLabel(ctx, flight);
    // The picture of the gift, not of the carrier (a chick with the look it got here, 9.2.6).
    const picture = hasCover ? null : giftRow.species;
    addSystemMessage(
      ctx,
      recipient,
      chick ? 'chick_gift_received' : 'owl_gift_received',
      { name: senderName, owl: label, species: giftRow.species },
      at,
      after,
      // v1.5.0: with the chick look it got at the recipient (9.2.6).
      chick && picture ? `${picture}:chick:${chickLookOf(ctx, gifted)}` : picture,
    );
    push = chick ? 'chick_gift' : 'owl_gift';
    // v1.4: a new owner – it starts counting afresh; during a holiday on to the island.
    resetIdle(ctx, gifted, at);
    sendOwlsOnVacation(ctx, recipient, at, after);
    after(() => ctx.hub.notify(recipient, 'owls'));
  }
  // v1.2.4: a letter whose owl rests with the recipient is one push for both.
  if (push === 'letter_arrived' && stop.status === 'resting') push = 'letter_resting';
  ctx.push.notify(recipient, push, letters[0]?.id ?? flight.id, at, after);
  after(() => {
    ctx.hub.notify(recipient, 'chats');
    ctx.hub.notify(flight.holder_id, 'chats', 'map', 'owls');
  });
}

/** v0.7: the flight has no more stops to fly to – it ends (loan owls vanish, 9.6). */
function endFlight(ctx: Context, flight: FlightRow, at: number): void {
  finishFlight(ctx, flight.id);
  if (isBotFlight(flight)) {
    central?.flightEnded(ctx, flight, at);
    return;
  }
  // Loan owls vanish after the delivery (9.6).
  if (flight.owl_kind === 'loan' && flight.owl_id) {
    ctx.db.run('DELETE FROM owls WHERE id = ?', flight.owl_id);
  }
  const holder = ctx.db.get<{ state: string }>(
    'SELECT state FROM users WHERE id = ?',
    flight.holder_id,
  );
  if (holder?.state === 'deleting') {
    // Owls of a deleted account vanish after their last delivery (7.7 item 3).
    if (flight.owl_id) {
      ctx.db.run('DELETE FROM owls WHERE id = ? AND owner_id = ?', flight.owl_id, flight.holder_id);
    }
    ctx.queue.schedule('account_purge', flight.holder_id, at);
  }
}

function restEventRef(flightId: string, index: number): string {
  return `${flightId}:${index}`;
}

/**
 * v0.7: the owl takes off from a recipient where it rested – because the rest is over or the
 * recipient handed it a reply. A loan owl with replies on board flies to the holder first;
 * without them it vanishes after its last recipient. The next leg flies with the motivation
 * the owl has now.
 */
export function endRest(
  ctx: Context,
  flight: FlightRow,
  index: number,
  at: number,
  after: After,
): void {
  const route = routeOf(flight);
  const stop = route[index];
  if (!stop || stop.status !== 'resting') return;
  // v1.3.1: a female that rested here with a male of her species (pair rule, 9.9).
  if (flight.owl_kind === 'own') noteVisit(ctx, flight.owl_id, stop.userId, stop.arrivesAt, at);
  stop.status = 'done';
  delete stop.restUntil;
  ctx.queue.cancel('flight_rest_end', restEventRef(flight.id, index));
  const replies =
    ctx.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM letters WHERE flight_id = ? AND recipient_id = ? AND status = 'in_flight'",
      flight.id,
      flight.holder_id,
    )?.n ?? 0;
  const hasHome = route.some((other) => other.type === 'home');
  if (!hasHome && replies > 0) {
    route.push({
      userId: flight.holder_id,
      ...homeOf(ctx, flight.holder_id),
      type: 'home',
      status: 'pending',
      arrivesAt: 0,
      energy: 0,
    });
  }
  after(() => {
    ctx.hub.notify(stop.userId, 'owls', 'chats');
    ctx.hub.notify(flight.holder_id, 'owls', 'map');
  });
  if (!route.some((other) => other.status === 'pending')) {
    saveRoute(ctx, flight, route);
    endFlight(ctx, flight, at);
    return;
  }
  // Departure now: the rest still in the plan ends here.
  replanFlight(ctx, flight, route, at, { newLeg: true, adjust: withoutRest });
}

/** v3.3.0: a new leg from where the owl is – its minimum flight time starts again (9.4.7). */
function newCourse(state: FlightState): FlightState {
  const fresh: { -readonly [K in keyof FlightState]: FlightState[K] } = { ...state };
  delete fresh.legMs;
  delete fresh.path;
  return fresh;
}

/** v0.7: the state without a running rest – the owl takes off now. */
function withoutRest(state: FlightState): FlightState {
  const { at, position, energy } = state;
  return { at, position, energy };
}

/**
 * v0.7: when a resting owl would be back with its holder if it took off now with a reply (the
 * preview for the recipient writing it). Nothing is stored.
 */
export function previewReturn(ctx: Context, flight: FlightRow, index: number, now: number): number {
  const route = routeOf(flight).map((stop) => ({ ...stop }));
  const stop = route[index];
  if (stop) stop.status = 'done';
  if (!route.some((other) => other.type === 'home')) {
    route.push({
      userId: flight.holder_id,
      ...homeOf(ctx, flight.holder_id),
      type: 'home',
      status: 'pending',
      arrivesAt: 0,
      energy: 0,
    });
  }
  const stored = JSON.parse(flight.profile) as FlightProfile;
  const simulation = replan(
    stored.ownUnits ? legProfile(ctx, flight, stored) : stored,
    planOf(flight),
    now,
    route
      .map((other, i) => ({ other, i }))
      .filter(({ other }) => other.status === 'pending')
      .map(({ other, i }) => plannedStop(other, i)),
    flightEnvironment(ctx),
    withoutRest,
  );
  applyArrivals(route, simulation);
  return route.find((other) => other.type === 'home')?.arrivesAt ?? now;
}

/** v0.7: the stop where the owl of this flight is resting right now, if any. */
export function restingStop(route: readonly RouteStop[]): number {
  return route.findIndex((stop) => stop.status === 'resting');
}

export function registerFlightHandlers(ctx: Context): void {
  ctx.queue.on('flight_stop', (event, tools) => {
    const [flightId, indexText] = event.ref.split(':');
    const flight = flightId ? loadFlight(ctx, flightId) : undefined;
    if (!flight || flight.state !== 'active') return;
    const route = routeOf(flight);
    const index = Number(indexText);
    const stop = route[index];
    // Idempotent: every stop is handled once (SPEC 4.5).
    if (!stop || stop.status !== 'pending') return;
    stop.arrivesAt = event.logicalAt;
    // v0.7: the owl rests at the recipient (letters between people only).
    const rests = stop.type === 'deliver' && (stop.rest ?? 0) > 0 && flight.purpose === 'letter';
    if (rests) {
      stop.status = 'resting';
      stop.restUntil = event.logicalAt + (stop.rest ?? 0) / ctx.flightTimeScale;
      ctx.queue.schedule('flight_rest_end', restEventRef(flight.id, index), stop.restUntil);
    } else {
      stop.status = 'done';
    }
    saveRoute(ctx, flight, route);
    // v2.0.2: the kilometres grow at every landing, not only at home (SPEC 9.2.1).
    if (stop.type === 'deliver') creditLanding(ctx, flight, event.logicalAt);
    if (stop.type === 'deliver') deliver(ctx, flight, stop, event.logicalAt, tools.after);
    else arriveHome(ctx, flight, stop, event.logicalAt, tools.after);
    if (rests) {
      // The host learns that an owl rests with them with the push of the delivery (v1.2.4: one
      // push "brought post and rests with you"); no system message – the chat list shows a
      // little owl behind the holder's name instead (8.4).
      tools.after(() => ctx.hub.notify(stop.userId, 'owls', 'chats'));
      return;
    }
    if (!route.some((other) => other.status === 'pending')) {
      endFlight(ctx, flight, event.logicalAt);
    } else if (stop.type === 'deliver' && (JSON.parse(flight.profile) as FlightProfile).ownUnits) {
      // v0.7: on to the next stop with the motivation the owl has now (per leg).
      replanFlight(ctx, loadFlight(ctx, flight.id) ?? flight, route, event.logicalAt, {
        newLeg: true,
      });
    }
  });

  // v2.0.0: a swapped owl has flown far enough to show on the map of its new holder (9.13).
  ctx.queue.on('trade_reveal', (event, tools) => {
    const flight = loadFlight(ctx, event.ref);
    if (flight?.state === 'active')
      tools.after(() => ctx.hub.notify(flight.holder_id, 'map', 'owls'));
  });

  // v0.7: the rest at a recipient is over without a reply – the owl flies on by itself.
  ctx.queue.on('flight_rest_end', (event, tools) => {
    const [flightId, indexText] = event.ref.split(':');
    const flight = flightId ? loadFlight(ctx, flightId) : undefined;
    if (!flight || flight.state !== 'active') return;
    endRest(ctx, flight, Number(indexText), event.logicalAt, tools.after);
  });
}

/**
 * Turns back all deliveries of a flight to `userId` (SPEC 9.5): that recipient is skipped,
 * letters to them are not delivered (their copy is deleted), gold goes back to the sender
 * once the owl is home (loan and stand-in owls: at once), a gifted owl returns to the giver.
 */
export function turnBack(
  ctx: Context,
  original: FlightRow,
  userId: string,
  now: number,
  after: After,
): boolean {
  let flight = original;
  if (flight.state !== 'active') return false;
  // v0.7: replies of this person on board are not delivered either.
  const replies = ctx.db.run(
    "UPDATE letters SET status = 'returned', recipient_has = 0 WHERE flight_id = ? AND sender_id = ? AND recipient_id = ? AND status = 'in_flight'",
    flight.id,
    userId,
    flight.holder_id,
  ).changes;
  if (replies > 0) {
    addSystemMessage(
      ctx,
      userId,
      'letter_returned',
      { name: displayName(ctx.db, flight.holder_id) ?? '', cargo: 'letter' },
      now,
      after,
    );
  }
  // v0.7: an owl resting with this person flies on at once.
  const resting = routeOf(flight).findIndex(
    (stop) => stop.status === 'resting' && stop.userId === userId,
  );
  if (resting >= 0) {
    endRest(ctx, flight, resting, now, after);
    const fresh = loadFlight(ctx, flight.id);
    if (!fresh || fresh.state !== 'active') return true;
    flight = fresh;
  }
  const route = routeOf(flight);
  const affected = route.filter(
    (stop) => stop.type === 'deliver' && stop.userId === userId && stop.status === 'pending',
  );
  if (affected.length === 0) {
    if (replies > 0) after(() => ctx.hub.notify(userId, 'chats'));
    return resting >= 0 || replies > 0;
  }
  for (const stop of affected) stop.status = 'skipped';
  const letters = ctx.db.all<{ id: string }>(
    "SELECT id FROM letters WHERE flight_id = ? AND recipient_id = ? AND status = 'in_flight'",
    flight.id,
    userId,
  );
  for (const letter of letters) {
    ctx.db.run("UPDATE letters SET status = 'returned', recipient_has = 0 WHERE id = ?", letter.id);
  }
  const hasHome = flight.owl_kind === 'own' || flight.owl_kind === 'bot';
  // v0.8: a bot's own owl flies back to its bot (its route already ends there).
  if (flight.purpose === 'gold' && flight.gold_state === 'carried') {
    if (hasHome) {
      ctx.db.run("UPDATE flights SET gold_state = 'returning' WHERE id = ?", flight.id);
    } else {
      if (flight.gold_paid !== 0)
        credit(ctx.db, flight.holder_id, 'transfer_refund', flight.gold, now);
      ctx.db.run("UPDATE flights SET gold_state = 'refunded' WHERE id = ?", flight.id);
    }
  }
  if (
    flight.purpose === 'gift' &&
    !route.some((s) => s.type === 'home' && s.status === 'pending')
  ) {
    // The gifted owl flies back to the giver and belongs to them again; v3.3.0: a loan owl
    // carrying a chick brings it back (an own owl flies home anyway).
    route.push({
      userId: flight.holder_id,
      ...homeOf(ctx, flight.holder_id),
      type: 'home',
      status: 'pending',
      arrivesAt: 0,
      energy: 0,
    });
  }
  // v0.8: a bot gets no system message (its owl simply flies back or vanishes).
  if (!isBotFlight(flight)) {
    addSystemMessage(
      ctx,
      flight.holder_id,
      'letter_returned',
      {
        name: displayName(ctx.db, userId) ?? '',
        cargo: isChickGift(flight) ? 'chick' : flight.purpose,
      },
      now,
      after,
    );
  }
  const fresh = {
    ...flight,
    gold_state: loadFlight(ctx, flight.id)?.gold_state ?? flight.gold_state,
  };
  const stillPending = route.some((stop) => stop.status === 'pending');
  if (!hasHome && !stillPending) {
    // Loan and stand-in owls have no home: without further recipients they vanish at once
    // (9.5); otherwise they fly on to the next one (v0.4: loan owls with several recipients).
    saveRoute(ctx, fresh, route);
    finishFlight(ctx, flight.id);
    if (flight.owl_kind === 'loan' && flight.owl_id) {
      ctx.db.run('DELETE FROM owls WHERE id = ?', flight.owl_id);
    }
    if (isBotFlight(flight)) central?.flightEnded(ctx, flight, now);
  } else if (stillPending) {
    replanFlight(ctx, fresh, route, now, { turnBack: true });
  } else {
    saveRoute(ctx, fresh, route);
    finishFlight(ctx, flight.id);
    if (isBotFlight(flight)) central?.flightEnded(ctx, flight, now);
  }
  after(() => ctx.hub.notify(flight.holder_id, 'chats', 'map', 'owls', 'profile'));
  return true;
}

/** All flights between two people turn back, in both directions (contact removed, 9.5). */
export function turnBackBetween(
  ctx: Context,
  a: string,
  b: string,
  now: number,
  after: After,
): void {
  const flights = ctx.db.all<FlightRow>(
    "SELECT * FROM flights WHERE state = 'active' AND holder_id IN (?, ?)",
    a,
    b,
  );
  for (const flight of flights) {
    turnBack(ctx, flight, flight.holder_id === a ? b : a, now, after);
  }
}

/**
 * A user moved (9.4.6): every flight that still has to visit them – as recipient or as the
 * holder waiting for the owl – adjusts its course at once from its current state.
 */
export function rerouteForMove(ctx: Context, userId: string, now: number, after: After): number {
  const home = homeOf(ctx, userId);
  const flights = ctx.db.all<FlightRow>("SELECT * FROM flights WHERE state = 'active'");
  let changed = 0;
  for (const flight of flights) {
    const route = routeOf(flight);
    let touched = false;
    for (const stop of route) {
      if (stop.status === 'pending' && stop.userId === userId) {
        Object.assign(stop, { lat: home.lat, lon: home.lon });
        touched = true;
      }
    }
    if (!touched) continue;
    replanFlight(ctx, flight, route, now);
    changed++;
    after(() => ctx.hub.notify(flight.holder_id, 'map', 'owls', 'chats'));
  }
  return changed;
}

/** Hours until a time, for texts like "zurück in 5 Std." (rounded up, at least 1). */
export function hoursUntil(at: number, now: number): number {
  return Math.max(1, Math.ceil((at - now) / TIME.HOUR));
}
