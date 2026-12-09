/**
 * v2.0.2: the maintenance mode in the admin panel (SPEC 13 item 17): plan, change, cancel and end
 * a maintenance. The status for app and control centre and the gate: `maintenance-gate.ts`.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { MaintenancePlanBody } from '@posteulen/shared/schemas/auth.ts';
import type { Context } from '../context.ts';
import { emptyBody, parse } from '../http/errors.ts';

/** Planning in the admin panel (behind its login). */
export function registerMaintenanceAdminRoutes(
  app: FastifyInstance,
  ctx: Context,
  authenticated: (request: FastifyRequest) => Promise<void>,
): void {
  app.get('/api/maintenance', { preHandler: authenticated }, async () =>
    ctx.maintenance.adminView(),
  );
  app.put('/api/maintenance', { preHandler: authenticated }, async (request) => {
    const body = parse(MaintenancePlanBody, request.body);
    ctx.maintenance.plan({
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      announceAt: body.announceAt,
    });
    return ctx.maintenance.adminView();
  });
  app.delete('/api/maintenance', { preHandler: [authenticated, emptyBody] }, async () => {
    ctx.maintenance.cancel();
    return ctx.maintenance.adminView();
  });
  app.post('/api/maintenance/end', { preHandler: [authenticated, emptyBody] }, async () => {
    ctx.maintenance.endNow();
    return ctx.maintenance.adminView();
  });
}
