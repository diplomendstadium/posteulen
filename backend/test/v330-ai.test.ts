/**
 * v3.3.0 "KI-Einstellungen" (SPEC 10.5, 13 item 5): OpenAI and OpenRouter with keys of their
 * own, one active provider, optional fallback, Zero Data Retention, shared daily limits, and
 * existing installations unchanged.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIME } from '@posteulen/shared/constants.ts';
import {
  AiError,
  activeProvider,
  aiFallback,
  completeWith,
  loadAiAccess,
  loadApiKey,
  openAiClient,
  openRouterZdr,
  storeApiKey,
  usedToday,
  type AiCallOptions,
  type AiClient,
  type AiMessage,
} from '../src/bots/ai.ts';
import { FILTER_PROMPT } from '../src/bots/prompts.ts';
import {
  advanceTo,
  borrowOwl,
  panelAgent,
  person,
  testApp,
  type Person,
  type SentPush,
  type TestApp,
} from './auth-helpers.ts';

interface Call {
  key: string;
  model: string;
  options: AiCallOptions | undefined;
  filter: boolean;
}

/** Records every request with its provider; fails for the providers listed in `broken`. */
class FakeAi implements AiClient {
  calls: Call[] = [];
  broken = new Set<string>();
  models: Record<string, string[]> = {
    openai: ['gpt-6-luna', 'gpt-test'],
    openrouter: ['anthropic/claude-x', 'meta/llama-z', 'openai/gpt-mini'],
  };
  zdr = ['anthropic/claude-x', 'openai/gpt-mini'];
  checked: string[] = [];
  async complete(
    key: string,
    model: string,
    messages: readonly AiMessage[],
    _maxTokens: number,
    options?: AiCallOptions,
  ) {
    const provider = options?.provider ?? 'openai';
    const filter = messages[0]?.content === FILTER_PROMPT;
    this.calls.push({ key, model, options, filter });
    if (this.broken.has(provider)) throw new AiError('api error', 503, provider);
    return filter ? (messages[1]?.content ?? '') : `Antwort über ${provider}.`;
  }
  async listModels(key: string, options?: AiCallOptions) {
    const provider = options?.provider ?? 'openai';
    if (key.includes('ungueltig')) throw new AiError('api error', 401, provider);
    return this.models[provider]!;
  }
  async zdrModels() {
    return this.zdr;
  }
  async checkKey(key: string, options?: AiCallOptions) {
    this.checked.push(options?.provider ?? 'openai');
    if (key.includes('ungueltig')) throw new AiError('api error', 401, options?.provider);
  }
}

let app: TestApp & { pushes: SentPush[] };
let ai: FakeAi;
let anna: Person;

beforeEach(async () => {
  ai = new FakeAi();
  app = await testApp({ aiClient: ai });
  anna = await person(app, 'Anna');
});

afterEach(async () => {
  await app.ctx.botReplies.idle();
  await app.close();
});

const OPENAI_KEY = 'sk-proj-openai-geheim-1234567890';
const OPENROUTER_KEY = 'sk-or-v1-openrouter-geheim-1234567890';

function settings(change: Record<string, unknown> = {}) {
  return {
    active: 'openai',
    openaiModel: 'gpt-6-luna',
    openrouterModel: null,
    fallback: false,
    zdr: true,
    dailyLimit: 200,
    botsDailyLimit: 500,
    ...change,
  };
}

/** Anna writes to her Erklärbär; returns once the reply job ran. */
async function askExplainer(text = 'Wie füttere ich meine Eule?'): Promise<void> {
  const bot = app.db.get<{ id: string }>(
    "SELECT id FROM bots WHERE owner_id = ? AND type = 'explainer'",
    anna.id,
  )!;
  const owl = await borrowOwl(anna);
  const sent = await anna.agent.json<{ letters: { arrivesAt: number }[] }>(
    'POST',
    '/api/bot-letters/send',
    { botId: bot.id, owlId: owl, parchment: 'small', text },
  );
  advanceTo(app, sent.body.letters[0]!.arrivesAt + 2 * TIME.HOUR);
  await app.ctx.botReplies.idle();
}

const replies = () => ai.calls.filter((call) => !call.filter);

describe('existing installations (v3.3.0)', () => {
  it('keep OpenAI active with key, model, limits and counters unchanged', async () => {
    // State of a v3.2 installation.
    await storeApiKey(app.ctx, OPENAI_KEY, 1_000);
    app.db.run("INSERT INTO settings (key, value) VALUES ('openai_model', 'gpt-alt')");
    app.db.run("INSERT INTO settings (key, value) VALUES ('ai_daily_limit', '77')");
    app.db.run("INSERT INTO settings (key, value) VALUES ('ai_daily_limit_bots', '88')");
    const before = app.db.all('SELECT * FROM settings ORDER BY key');
    app.db.run(
      "INSERT INTO ai_usage (day, pool, calls) VALUES (strftime('%Y-%m-%d', ? / 1000, 'unixepoch'), 'explainer', 5)",
      app.clock.now,
    );
    expect(activeProvider(app.db)).toBe('openai');
    expect(aiFallback(app.db)).toBe(false);
    expect(openRouterZdr(app.db)).toBe(true);
    const admin = await panelAgent(app);
    expect((await admin.json('GET', '/api/ai')).body).toEqual({
      active: 'openai',
      fallback: false,
      zdr: true,
      providers: {
        openai: { keySince: 1_000, model: 'gpt-alt' },
        openrouter: { keySince: null, model: null },
      },
      dailyLimit: 77,
      usedToday: 5,
      botsDailyLimit: 88,
      botsUsedToday: 0,
    });
    // Reading changes nothing.
    expect(app.db.all('SELECT * FROM settings ORDER BY key')).toEqual(before);
    await askExplainer();
    expect(replies()).toEqual([
      {
        key: OPENAI_KEY,
        model: 'gpt-alt',
        options: { provider: 'openai', zdr: false },
        filter: false,
      },
    ]);
  });
});

describe('keys of both providers', () => {
  it('lie encrypted side by side, each changed and deleted on its own', async () => {
    const admin = await panelAgent(app);
    expect((await admin.json('PUT', '/api/ai/openai/key', { key: OPENAI_KEY })).status).toBe(200);
    expect(
      (await admin.json('PUT', '/api/ai/openrouter/key', { key: OPENROUTER_KEY })).status,
    ).toBe(200);
    const stored = JSON.stringify(app.db.all('SELECT * FROM settings'));
    expect(stored).not.toContain('geheim');
    expect(JSON.stringify((await admin.json('GET', '/api/ai')).body)).not.toContain('geheim');
    expect(await loadApiKey(app.ctx, 'openai')).toBe(OPENAI_KEY);
    expect(await loadApiKey(app.ctx, 'openrouter')).toBe(OPENROUTER_KEY);
    // Each key with its own derived key: the blob of one does not open as the other.
    const blob = app.db.get<{ value: string }>(
      "SELECT value FROM settings WHERE key = 'openrouter_key'",
    )!.value;
    app.db.run("UPDATE settings SET value = ? WHERE key = 'openai_key'", blob);
    expect(await loadApiKey(app.ctx, 'openai')).toBeNull();
    await admin.json('PUT', '/api/ai/openai/key', { key: OPENAI_KEY });
    expect((await admin.json('DELETE', '/api/ai/openrouter/key')).status).toBe(200);
    expect(await loadApiKey(app.ctx, 'openrouter')).toBeNull();
    expect(await loadApiKey(app.ctx, 'openai')).toBe(OPENAI_KEY);
    // Unknown providers and bad bodies are refused.
    expect((await admin.json('PUT', '/api/ai/gemini/key', { key: OPENAI_KEY })).status).toBe(400);
    expect(
      (await admin.json('PUT', '/api/ai/openai/key', { key: OPENAI_KEY, extra: 1 })).status,
    ).toBe(400);
    expect((await admin.json('PUT', '/api/ai/settings', { ...settings(), extra: 1 })).status).toBe(
      400,
    );
    // Not reachable from the app or the bots control centre.
    expect((await anna.agent.json('GET', '/api/ai')).status).toBe(404);
    const bots = await panelAgent(app, 'bots');
    expect((await bots.json('GET', '/api/ai')).status).toBe(404);
  });
});

describe('the active provider', () => {
  it('serves every AI function with its model; OpenRouter with Zero Data Retention', async () => {
    const admin = await panelAgent(app);
    await admin.json('PUT', '/api/ai/openai/key', { key: OPENAI_KEY });
    await admin.json('PUT', '/api/ai/openrouter/key', { key: OPENROUTER_KEY });
    const saved = await admin.json('PUT', '/api/ai/settings', {
      ...settings({ active: 'openrouter', openrouterModel: 'anthropic/claude-x' }),
    });
    expect(saved.body).toEqual({ ok: true, warnings: [] });
    await askExplainer();
    // Filter and reply both over OpenRouter.
    expect(ai.calls.length).toBeGreaterThanOrEqual(2);
    for (const call of ai.calls)
      expect(call).toMatchObject({
        key: OPENROUTER_KEY,
        model: 'anthropic/claude-x',
        options: { provider: 'openrouter', zdr: true },
      });
    expect(usedToday(app.db, app.clock.now)).toBe(ai.calls.length);
  });

  it('without a key or model of its own nothing is called, not even the other one', async () => {
    const admin = await panelAgent(app);
    await admin.json('PUT', '/api/ai/openai/key', { key: OPENAI_KEY });
    await admin.json('PUT', '/api/ai/settings', settings({ active: 'openrouter', fallback: true }));
    await askExplainer();
    expect(ai.calls).toEqual([]);
    const log = app.db.all<{ cause: string }>('SELECT cause FROM error_log');
    expect(JSON.stringify(log)).toContain('Für OpenRouter ist kein Modell gewählt.');
    await admin.json(
      'PUT',
      '/api/ai/settings',
      settings({ active: 'openrouter', openrouterModel: 'anthropic/claude-x', fallback: true }),
    );
    expect(await loadAiAccess(app.ctx)).toBeNull();
  });
});

describe('fallback', () => {
  it('off by default: a failure stays a failure', async () => {
    const admin = await panelAgent(app);
    await admin.json('PUT', '/api/ai/openai/key', { key: OPENAI_KEY });
    await admin.json('PUT', '/api/ai/openrouter/key', { key: OPENROUTER_KEY });
    await admin.json('PUT', '/api/ai/settings', settings({ openrouterModel: 'openai/gpt-mini' }));
    ai.broken.add('openai');
    await askExplainer();
    expect(ai.calls.every((call) => call.options?.provider === 'openai')).toBe(true);
    const log = app.db.all<{ cause: string }>('SELECT cause FROM error_log');
    expect(JSON.stringify(log)).toContain('OpenAI antwortete mit Status 503.');
    expect(JSON.stringify(log)).not.toContain('geheim');
  });

  it('on: the other provider with its own model, once; the quota counts the call once', async () => {
    const admin = await panelAgent(app);
    await admin.json('PUT', '/api/ai/openai/key', { key: OPENAI_KEY });
    await admin.json('PUT', '/api/ai/openrouter/key', { key: OPENROUTER_KEY });
    await admin.json(
      'PUT',
      '/api/ai/settings',
      settings({ openrouterModel: 'openai/gpt-mini', fallback: true }),
    );
    ai.broken.add('openai');
    await askExplainer();
    const providers = ai.calls.map((call) => call.options?.provider);
    // Each call: first OpenAI, then OpenRouter.
    expect(providers.filter((p) => p === 'openai')).toHaveLength(
      providers.filter((p) => p === 'openrouter').length,
    );
    const second = ai.calls.find((call) => call.options?.provider === 'openrouter')!;
    expect(second).toMatchObject({
      key: OPENROUTER_KEY,
      model: 'openai/gpt-mini',
      options: { zdr: true },
    });
    expect(usedToday(app.db, app.clock.now)).toBe(providers.length / 2);
    expect(JSON.stringify(app.db.all('SELECT plaintext FROM letters'))).toContain(
      'Antwort über openrouter.',
    );
  });

  it('both failing: one error, no third try', async () => {
    await storeApiKey(app.ctx, OPENAI_KEY, app.clock.now);
    await storeApiKey(app.ctx, OPENROUTER_KEY, app.clock.now, 'openrouter');
    app.db.run(
      "INSERT INTO settings (key, value) VALUES ('openrouter_model', 'm/x'), ('ai_fallback', '1')",
    );
    ai.broken.add('openai');
    ai.broken.add('openrouter');
    const access = (await loadAiAccess(app.ctx))!;
    await expect(completeWith(ai, access, [], 10)).rejects.toMatchObject({
      provider: 'openrouter',
    });
    expect(ai.calls.map((call) => call.options?.provider)).toEqual(['openai', 'openrouter']);
  });
});

describe('Zero Data Retention', () => {
  it('marks models, warns about incompatible ones and never works around them', async () => {
    const admin = await panelAgent(app);
    await admin.json('PUT', '/api/ai/openrouter/key', { key: OPENROUTER_KEY });
    expect((await admin.json('GET', '/api/ai/openrouter/models')).body).toEqual({
      models: [
        { id: 'anthropic/claude-x', zdr: true },
        { id: 'meta/llama-z', zdr: false },
        { id: 'openai/gpt-mini', zdr: true },
      ],
    });
    const saved = await admin.json(
      'PUT',
      '/api/ai/settings',
      settings({ active: 'openrouter', openrouterModel: 'meta/llama-z' }),
    );
    expect(saved.body).toEqual({ ok: true, warnings: ['ai_model_no_zdr'] });
    expect((await admin.json('POST', '/api/ai/openrouter/test', {})).body).toEqual({
      ok: false,
      code: 'ai_model_no_zdr',
    });
    // The setting stays on; calls go out with zdr – the provider refuses, nothing is relaxed.
    expect(openRouterZdr(app.db)).toBe(true);
    await askExplainer();
    expect(ai.calls.length).toBeGreaterThan(0);
    for (const call of ai.calls)
      expect(call.options).toEqual({ provider: 'openrouter', zdr: true });
    // Turned off by the admin: no warning, calls without the restriction.
    const again = await panelAgent(app);
    const off = await again.json(
      'PUT',
      '/api/ai/settings',
      settings({ active: 'openrouter', openrouterModel: 'meta/llama-z', zdr: false }),
    );
    expect(off.body).toEqual({ ok: true, warnings: [] });
    expect((await again.json('POST', '/api/ai/openrouter/test', {})).body).toEqual({ ok: true });
    expect((await loadAiAccess(app.ctx))!.routes[0].zdr).toBe(false);
  });

  it('connection test per provider: key check, unknown model, invalid key', async () => {
    const admin = await panelAgent(app);
    expect((await admin.json('POST', '/api/ai/openrouter/test', {})).body).toEqual({
      ok: false,
      code: 'ai_no_key',
    });
    await admin.json('PUT', '/api/ai/openrouter/key', { key: OPENROUTER_KEY });
    expect((await admin.json('POST', '/api/ai/openrouter/test', {})).body).toEqual({
      ok: false,
      code: 'ai_no_model',
    });
    await admin.json('PUT', '/api/ai/settings', settings({ openrouterModel: 'gibt/es-nicht' }));
    expect((await admin.json('POST', '/api/ai/openrouter/test', {})).body).toEqual({
      ok: false,
      code: 'ai_model_unknown',
    });
    await admin.json('PUT', '/api/ai/settings', settings({ openrouterModel: 'openai/gpt-mini' }));
    expect((await admin.json('POST', '/api/ai/openrouter/test', {})).body).toEqual({ ok: true });
    expect(ai.checked).toContain('openrouter');
    await admin.json('PUT', '/api/ai/openrouter/key', { key: 'sk-or-v1-ungueltig-000000000000' });
    expect((await admin.json('POST', '/api/ai/openrouter/test', {})).body).toEqual({
      ok: false,
      code: 'ai_key_invalid',
    });
    // The model list reports failures as a code, not as an HTTP error.
    expect((await admin.json('GET', '/api/ai/openrouter/models')).body).toEqual({
      models: null,
      code: 'ai_key_invalid',
    });
    expect((await admin.json('GET', '/api/ai/openai/models')).body).toEqual({
      models: null,
      code: 'ai_no_key',
    });
    // The test spends nothing.
    expect(ai.calls).toEqual([]);
    expect(usedToday(app.db, app.clock.now)).toBe(0);
  });
});

describe('OpenRouter client', () => {
  it('fixed URL, no redirects, no identifying headers, max_completion_tokens, provider.zdr', async () => {
    const original = globalThis.fetch;
    const seen: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      if (url.endsWith('/models'))
        return new Response(JSON.stringify({ data: [{ id: 'z/b' }, { id: 'a/a' }] }));
      if (url.endsWith('/endpoints/zdr'))
        return new Response(
          JSON.stringify({ data: [{ model_id: 'a/a' }, { model_id: 'a/a' }, { model_id: 7 }] }),
        );
      if (url.endsWith('/key')) return new Response(JSON.stringify({ data: { label: 'x' } }));
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Hallo!' } }] }));
    }) as typeof fetch;
    try {
      const messages = [{ role: 'user' as const, content: 'Hi' }];
      expect(
        await openAiClient.complete('sk-or-x', 'a/a', messages, 400, {
          provider: 'openrouter',
          zdr: true,
        }),
      ).toBe('Hallo!');
      await openAiClient.complete('sk-or-x', 'a/a', messages, 400, {
        provider: 'openrouter',
        zdr: false,
      });
      expect(await openAiClient.listModels('sk-or-x', { provider: 'openrouter' })).toEqual([
        'a/a',
        'z/b',
      ]);
      expect(await openAiClient.zdrModels!('sk-or-x')).toEqual(['a/a']);
      await openAiClient.checkKey!('sk-or-x', { provider: 'openrouter' });
    } finally {
      globalThis.fetch = original;
    }
    expect(seen.map((s) => s.url)).toEqual([
      'https://openrouter.ai/api/v1/chat/completions',
      'https://openrouter.ai/api/v1/chat/completions',
      'https://openrouter.ai/api/v1/models',
      'https://openrouter.ai/api/v1/endpoints/zdr',
      'https://openrouter.ai/api/v1/key',
    ]);
    for (const { init } of seen) {
      expect(init.redirect).toBe('error');
      const headers = Object.keys(init.headers as Record<string, string>).map((h) =>
        h.toLowerCase(),
      );
      expect(headers.every((h) => h === 'authorization' || h === 'content-type')).toBe(true);
    }
    expect(JSON.parse(String(seen[0]!.init.body))).toEqual({
      model: 'a/a',
      messages: [{ role: 'user', content: 'Hi' }],
      max_completion_tokens: 400,
      provider: { zdr: true },
    });
    expect(JSON.parse(String(seen[1]!.init.body))).not.toHaveProperty('provider');
  });

  it('errors name the provider and never the key', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => new Response('{}', { status: 404 })) as typeof fetch;
    try {
      const failure = await openAiClient
        .complete('sk-or-geheim', 'm/x', [], 1, { provider: 'openrouter' })
        .catch((error: unknown) => error);
      expect(failure).toMatchObject({ status: 404, provider: 'openrouter' });
      expect(JSON.stringify(failure)).not.toContain('geheim');
    } finally {
      globalThis.fetch = original;
    }
  });
});
