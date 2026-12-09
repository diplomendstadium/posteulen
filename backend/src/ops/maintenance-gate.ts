/**
 * v2.0.2: the maintenance mode for app and control centre (SPEC 13 item 17). Both ask for the
 * status without login (`GET /api/maintenance`); while a maintenance runs, every other request to
 * their APIs gets `503 maintenance` with the planned end (health and version stay open).
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Context } from '../context.ts';
import { HttpError } from '../http/errors.ts';
import { clientKey } from '../security/ip.ts';

function limit(ctx: Context, limiter: 'general' | 'bots', request: FastifyRequest): void {
  const wait = ctx.limits[limiter].hit(clientKey(request), ctx.now());
  if (wait > 0)
    throw new HttpError(429, 'rate_limited', { retryAfterSeconds: Math.ceil(wait / 1000) });
}

/** The gate and the public status on one API (registered before every other route). */
function guard(app: FastifyInstance, ctx: Context, limiter: 'general' | 'bots'): void {
  app.addHook('onRequest', async (request, reply) => {
    if (!ctx.maintenance.blocks(request.routeOptions.url)) return undefined;
    return reply.code(503).send({ code: 'maintenance', endsAt: ctx.maintenance.endsAt() });
  });
  app.get('/api/maintenance', async (request) => {
    limit(ctx, limiter, request);
    return ctx.maintenance.status();
  });
}

export function registerMaintenanceGate(
  apis: { readonly userApi: FastifyInstance; readonly botsApi: FastifyInstance },
  ctx: Context,
): void {
  guard(apis.userApi, ctx, 'general');
  guard(apis.botsApi, ctx, 'bots');
}
