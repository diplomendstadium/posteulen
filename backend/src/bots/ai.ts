/**
 * The AI connection (SPEC 10.5, D-20; v3.3.0 "KI-Einstellungen"): OpenAI or OpenRouter, plain
 * `fetch` to a fixed base URL each, TLS checked by Node, timeout, no redirects. OpenAI with
 * `store: false`; OpenRouter with Zero Data Retention (`provider.zdr`) unless the admin turned it
 * off – never turned off by itself. Both API keys lie encrypted (XChaCha20-Poly1305) in the
 * database, each with a key of its own derived from the secrets file; they are decrypted only
 * for a call, never logged and never sent to a browser. One provider is active with one model
 * for every AI function; if the admin wants it, a failed call is tried once with the other
 * provider and its stored model.
 */
import { BOTS } from '@posteulen/shared/constants.ts';
import { SERVER_CONTEXTS } from '@posteulen/shared/crypto/contexts.ts';
import { fromBase64Url, toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { sodium } from '@posteulen/shared/crypto/sodium.ts';
import type { Context } from '../context.ts';
import type { Database } from '../db/database.ts';
import { deriveServerKey } from '../secrets.ts';
import { utcDay } from '../security/ids.ts';

export const OPENAI_BASE_URL = 'https://api.openai.com/v1';
/** v3.3.0 */
export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const TIMEOUT_MS = 60_000;
const DEFAULT_MODEL = 'gpt-6-luna';

export type AiProvider = 'openai' | 'openrouter';
export const AI_PROVIDERS: readonly AiProvider[] = ['openai', 'openrouter'];
/** Names for the error log and the admin panel. */
export const PROVIDER_NAMES: Record<AiProvider, string> = {
  openai: 'OpenAI',
  openrouter: 'OpenRouter',
};

export interface AiMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
}

/** v3.3.0: which provider a call goes to (missing: OpenAI, as before). */
export interface AiCallOptions {
  readonly provider?: AiProvider;
  /** OpenRouter only: Zero Data Retention (default on). */
  readonly zdr?: boolean;
}

export interface AiClient {
  complete(
    key: string,
    model: string,
    messages: readonly AiMessage[],
    maxTokens: number,
    options?: AiCallOptions,
  ): Promise<string>;
  listModels(key: string, options?: AiCallOptions): Promise<string[]>;
  /** v3.3.0: OpenRouter – the models with at least one endpoint without data retention. */
  zdrModels?(key: string): Promise<string[]>;
  /** v3.3.0: OpenRouter – is the key valid (costs nothing)? Throws `AiError` otherwise. */
  checkKey?(key: string, options?: AiCallOptions): Promise<void>;
}

export class AiError extends Error {
  readonly status: number | null;
  /** v3.3.0: the provider that failed (for the error log). */
  readonly provider: AiProvider;
  constructor(message: string, status: number | null, provider: AiProvider = 'openai') {
    super(message);
    this.status = status;
    this.provider = provider;
  }
}

async function call(
  provider: AiProvider,
  key: string,
  path: string,
  init: RequestInit,
): Promise<unknown> {
  const base = provider === 'openrouter' ? OPENROUTER_BASE_URL : OPENAI_BASE_URL;
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      redirect: 'error',
      // No referrer, no title: OpenRouter does not learn which instance calls it.
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        authorization: `Bearer ${key}`,
        ...(init.body ? { 'content-type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new AiError('connection failed', null, provider);
  }
  if (!response.ok) throw new AiError('api error', response.status, provider);
  try {
    return await response.json();
  } catch {
    throw new AiError('bad answer', null, provider);
  }
}

function ids(body: unknown, field: 'id' | 'model_id'): string[] {
  const data = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  const found = new Set<string>();
  for (const item of data) {
    const id = (item as Record<string, unknown> | null)?.[field];
    if (typeof id === 'string' && id.length <= 200) found.add(id);
  }
  return [...found].sort();
}

export const openAiClient: AiClient = {
  async complete(key, model, messages, maxTokens, options = {}) {
    const provider = options.provider ?? 'openai';
    const body = (await call(provider, key, '/chat/completions', {
      method: 'POST',
      body: JSON.stringify(
        provider === 'openrouter'
          ? {
              model,
              messages,
              max_completion_tokens: maxTokens,
              // v3.3.0: only endpoints that keep nothing (SPEC 10.5) – never relaxed by itself.
              ...(options.zdr === false ? {} : { provider: { zdr: true } }),
            }
          : {
              model,
              messages,
              max_completion_tokens: maxTokens,
              // Do not keep the conversation at the provider (SPEC 10.5).
              store: false,
            },
      ),
    })) as { choices?: { message?: { content?: unknown } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || content.trim() === '')
      throw new AiError('empty answer', null, provider);
    return content;
  },
  async listModels(key, options = {}) {
    const provider = options.provider ?? 'openai';
    return ids(await call(provider, key, '/models', { method: 'GET' }), 'id');
  },
  async zdrModels(key) {
    return ids(await call('openrouter', key, '/endpoints/zdr', { method: 'GET' }), 'model_id');
  },
  async checkKey(key, options = {}) {
    const provider = options.provider ?? 'openai';
    if (provider === 'openrouter') await call(provider, key, '/key', { method: 'GET' });
    else await call(provider, key, '/models', { method: 'GET' });
  },
};

// ── Settings (SPEC 13 item 5) ──────────────────────────────────────────────────────────────

function setting(db: Database, key: string): string | undefined {
  return db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', key)?.value;
}

function putSetting(db: Database, key: string, value: string): void {
  db.run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

// Settings of OpenAI keep their names from before v3.3.0 (existing installations change nothing).
const KEY_SETTING: Record<AiProvider, string> = {
  openai: 'openai_key',
  openrouter: 'openrouter_key',
};
const MODEL_SETTING: Record<AiProvider, string> = {
  openai: 'openai_model',
  openrouter: 'openrouter_model',
};
const KEY_CONTEXT = {
  openai: SERVER_CONTEXTS.OPENAI_KEY,
  openrouter: SERVER_CONTEXTS.OPENROUTER_KEY,
} as const;
const KEY_LABEL: Record<AiProvider, string> = {
  openai: 'PostEulen/openai-key',
  openrouter: 'PostEulen/openrouter-key',
};

async function keyCipher(ctx: Context, provider: AiProvider): Promise<Uint8Array> {
  return deriveServerKey(ctx.secrets, KEY_CONTEXT[provider]);
}

export async function storeApiKey(
  ctx: Context,
  apiKey: string,
  now: number,
  provider: AiProvider = 'openai',
): Promise<void> {
  const s = await sodium();
  const nonce = s.randombytes_buf(s.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES);
  const sealed = s.crypto_aead_xchacha20poly1305_ietf_encrypt(
    new TextEncoder().encode(apiKey),
    new TextEncoder().encode(KEY_LABEL[provider]),
    null,
    nonce,
    await keyCipher(ctx, provider),
  );
  const blob = new Uint8Array(nonce.length + sealed.length);
  blob.set(nonce);
  blob.set(sealed, nonce.length);
  putSetting(ctx.db, KEY_SETTING[provider], toBase64Url(blob));
  putSetting(ctx.db, `${KEY_SETTING[provider]}_since`, String(now));
}

export function deleteApiKey(db: Database, provider: AiProvider = 'openai'): void {
  db.run(
    'DELETE FROM settings WHERE key IN (?, ?)',
    KEY_SETTING[provider],
    `${KEY_SETTING[provider]}_since`,
  );
}

/** The decrypted key of a provider, only for the moment of a call. */
export async function loadApiKey(
  ctx: Context,
  provider: AiProvider = 'openai',
): Promise<string | null> {
  const stored = setting(ctx.db, KEY_SETTING[provider]);
  if (!stored) return null;
  const s = await sodium();
  const nonceBytes = s.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES;
  try {
    const blob = fromBase64Url(stored);
    const plain = s.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      blob.subarray(nonceBytes),
      new TextEncoder().encode(KEY_LABEL[provider]),
      blob.subarray(0, nonceBytes),
      await keyCipher(ctx, provider),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

export function keySince(db: Database, provider: AiProvider = 'openai'): number | null {
  const value = setting(db, `${KEY_SETTING[provider]}_since`);
  return value === undefined ? null : Number(value);
}

/** The stored model of a provider (OpenAI: the default model of before; OpenRouter: none). */
export function providerModel(db: Database, provider: AiProvider): string | null {
  return setting(db, MODEL_SETTING[provider]) ?? (provider === 'openai' ? DEFAULT_MODEL : null);
}

export function setProviderModel(db: Database, provider: AiProvider, model: string): void {
  putSetting(db, MODEL_SETTING[provider], model);
}

/** v3.3.0: the active provider – OpenAI unless the admin chose OpenRouter. */
export function activeProvider(db: Database): AiProvider {
  return setting(db, 'ai_provider') === 'openrouter' ? 'openrouter' : 'openai';
}

export function setActiveProvider(db: Database, provider: AiProvider): void {
  putSetting(db, 'ai_provider', provider);
}

/** v3.3.0: try the other provider once when a call fails (default off). */
export function aiFallback(db: Database): boolean {
  return setting(db, 'ai_fallback') === '1';
}

export function setAiFallback(db: Database, on: boolean): void {
  putSetting(db, 'ai_fallback', on ? '1' : '0');
}

/** v3.3.0: OpenRouter only with Zero Data Retention (default on). */
export function openRouterZdr(db: Database): boolean {
  return setting(db, 'openrouter_zdr') !== '0';
}

export function setOpenRouterZdr(db: Database, on: boolean): void {
  putSetting(db, 'openrouter_zdr', on ? '1' : '0');
}

/** The model of the active provider (what the AI functions use). */
export function aiModel(db: Database): string {
  return providerModel(db, activeProvider(db)) ?? '';
}

/** v3.3.0: one way to the AI – provider, decrypted key, model. */
export interface AiRoute {
  readonly provider: AiProvider;
  readonly key: string;
  readonly model: string;
  readonly zdr: boolean;
}

/**
 * v3.3.0: how the AI functions reach the AI right now: the active provider first, the other one
 * after it if the admin allows the fallback and it has a key and a model. Null if the active
 * provider has no (valid) key or no model – then nothing is called, not even the fallback (the
 * admin chose the active provider on purpose).
 */
export interface AiAccess {
  readonly routes: readonly [AiRoute, ...AiRoute[]];
}

async function routeOf(ctx: Context, provider: AiProvider): Promise<AiRoute | null> {
  const model = providerModel(ctx.db, provider);
  if (!model) return null;
  const key = await loadApiKey(ctx, provider);
  if (!key) return null;
  return { provider, key, model, zdr: provider === 'openrouter' ? openRouterZdr(ctx.db) : false };
}

export async function loadAiAccess(ctx: Context): Promise<AiAccess | null> {
  const active = activeProvider(ctx.db);
  const first = await routeOf(ctx, active);
  if (!first) return null;
  if (!aiFallback(ctx.db)) return { routes: [first] };
  const other = await routeOf(ctx, active === 'openai' ? 'openrouter' : 'openai');
  return { routes: other ? [first, other] : [first] };
}

/** Readable note for the error log when the active provider cannot be used at all. */
export function noAccessText(db: Database): string {
  const provider = activeProvider(db);
  return providerModel(db, provider) === null
    ? `Für ${PROVIDER_NAMES[provider]} ist kein Modell gewählt.`
    : `Es ist kein (gültiger) ${PROVIDER_NAMES[provider]}-Key hinterlegt.`;
}

/**
 * v3.3.0: one completion over the routes – the active provider, and only if it fails the other
 * one (once). The daily quota counts the call once (the caller reserved it). The error of the
 * last try is thrown.
 */
export async function completeWith(
  client: AiClient,
  access: AiAccess,
  messages: readonly AiMessage[],
  maxTokens: number,
): Promise<string> {
  let failure: unknown = null;
  for (const route of access.routes) {
    try {
      return await client.complete(route.key, route.model, messages, maxTokens, {
        provider: route.provider,
        zdr: route.zdr,
      });
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

/** v0.8: two quotas – the Erklärbär has its own, all control-centre bots share one. */
export type AiPool = 'explainer' | 'bots';

const LIMIT_SETTING: Record<AiPool, string> = {
  explainer: 'ai_daily_limit',
  bots: 'ai_daily_limit_bots',
};

export function aiDailyLimit(db: Database, pool: AiPool = 'explainer'): number {
  const value = Number(setting(db, LIMIT_SETTING[pool]));
  const fallback =
    pool === 'explainer' ? BOTS.AI_DAILY_LIMIT_DEFAULT : BOTS.CENTRAL_AI_DAILY_LIMIT_DEFAULT;
  return Number.isInteger(value) && value >= 0 && setting(db, LIMIT_SETTING[pool]) !== undefined
    ? value
    : fallback;
}

export function setAiDailyLimit(db: Database, limit: number, pool: AiPool = 'explainer'): void {
  putSetting(db, LIMIT_SETTING[pool], String(limit));
}

export function usedToday(db: Database, now: number, pool: AiPool = 'explainer'): number {
  return (
    db.get<{ calls: number }>(
      'SELECT calls FROM ai_usage WHERE day = ? AND pool = ?',
      utcDay(now),
      pool,
    )?.calls ?? 0
  );
}

/** Reserves one call of today's budget of the pool; false if it is used up (SPEC 10.5). */
export function reserveCall(db: Database, now: number, pool: AiPool = 'explainer'): boolean {
  if (usedToday(db, now, pool) >= aiDailyLimit(db, pool)) return false;
  db.run(
    `INSERT INTO ai_usage (day, pool, calls) VALUES (?, ?, 1)
     ON CONFLICT (day, pool) DO UPDATE SET calls = calls + 1`,
    utcDay(now),
    pool,
  );
  return true;
}
