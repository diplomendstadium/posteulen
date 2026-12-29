/**
 * v3.1.0: letter drafts (SPEC 8.4) – one per account and conversation. The browser encrypts a
 * draft with the vault key before it comes here; the server keeps only the opaque blob and when
 * it was saved, replaces it with every new draft and forgets it when the letter is sent (v3.3.4:
 * in the same transaction), when the chat is deleted or with the account.
 */
import * as v from 'valibot';
import type { FastifyInstance } from 'fastify';
import { DRAFT } from '@posteulen/shared/constants.ts';
import { Id } from '@posteulen/shared/schemas/common.ts';
import type { Context } from '../context.ts';
import { HttpError, emptyBody, parse } from '../http/errors.ts';
import { requireUser, userCookieSpec, userOf } from '../auth/sessions.ts';
import { accountClientKey } from '../security/ip.ts';
import { requireStorage } from '../ops/storage.ts';
import { findContact } from '../contacts/model.ts';
import { playerBot } from '../bots/registry.ts';

const DraftBody = v.strictObject({
  blob: v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]+$/), v.maxLength(DRAFT.MAX_BLOB_CHARS)),
});

/** Gone with the conversation (inside the caller's transaction). */
export function deleteDraft(ctx: Context, ownerId: string, peerId: string): void {
  ctx.db.run('DELETE FROM letter_drafts WHERE owner_id = ? AND peer_id = ?', ownerId, peerId);
}

export function registerDraftRoutes(app: FastifyInstance, ctx: Context): void {
  const authenticated = requireUser(ctx, userCookieSpec(ctx.config));
  const peerOf = (params: unknown): string => parse(Id, (params as { peer?: unknown }).peer);

  app.get('/api/drafts/:peer', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    const row = ctx.db.get<{ blob: string; updated_at: number }>(
      'SELECT blob, updated_at FROM letter_drafts WHERE owner_id = ? AND peer_id = ?',
      me,
      peerOf(request.params),
    );
    return { draft: row ? { blob: row.blob, savedAt: row.updated_at } : null };
  });

  // A full long letter (15 000 characters, up to 4 bytes each) is larger than the usual 64 KiB.
  app.put(
    '/api/drafts/:peer',
    { preHandler: authenticated, bodyLimit: DRAFT.MAX_BLOB_CHARS + 1024 },
    async (request) => {
      const me = userOf(request).id;
      const peer = peerOf(request.params);
      const body = parse(DraftBody, request.body);
      const now = ctx.now();
      if (ctx.limits.expensive.hit(accountClientKey(request, me), now) > 0)
        throw new HttpError(429, 'rate_limited');
      // Only for someone one can write to (a contact or a bot) or an existing conversation: the
      // table cannot be filled with drafts for arbitrary IDs.
      const known =
        findContact(ctx.db, me, peer) !== undefined ||
        playerBot(ctx, me, peer) !== undefined ||
        ctx.db.get('SELECT 1 FROM chats WHERE owner_id = ? AND peer_id = ?', me, peer) !==
          undefined;
      if (!known) throw new HttpError(404, 'not_found');
      requireStorage(ctx, now);
      ctx.db.run(
        `INSERT INTO letter_drafts (owner_id, peer_id, blob, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (owner_id, peer_id) DO UPDATE SET blob = excluded.blob, updated_at = excluded.updated_at`,
        me,
        peer,
        body.blob,
        now,
      );
      return { savedAt: now };
    },
  );

  app.delete('/api/drafts/:peer', { preHandler: [authenticated, emptyBody] }, async (request) => {
    deleteDraft(ctx, userOf(request).id, peerOf(request.params));
    return { ok: true };
  });
}
