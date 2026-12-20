/**
 * Map data (SPEC 12.1): own home, homes of all contacts, and only the user's own flights –
 * the browser never receives flight plans of other people's owls.
 */
import type { FastifyInstance } from 'fastify';
import { flightOwlLabel } from '../owls/globe.ts';
import type { Context } from '../context.ts';
import { userCookieSpec, requireUser, userOf } from '../auth/sessions.ts';
import { displayName } from '../contacts/model.ts';
import { botTitle, type BotRow } from '../bots/service.ts';
import { segmentsFrom } from '@posteulen/shared/game/bazaar.ts';
import { homeOf, isTradeFlight, planOf, routeOf, type FlightRow } from './service.ts';
import { vacationTripsOf } from '../owls/vacation.ts';
import { VACATION } from '@posteulen/shared/constants.ts';

export function registerFlightRoutes(app: FastifyInstance, ctx: Context): void {
  const authenticated = requireUser(ctx, userCookieSpec(ctx.config));

  app.get('/api/map', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    const now = ctx.now();
    const contacts = ctx.db.all<{ other: string }>(
      `SELECT CASE WHEN user_lo = ? THEN user_hi ELSE user_lo END AS other
         FROM contacts WHERE user_lo = ? OR user_hi = ?`,
      me,
      me,
      me,
    );
    const flights = ctx.db.all<FlightRow>(
      "SELECT * FROM flights WHERE holder_id = ? AND state = 'active' ORDER BY started_at",
      me,
    );
    return {
      home: homeOf(ctx, me),
      contacts: contacts
        .map(({ other }) => ({
          id: other,
          name: displayName(ctx.db, other),
          bot: false,
          ...homeOf(ctx, other),
        }))
        .concat(
          // Bots live on the map too (SPEC 10.1, 12.1); the Erklärbär only once the user has
          // written to him (v0.3).
          ctx.db
            .all<BotRow>(
              `SELECT * FROM bots WHERE owner_id = ? AND in_addressbook = 1
                 AND (type != 'explainer' OR last_user_letter_at IS NOT NULL)`,
              me,
            )
            .map((bot) => ({
              id: bot.id,
              name: botTitle(ctx, bot),
              bot: true,
              lat: bot.home_lat / 100,
              lon: bot.home_lon / 100,
            })),
        )
        .concat(
          // v0.8: bots of the control centre from their first letter on, at their current home.
          ctx.db
            .all<{ id: string; name: string; home_lat: number; home_lon: number }>(
              `SELECT b.id, b.name, b.home_lat, b.home_lon FROM central_bots b
                 JOIN central_bot_players p ON p.bot_id = b.id
                WHERE p.user_id = ? AND p.known = 1 AND p.removed = 0 AND b.state != 'draft'
                  AND b.home_lat IS NOT NULL`,
              me,
            )
            .map((bot) => ({
              id: bot.id,
              name: bot.name,
              bot: true,
              lat: bot.home_lat / 100,
              lon: bot.home_lon / 100,
            })),
        ),
      // v2.0.0: a swapped owl on its way to its new holder shows only after 5–25 % of its way,
      // and only from there on – where it set off stays hidden (SPEC 9.13).
      flights: flights
        .filter((flight) => !isTradeFlight(flight) || (flight.reveal_at ?? 0) <= now)
        .map((flight) => ({
          id: flight.id,
          // v1.3: with 🌍 for an owl that has flown around the Earth (SPEC 9.2.1).
          owl: { name: flightOwlLabel(ctx, flight), species: flight.owl_species },
          // v3.3.0: an owl carrying a chick (SPEC 9.9).
          purpose: flight.chick_id ? 'chick' : flight.purpose,
          trade: isTradeFlight(flight),
          stops: routeOf(flight).map((stop) => ({
            name: stop.type === 'home' ? null : displayName(ctx.db, stop.userId),
            type: stop.type,
            status: stop.status,
            arrivesAt: stop.arrivesAt,
            // v0.8.5: resting at this recipient until then ("Deine Eulen unterwegs").
            restUntil: stop.status === 'resting' ? (stop.restUntil ?? null) : null,
            lat: stop.lat,
            lon: stop.lon,
          })),
          segments: isTradeFlight(flight)
            ? segmentsFrom(planOf(flight), flight.reveal_at ?? 0)
            : planOf(flight),
        })),
      // v1.4: own owls on holiday – to and from the owl care station on Inchlonaig (SPEC 12.1).
      vacation: { island: VACATION.ISLAND, owls: vacationTripsOf(ctx, me) },
    };
  });
}
