/**
 * Admin functions of stage 4 (SPEC 13 items 1, 2, 4, 6): statistics from counters only,
 * inactivity deletion period, broadcast messages. No user list, no access to letters.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ACCOUNT, BROADCAST, TIME } from '@posteulen/shared/constants.ts';
import { SPECIES } from '@posteulen/shared/species.ts';
import {
  BannerCreate,
  Broadcast,
  InactivityUpdate,
  AiProviderName,
  AiSettings,
  OpenAiKey,
} from '@posteulen/shared/schemas/auth.ts';
import { HttpError, emptyBody } from '../http/errors.ts';
import {
  activeProvider,
  aiDailyLimit,
  aiFallback,
  deleteApiKey,
  keySince,
  loadApiKey,
  openRouterZdr,
  providerModel,
  setActiveProvider,
  setAiDailyLimit,
  setAiFallback,
  setOpenRouterZdr,
  setProviderModel,
  storeApiKey,
  usedToday,
  type AiProvider,
} from '../bots/ai.ts';
import type { Context } from '../context.ts';
import { parse } from '../http/errors.ts';
import { randomId, utcDay } from '../security/ids.ts';
import { Id } from '@posteulen/shared/schemas/common.ts';
import { sanitizeLetterText } from '@posteulen/shared/text-rules.ts';
import { addSystemMessage } from '../messages/system.ts';
import { getInactivityDays, setInactivityDays } from './settings.ts';

/** v0.8.2: a banner runs for at most 90 days. */
const BANNER_MAX_DAYS = 90;

export function adminStats(ctx: Context, now: number) {
  const count = (sql: string, ...params: (string | number)[]): number =>
    ctx.db.get<{ n: number | null }>(sql, ...params)?.n ?? 0;
  return {
    accounts: {
      created: count("SELECT value AS n FROM stats_counters WHERE key = 'accounts_created_total'"),
      current: count('SELECT COUNT(*) AS n FROM users'),
      // v1.1: of the current accounts, those created through the onion service.
      viaOnion: count('SELECT COUNT(*) AS n FROM users WHERE via_onion = 1'),
      active30: count(
        'SELECT COUNT(*) AS n FROM users WHERE last_active_date >= ?',
        utcDay(now - ACCOUNT.ADMIN_ACTIVE_WINDOW_DAYS * TIME.DAY),
      ),
    },
    letters: {
      total: count('SELECT SUM(human_letters) AS n FROM stats_daily'),
      last7: count(
        'SELECT SUM(human_letters) AS n FROM stats_daily WHERE day > ?',
        utcDay(now - 7 * TIME.DAY),
      ),
    },
    owls: owlsBySpecies(ctx),
  };
}

/**
 * v0.9: owls currently owned by players, per species (SPEC 13 item 1). Only own owls
 * (`kind = 'own'`, chicks included and shown separately): no loan owls, no bot owls. Every species
 * appears, also with 0, in the order of the species list; a numbers-only view without owners.
 */
export function owlsBySpecies(ctx: Context): { species: string; count: number; chicks: number }[] {
  const rows = ctx.db.all<{ species: string; n: number; chicks: number }>(
    `SELECT species, COUNT(*) AS n, SUM(is_chick) AS chicks
       FROM owls WHERE kind = 'own' GROUP BY species`,
  );
  const counts = new Map(rows.map((row) => [row.species, row]));
  const known = SPECIES.map((species) => species.id);
  const unknown = rows.map((row) => row.species).filter((id) => !known.includes(id));
  return [...known, ...unknown.sort()].map((id) => ({
    species: id,
    count: counts.get(id)?.n ?? 0,
    chicks: counts.get(id)?.chicks ?? 0,
  }));
}

/**
 * v1.2.4: the history of broadcasts keeps an entry for 180 days (SPEC 13 item 6); the messages
 * in the system chats follow the retention of the accounts.
 */
export function pruneBroadcasts(ctx: Context, now: number): void {
  ctx.db.run(
    'DELETE FROM broadcasts WHERE created_at < ?',
    now - BROADCAST.HISTORY_DAYS * TIME.DAY,
  );
}

/** A message in the system chat of every account, with push (SPEC 13 item 6). */
export function sendBroadcast(ctx: Context, text: string, now: number): number {
  const after: (() => void)[] = [];
  const recipients = ctx.db.transaction(() => {
    ctx.db.run('INSERT INTO broadcasts (created_at, text) VALUES (?, ?)', now, text);
    const users = ctx.db.all<{ id: string }>("SELECT id FROM users WHERE state != 'deleting'");
    for (const user of users) {
      addSystemMessage(ctx, user.id, 'broadcast', { text }, now, (work) => after.push(work));
      ctx.push.notify(user.id, 'broadcast', null, now, (work) => after.push(work));
    }
    return users.length;
  });
  for (const work of after) work();
  return recipients;
}

export function registerAdminOperations(
  app: FastifyInstance,
  ctx: Context,
  authenticated: (request: FastifyRequest) => Promise<void>,
): void {
  app.get('/api/stats', { preHandler: authenticated }, async () => adminStats(ctx, ctx.now()));

  app.get('/api/settings/inactivity', { preHandler: authenticated }, async () => ({
    days: getInactivityDays(ctx.db),
    minimum: ACCOUNT.AUTO_DELETE_MIN_DAYS,
  }));

  app.put('/api/settings/inactivity', { preHandler: authenticated }, async (request) => {
    const body = parse(InactivityUpdate, request.body);
    setInactivityDays(ctx.db, body.days);
    return { days: body.days };
  });

  app.get('/api/broadcasts', { preHandler: authenticated }, async () => {
    pruneBroadcasts(ctx, ctx.now());
    return {
      broadcasts: ctx.db
        .all<{ id: number; created_at: number; text: string }>(
          'SELECT id, created_at, text FROM broadcasts ORDER BY created_at DESC LIMIT 50',
        )
        .map((row) => ({ id: row.id, createdAt: row.created_at, text: row.text })),
    };
  });

  app.post('/api/broadcasts', { preHandler: authenticated }, async (request) => {
    const body = parse(Broadcast, request.body);
    return { recipients: sendBroadcast(ctx, body.text, ctx.now()) };
  });

  // ── v0.8.2: timed banners for all accounts (SPEC 13 item 11) ──
  app.get('/api/banners', { preHandler: authenticated }, async () => ({
    banners: ctx.db
      .all<{
        id: string;
        text_de: string;
        text_en: string;
        starts_at: number;
        ends_at: number;
      }>('SELECT id, text_de, text_en, starts_at, ends_at FROM banners ORDER BY starts_at DESC')
      .map((row) => ({
        id: row.id,
        textDe: row.text_de,
        textEn: row.text_en,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
      })),
  }));

  app.post('/api/banners', { preHandler: authenticated }, async (request) => {
    const body = parse(BannerCreate, request.body);
    const now = ctx.now();
    const textDe = body.textDe.trim();
    const textEn = body.textEn.trim();
    for (const text of [textDe, textEn]) {
      if (text !== '' && sanitizeLetterText(text).text !== text.normalize('NFC'))
        throw new HttpError(400, 'banner_invalid');
    }
    if (textDe === '') throw new HttpError(400, 'banner_invalid');
    const startsAt = Math.max(body.startsAt, now);
    if (body.endsAt <= startsAt || body.endsAt - startsAt > BANNER_MAX_DAYS * TIME.DAY)
      throw new HttpError(400, 'banner_period');
    const id = randomId();
    ctx.db.run(
      'INSERT INTO banners (id, text_de, text_en, starts_at, ends_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      id,
      textDe,
      textEn,
      startsAt,
      body.endsAt,
      now,
    );
    ctx.hub.notifyAll('banners');
    return { id };
  });

  app.delete('/api/banners/:id', { preHandler: [authenticated, emptyBody] }, async (request) => {
    const id = parse(Id, (request.params as { id?: unknown }).id);
    if (ctx.db.run('DELETE FROM banners WHERE id = ?', id).changes !== 1)
      throw new HttpError(404, 'not_found');
    ctx.hub.notifyAll('banners');
    return { ok: true };
  });

  // ── KI-Einstellungen (SPEC 13 item 5; v3.3.0 OpenAI and OpenRouter): keys are never shown
  // again, only "hinterlegt seit" ──
  const providerOf = (request: FastifyRequest): AiProvider =>
    parse(AiProviderName, (request.params as { provider?: unknown }).provider);

  /** The ZDR list of OpenRouter, kept 10 minutes (about a megabyte; only for the admin panel). */
  let zdrList: { at: number; ids: ReadonlySet<string> } | null = null;
  async function zdrIds(key: string): Promise<ReadonlySet<string> | null> {
    const now = ctx.now();
    if (zdrList && now - zdrList.at < 10 * TIME.MINUTE) return zdrList.ids;
    if (!ctx.ai.zdrModels) return null;
    zdrList = { at: now, ids: new Set(await ctx.ai.zdrModels(key)) };
    return zdrList.ids;
  }

  const providerInfo = (provider: AiProvider) => ({
    keySince: keySince(ctx.db, provider),
    model: setting(provider),
  });
  const setting = (provider: AiProvider): string | null => providerModel(ctx.db, provider);

  app.get('/api/ai', { preHandler: authenticated }, async () => {
    const now = ctx.now();
    return {
      active: activeProvider(ctx.db),
      fallback: aiFallback(ctx.db),
      zdr: openRouterZdr(ctx.db),
      providers: { openai: providerInfo('openai'), openrouter: providerInfo('openrouter') },
      dailyLimit: aiDailyLimit(ctx.db),
      usedToday: usedToday(ctx.db, now),
      // v0.8: own quota for the bots of the control centre.
      botsDailyLimit: aiDailyLimit(ctx.db, 'bots'),
      botsUsedToday: usedToday(ctx.db, now, 'bots'),
    };
  });

  app.put('/api/ai/:provider/key', { preHandler: authenticated }, async (request) => {
    const provider = providerOf(request);
    const body = parse(OpenAiKey, request.body);
    await storeApiKey(ctx, body.key, ctx.now(), provider);
    // Replies that waited for a key are tried at once.
    ctx.db.run('UPDATE bot_jobs SET due_at = ? WHERE attempts > 0', ctx.now());
    ctx.botReplies.kick();
    ctx.centralBots.kick();
    return { keySince: keySince(ctx.db, provider) };
  });

  app.delete(
    '/api/ai/:provider/key',
    { preHandler: [authenticated, emptyBody] },
    async (request) => {
      deleteApiKey(ctx.db, providerOf(request));
      return { ok: true };
    },
  );

  app.put('/api/ai/settings', { preHandler: authenticated }, async (request) => {
    const body = parse(AiSettings, request.body);
    ctx.db.transaction(() => {
      setActiveProvider(ctx.db, body.active);
      if (body.openaiModel !== null) setProviderModel(ctx.db, 'openai', body.openaiModel);
      if (body.openrouterModel !== null)
        setProviderModel(ctx.db, 'openrouter', body.openrouterModel);
      setAiFallback(ctx.db, body.fallback);
      setOpenRouterZdr(ctx.db, body.zdr);
      setAiDailyLimit(ctx.db, body.dailyLimit);
      setAiDailyLimit(ctx.db, body.botsDailyLimit, 'bots');
    });
    // A model of OpenRouter without an endpoint free of data retention: said plainly, never
    // worked around (the calls then fail until the admin chooses another model).
    const warnings: string[] = [];
    const model = providerModel(ctx.db, 'openrouter');
    const key = model && body.zdr ? await loadApiKey(ctx, 'openrouter') : null;
    if (model && key) {
      try {
        const ids = await zdrIds(key);
        if (ids && !ids.has(model)) warnings.push('ai_model_no_zdr');
      } catch {
        // Unknown now – the connection test tells it later.
      }
    }
    ctx.botReplies.kick();
    ctx.centralBots.kick();
    return { ok: true, warnings };
  });

  /**
   * Model list from the provider; the admin may still type a model by hand. A failure is an
   * answer with a code (the panel loads the list by itself and shows the reason).
   */
  app.get('/api/ai/:provider/models', { preHandler: authenticated }, async (request) => {
    const provider = providerOf(request);
    const key = await loadApiKey(ctx, provider);
    if (!key) return { models: null, code: 'ai_no_key' };
    try {
      const models = await ctx.ai.listModels(key, { provider });
      const zdr = provider === 'openrouter' ? await zdrIds(key).catch(() => null) : null;
      return {
        models: models.map((id) => ({ id, zdr: zdr ? zdr.has(id) : null })),
      };
    } catch (error) {
      return {
        models: null,
        code: (error as { status?: number | null }).status === 401 ? 'ai_key_invalid' : 'ai_failed',
      };
    }
  });

  /**
   * "Verbindung testen": the key is valid, the model exists and – OpenRouter with Zero Data
   * Retention – can be reached without data retention. Nothing is generated (costs nothing,
   * counts nothing).
   */
  app.post(
    '/api/ai/:provider/test',
    { preHandler: [authenticated, emptyBody] },
    async (request) => {
      const provider = providerOf(request);
      const key = await loadApiKey(ctx, provider);
      if (!key) return { ok: false, code: 'ai_no_key' };
      const model = providerModel(ctx.db, provider);
      if (!model) return { ok: false, code: 'ai_no_model' };
      try {
        await ctx.ai.checkKey?.(key, { provider });
        const models = await ctx.ai.listModels(key, { provider });
        if (!models.includes(model)) return { ok: false, code: 'ai_model_unknown' };
        if (provider === 'openrouter' && openRouterZdr(ctx.db)) {
          const ids = await zdrIds(key);
          if (ids && !ids.has(model)) return { ok: false, code: 'ai_model_no_zdr' };
        }
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          code:
            (error as { status?: number | null }).status === 401 ? 'ai_key_invalid' : 'ai_failed',
        };
      }
    },
  );
}
