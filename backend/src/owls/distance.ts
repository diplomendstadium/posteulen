/**
 * v1.2.4: the kilometres an own owl has flown in all (SPEC 9.2.1). The flights from before the
 * update are counted once.
 * v2.0.2: the kilometres grow at every landing – at each recipient and at home – not only when
 * the flight ends. `flights.km_credited` remembers what a flight has already added, so nothing
 * is counted twice (also not after turning back or re-planning: the past of a plan stays).
 */
import { flownKm, segmentsUntil, type Segment } from '@posteulen/shared/game/flight.ts';
import type { Context } from '../context.ts';
import { announceBadges } from './globe.ts';

interface CreditFlight {
  readonly id?: string;
  readonly owl_id: string | null;
  readonly plan: string;
}

/**
 * Adds the distance the owl of a flight has flown up to `at` (the whole plan without `at`) and
 * not yet credited to the owl (own owls only). Returns the kilometres added.
 */
export function addFlownKm(ctx: Context, flight: CreditFlight, at?: number): number {
  if (!flight.owl_id) return 0;
  const row = flight.id
    ? ctx.db.get<{ km_credited: number; chick_id: string | null }>(
        'SELECT km_credited, chick_id FROM flights WHERE id = ?',
        flight.id,
      )
    : undefined;
  // v3.3.4: a swapped chick was carried – it did not fly itself (SPEC 9.13).
  if (row?.chick_id === flight.owl_id) return 0;
  const plan = JSON.parse(flight.plan) as Segment[];
  const flown = flownKm(at === undefined ? plan : segmentsUntil(plan, at));
  const credited = row?.km_credited ?? 0;
  const km = flown - credited;
  // Below a metre is rounding (a re-plan rounds the cut point).
  if (!(km > 1e-3)) return 0;
  ctx.db.run(
    "UPDATE owls SET km_flown = km_flown + ? WHERE id = ? AND kind = 'own'",
    km,
    flight.owl_id,
  );
  if (flight.id) ctx.db.run('UPDATE flights SET km_credited = ? WHERE id = ?', flown, flight.id);
  return km;
}

/**
 * After the kilometres of a landing – a new badge (🌍, 🌙, 👑) is announced once
 * (SPEC 9.2.1).
 */
export function afterFlownKm(ctx: Context, flight: { owl_id: string | null }, now: number): void {
  if (flight.owl_id) announceBadges(ctx, flight.owl_id, now);
}

/** v2.0.2: a landing at a recipient – the kilometres so far, then perhaps a new badge. */
export function creditLanding(ctx: Context, flight: CreditFlight, at: number): void {
  if (addFlownKm(ctx, flight, at) > 0) afterFlownKm(ctx, flight, at);
}

/**
 * Once after the update to v1.2.4: all finished flights of own owls that are still stored
 * (flights of deleted accounts are gone). Returns the number of flights counted.
 */
export function backfillFlownKm(ctx: Context): number {
  if (ctx.db.get("SELECT 1 FROM meta WHERE key = 'km_backfill'")) return 0;
  return ctx.db.transaction(() => {
    const flights = ctx.db.all<{ owl_id: string; plan: string }>(
      `SELECT f.owl_id, f.plan FROM flights f JOIN owls o ON o.id = f.owl_id
        WHERE f.state = 'done' AND o.kind = 'own'`,
    );
    for (const flight of flights) addFlownKm(ctx, flight);
    ctx.db.run("INSERT INTO meta (key, value) VALUES ('km_backfill', '1')");
    return flights.length;
  });
}
