/**
 * The owl bazaar (SPEC 9.13): look around, make, change and take back offers, swap. Answers
 * never name a player or a place.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { validWish } from '@posteulen/shared/game/bazaar.ts';
import { Id } from '@posteulen/shared/schemas/common.ts';
import { BazaarAccept, BazaarOffer } from '@posteulen/shared/schemas/bazaar.ts';
import type { Context } from '../context.ts';
import { HttpError, emptyBody, parse } from '../http/errors.ts';
import { accountClientKey } from '../security/ip.ts';
import { requireUser, userCookieSpec, userOf } from '../auth/sessions.ts';
import { OfferGone, bazaarView, pruneOffers, removeOwnOffer, saveOffer, swap } from './service.ts';

type Work = () => void;

function offerIdParam(params: unknown): string {
  return parse(Id, (params as { id?: unknown }).id);
}

export function registerBazaarRoutes(app: FastifyInstance, ctx: Context): void {
  const authenticated = requireUser(ctx, userCookieSpec(ctx.config));

  /** Runs a change in one transaction and its side effects (SSE, push) after the commit. */
  function change<T>(work: (after: (item: Work) => void) => T): T {
    const after: Work[] = [];
    const result = ctx.db.transaction(() => work((item) => after.push(item)));
    for (const item of after) item();
    return result;
  }

  function wishOf(body: {
    wantSpecies: string | null;
    wantSex: 'f' | 'm' | null;
    wantAge: 'adult' | 'chick' | null;
  }) {
    const wish = { species: body.wantSpecies, sex: body.wantSex, age: body.wantAge };
    if (!validWish(wish)) throw new HttpError(400, 'bazaar_wish_invalid');
    return wish;
  }

  /** Costly for the server – v3.3.4 also making, changing and taking up an offer. */
  function limited(request: FastifyRequest, me: string): void {
    if (ctx.limits.expensive.hit(accountClientKey(request, me), ctx.now()) > 0)
      throw new HttpError(429, 'rate_limited');
  }

  // Each visit chooses the offers afresh (SPEC 9.13) – limited like other costly reads.
  app.get('/api/bazaar', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    limited(request, me);
    const now = ctx.now();
    return change((after) => bazaarView(ctx, me, now, after));
  });

  app.post('/api/bazaar/offers', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    limited(request, me);
    const body = parse(BazaarOffer, request.body);
    const wish = wishOf(body);
    const now = ctx.now();
    change(() => saveOffer(ctx, me, { owlId: body.owlId, wish }, now));
    ctx.hub.notify(me, 'owls');
    return { ok: true };
  });

  app.put('/api/bazaar/offers/:id', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    limited(request, me);
    const offerId = offerIdParam(request.params);
    const body = parse(BazaarOffer, request.body);
    const wish = wishOf(body);
    const now = ctx.now();
    change(() => saveOffer(ctx, me, { owlId: body.owlId, wish, offerId }, now));
    ctx.hub.notify(me, 'owls');
    return { ok: true };
  });

  app.delete('/api/bazaar/offers/:id', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    const offerId = offerIdParam(request.params);
    await emptyBody(request);
    change(() => removeOwnOffer(ctx, me, offerId));
    ctx.hub.notify(me, 'owls');
    return { ok: true };
  });

  app.post('/api/bazaar/offers/:id/accept', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    limited(request, me);
    const offerId = offerIdParam(request.params);
    const body = parse(BazaarAccept, request.body);
    const now = ctx.now();
    try {
      const owlId = change((after) => swap(ctx, me, offerId, body.owlId, now, after));
      return { owlId };
    } catch (error) {
      // The stale offer goes in a transaction of its own (the swap's was rolled back).
      if (error instanceof OfferGone)
        change((after) => pruneOffers(ctx, error.partner, now, after));
      throw error;
    }
  });
}
