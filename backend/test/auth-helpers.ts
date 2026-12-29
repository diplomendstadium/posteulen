import path from 'node:path';
import { cargoCovers, cargoOf } from '@posteulen/shared/game/owls.ts';
import type { Cargo } from '@posteulen/shared/species.ts';
import { solveChallenge, type Challenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import {
  createAccountKeys,
  unlockAccount,
  type KeyPackage,
} from '@posteulen/shared/crypto/keypackage.ts';
import { fromBase64Url, toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { CLIENT_VERSION_HEADER } from '@posteulen/shared/security/headers.ts';
import { VERSION } from '@posteulen/shared/version.ts';
import * as client from '@posteulen/shared/crypto/opaque-client.ts';
import { createApp, type App } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createSecretsFileIfMissing } from '../src/secrets.ts';
import { setRegistrationMode } from '../src/admin/settings.ts';
import { setInitialAdminPassword } from '../src/admin/admin-auth.ts';
import { tempDir } from './helpers.ts';

export const USER_ORIGIN = 'https://posteulen.test';
export const ADMIN_ORIGIN = 'https://admin.posteulen.test';
export const BOTS_ORIGIN = 'https://bots.posteulen.test';
export const BERLIN = { lat: 52.52, lon: 13.405 };
export const HAMBURG = { lat: 53.55, lon: 9.99 };
export const PARIS = { lat: 48.86, lon: 2.35 };

export interface TestApp extends App {
  clock: { now: number };
  /** v1.4.2: free bytes for the database the server measures (default 100 GB). */
  disk: { free: number | null };
  /** v1.3: the rule on giving gold and owls applies (else accounts look active). */
  giftRule?: boolean;
}

export interface SentPush {
  readonly endpoint: string;
  readonly payload: string;
}

/** Deterministic random numbers in [0, 1) (SPEC 17.2: fixed randomness). */
export function seededRandom(seed = 1): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export async function testApp(
  options: {
    pushStatus?: number;
    random?: () => number;
    aiClient?: import('../src/bots/ai.ts').AiClient;
    /** v0.9: extra environment (e.g. the onion address). */
    env?: Record<string, string>;
    /**
     * v1.3: apply the rule on giving gold and owls (SPEC 9.1.5). Off by default: tests of other
     * rules may give as often as they like (`person` makes accounts look active, and a temporary
     * trigger forgets the last gift); the v1.3 tests switch it on.
     */
    giftRule?: boolean;
  } = {},
): Promise<TestApp & { pushes: SentPush[] }> {
  const pushes: SentPush[] = [];
  const dir = tempDir();
  const secretsFile = path.join(dir, 'secrets.json');
  await createSecretsFileIfMissing(secretsFile);
  const clock = { now: Date.UTC(2026, 10, 5, 12) };
  const disk: { free: number | null } = { free: 100 * 1024 ** 3 };
  const app = await createApp(
    loadConfig({
      POSTEULEN_ENV: 'test',
      POSTEULEN_DATA_DIR: path.join(dir, 'data'),
      POSTEULEN_SECRETS_FILE: secretsFile,
      POSTEULEN_DOMAIN: 'posteulen.test',
      ...options.env,
    }),
    {
      now: () => clock.now,
      altchaMaxCounter: 20,
      random: options.random ?? seededRandom(),
      ...(options.aiClient ? { aiClient: options.aiClient } : {}),
      pushSender: async (subscription, payload) => {
        pushes.push({ endpoint: subscription.endpoint, payload });
        return { status: options.pushStatus ?? 201 };
      },
      freeBytes: () => disk.free,
    },
  );
  setRegistrationMode(app.db, 'open');
  if (!options.giftRule) {
    // Test set-up only: a temporary trigger of this connection, never in the database file.
    app.db.exec(`CREATE TEMP TRIGGER test_gifts_open AFTER UPDATE OF last_gift_day ON users
      WHEN NEW.last_gift_day IS NOT NULL
      BEGIN UPDATE users SET last_gift_day = NULL WHERE id = NEW.id; END`);
  }
  return Object.assign(app, { clock, disk, pushes, giftRule: options.giftRule === true });
}

let nextIp = 1;

/** A tiny cookie-aware client for one origin; each agent gets its own IP unless given. */
export class Agent {
  cookie: string | undefined;
  readonly api: FastifyInstance;
  readonly origin: string;
  readonly ip: string;

  constructor(api: FastifyInstance, origin: string, ip = `198.51.100.${nextIp++ % 250}`) {
    this.api = api;
    this.origin = origin;
    this.ip = ip;
  }

  /** v0.8: a request with a raw body (pictures, ZIP files of the control centre). */
  async raw(url: string, contentType: string, body: Buffer): Promise<LightMyRequestResponse> {
    const headers: Record<string, string> = {
      origin: this.origin,
      'x-posteulen': '1',
      'content-type': contentType,
    };
    if (this.cookie) headers['cookie'] = this.cookie;
    return this.api.inject({ method: 'POST', url, headers, remoteAddress: this.ip, payload: body });
  }

  async request(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    body?: unknown,
  ): Promise<LightMyRequestResponse> {
    const headers: Record<string, string> = {
      origin: this.origin,
      'x-posteulen': '1',
      [CLIENT_VERSION_HEADER]: VERSION,
    };
    if (this.cookie) headers['cookie'] = this.cookie;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await this.api.inject({
      method,
      url,
      headers,
      remoteAddress: this.ip,
      ...(body !== undefined ? { payload: JSON.stringify(body) } : {}),
    });
    const setCookie = response.headers['set-cookie'];
    for (const value of Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : []) {
      const pair = value.split(';')[0] ?? '';
      this.cookie = pair.endsWith('=') ? undefined : pair;
    }
    return response;
  }

  async json<T = Record<string, unknown>>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    body?: unknown,
  ): Promise<{ status: number; body: T }> {
    const response = await this.request(method, url, body);
    return { status: response.statusCode, body: response.json<T>() };
  }

  async altcha(): Promise<unknown> {
    const challenge = (await this.json<Challenge>('GET', '/api/altcha/challenge')).body;
    const solution = await solveChallenge({ challenge, deriveKey });
    if (!solution) throw new Error('captcha not solved');
    return { challenge, solution: { counter: solution.counter, derivedKey: solution.derivedKey } };
  }
}

export const ONION = `${'abcdefghijklmnopqrstuvwxyz234567'.repeat(2).slice(0, 56)}.onion`;
export const TOR_ORIGIN = `http://${ONION}`;

/**
 * A client of the onion site: real HTTP requests to the Tor listener of the user API (like
 * Caddy's onion site forwards them), with the onion origin and its own cookie.
 */
export class TorAgent extends Agent {
  readonly port: number;

  constructor(app: TestApp, port: number) {
    super(app.userApi, TOR_ORIGIN, '127.0.0.1');
    this.port = port;
  }

  override async request(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    body?: unknown,
    extra: Record<string, string> = {},
  ): Promise<LightMyRequestResponse> {
    const headers: Record<string, string> = {
      origin: this.origin,
      'x-posteulen': '1',
      [CLIENT_VERSION_HEADER]: VERSION,
      ...extra,
    };
    if (this.cookie) headers['cookie'] = this.cookie;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(`http://127.0.0.1:${this.port}${url}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    const cookies = response.headers.getSetCookie();
    for (const value of cookies) {
      const pair = value.split(';')[0] ?? '';
      this.cookie = pair.endsWith('=') ? undefined : pair;
    }
    return {
      statusCode: response.status,
      headers: { ...Object.fromEntries(response.headers), 'set-cookie': cookies },
      body: text,
      json: () => JSON.parse(text) as unknown,
    } as unknown as LightMyRequestResponse;
  }
}

export interface Registered {
  readonly userId: string;
  readonly keyPackage: KeyPackage;
  readonly ed25519Public: Uint8Array;
  readonly x25519Public: Uint8Array;
}

export async function register(
  agent: Agent,
  name: string,
  password: string,
  options: {
    inviteCode?: string;
    home?: { lat: number; lon: number };
    language?: 'de' | 'en';
  } = {},
): Promise<{ status: number; body: Record<string, unknown>; account?: Registered }> {
  await client.ready();
  const start = client.startRegistration(password);
  const first = await agent.json<{
    reservationId: string;
    userId: string;
    registrationResponse: string;
  }>('POST', '/api/register/start', {
    name,
    altcha: await agent.altcha(),
    registrationRequest: start.request,
    ...(options.inviteCode ? { inviteCode: options.inviteCode } : {}),
  });
  if (first.status !== 200)
    return { status: first.status, body: first.body as unknown as Record<string, unknown> };
  const finish = client.finishRegistration(password, start.state, first.body.registrationResponse);
  const { keyPackage, account } = await createAccountKeys(first.body.userId, finish.exportKey);
  const second = await agent.json('POST', '/api/register/finish', {
    reservationId: first.body.reservationId,
    registrationRecord: finish.record,
    ed25519Public: toBase64Url(account.identity.ed25519Public),
    x25519Public: toBase64Url(account.identity.x25519Public),
    keyPackage,
    home: options.home ?? BERLIN,
    ...(options.language ? { language: options.language } : {}),
  });
  return {
    status: second.status,
    body: second.body,
    account: {
      userId: first.body.userId,
      keyPackage,
      ed25519Public: account.identity.ed25519Public,
      x25519Public: account.identity.x25519Public,
    },
  };
}

export interface LoginResult {
  readonly status: number;
  readonly body: Record<string, unknown>;
  readonly step: 'start' | 'client' | 'finish';
  readonly exportKey?: Uint8Array;
}

export async function login(
  agent: Agent,
  name: string,
  password: string,
  withCaptcha = false,
): Promise<LoginResult> {
  await client.ready();
  const start = client.startLogin(password);
  const first = await agent.json<{ status: string; attemptId?: string; loginResponse?: string }>(
    'POST',
    '/api/login/start',
    {
      name,
      startLoginRequest: start.request,
      ...(withCaptcha ? { altcha: await agent.altcha() } : {}),
    },
  );
  if (first.status !== 200 || first.body.status !== 'ok') {
    return { status: first.status, body: first.body, step: 'start' };
  }
  const result = client.finishLogin(password, start.state, first.body.loginResponse!);
  if (!result) return { status: 0, body: first.body, step: 'client' };
  const second = await agent.json('POST', '/api/login/finish', {
    attemptId: first.body.attemptId,
    finishLoginRequest: result.finishRequest,
  });
  return { status: second.status, body: second.body, step: 'finish', exportKey: result.exportKey };
}

export async function unlockFromLogin(result: LoginResult) {
  const body = result.body as {
    userId: string;
    keyPackage: KeyPackage;
    ed25519Public: string;
    x25519Public: string;
  };
  return unlockAccount(body.userId, body.keyPackage, result.exportKey!, {
    ed25519: fromBase64Url(body.ed25519Public),
    x25519: fromBase64Url(body.x25519Public),
  });
}

/** A registered and logged-in user with its keys (for letter tests). */
export interface Person {
  readonly agent: Agent;
  readonly name: string;
  readonly id: string;
  readonly identity: import('@posteulen/shared/crypto/keypackage.ts').IdentityKeys;
  /** v3.3.5: the X-Wing keys follow from it (SPEC 5.12). */
  readonly vaultKey: Uint8Array;
}

export async function person(
  app: TestApp,
  name: string,
  home: { lat: number; lon: number } = BERLIN,
  language?: 'de' | 'en',
): Promise<Person> {
  const agent = new Agent(app.userApi, USER_ORIGIN);
  const password = 'ein sehr langes Passwort';
  await register(agent, name, password, { home, ...(language ? { language } : {}) });
  const result = await login(agent, name, password);
  const unlocked = await unlockFromLogin(result);
  const id = String(result.body['userId']);
  if (!app.giftRule) looksActive(app, id);
  return { agent, name, id, identity: unlocked.identity, vaultKey: unlocked.vaultKey };
}

/**
 * v1.3: an account that was active with letters to and from people every day – from two weeks
 * before until a year after the test's clock, so the rule on gifts never stands in the way of
 * tests of other rules (SPEC 9.1.5).
 */
export function looksActive(app: TestApp, userId: string): void {
  const start = app.clock.now - 14 * 86_400_000;
  for (let day = 0; day < 380; day++) {
    app.db.run(
      `INSERT OR REPLACE INTO activity_days (user_id, day, active, sent_human, received_human)
       VALUES (?, ?, 1, 1, 1)`,
      userId,
      new Date(start + day * 86_400_000).toISOString().slice(0, 10),
    );
  }
}

export async function couple(a: Person, b: Person): Promise<void> {
  await a.agent.json('POST', '/api/contacts/requests', { name: b.name, label: 'x'.repeat(60) });
  await b.agent.json('POST', '/api/contacts/requests', { name: a.name, label: 'x'.repeat(60) });
}

/** Gives a person gold directly in the database (test set-up only). */
export function setGold(app: TestApp, who: Person, tenths: number): void {
  app.db.run('UPDATE users SET gold = ? WHERE id = ?', tenths, who.id);
}

/** Buys and names an owl of the given species; returns its ID. */
export async function buyOwl(
  app: TestApp,
  who: Person,
  species = 'waldkauz',
  name = 'Waldi',
): Promise<string> {
  const bought = await who.agent.json<{ owl: { id: string } }>('POST', '/api/owls/buy', {
    species,
  });
  if (bought.status !== 200) throw new Error(`buy failed: ${JSON.stringify(bought.body)}`);
  await who.agent.json('POST', `/api/owls/${bought.body.owl.id}/name`, { name });
  return bought.body.owl.id;
}

/** Advances the test clock to `at` (if later) and runs all due events. */
export function advanceTo(app: TestApp, at: number): number {
  app.clock.now = Math.max(app.clock.now, at);
  return app.ctx.queue.runDue();
}

/**
 * Borrows a loan owl of today's offer (one per species, at most three, SPEC 9.6). v0.10: with
 * `cargo`, one that can carry it (e.g. 'gold' for a transfer) – the offer of the test day has one.
 */
export async function borrowOwl(who: Person, cargo?: Cargo): Promise<string> {
  const menagerie = await who.agent.json<{ offer: { species: string; loaned: boolean }[] }>(
    'GET',
    '/api/menagerie',
  );
  const free = menagerie.body.offer.find(
    (item) => !item.loaned && (cargo === undefined || cargoCovers(cargoOf(item.species), cargo)),
  );
  if (!free) throw new Error('no free loan species');
  const loaned = await who.agent.json<{ owl: { id: string } }>('POST', '/api/menagerie/loan', {
    species: free.species,
  });
  if (loaned.status !== 200) throw new Error(`loan failed: ${JSON.stringify(loaned.body)}`);
  return loaned.body.owl.id;
}

/** A syntactically valid ID that belongs to no owl. */
export const NO_OWL = 'AAAAAAAAAAAAAAAAAAAAAA';

/** Removes all bots with their letters and plans (tests that count gold, chats or events). */
export function withoutBots(app: TestApp): void {
  app.db.run('DELETE FROM letters WHERE plaintext IS NOT NULL');
  app.db.run("DELETE FROM chats WHERE peer_kind = 'bot'");
  app.db.run("DELETE FROM scheduled_events WHERE type LIKE 'bot!_%' ESCAPE '!'");
  app.db.run('DELETE FROM bots');
}

/**
 * v3.3.0: a signed-in agent of the admin panel or the bots control centre (initial password, no
 * second factor, no forced password change).
 */
export async function panelAgent(app: TestApp, panel: 'admin' | 'bots' = 'admin'): Promise<Agent> {
  const table = panel === 'admin' ? 'admin' : 'bots_admin';
  const password = await setInitialAdminPassword(app.panelDb, app.secrets.opaqueServerSetup, table);
  const agent =
    panel === 'admin' ? new Agent(app.adminApi, ADMIN_ORIGIN) : new Agent(app.botsApi, BOTS_ORIGIN);
  await client.ready();
  const start = client.startLogin(password);
  const first = await agent.json<{ attemptId: string; loginResponse: string }>(
    'POST',
    '/api/login/start',
    { startLoginRequest: start.request },
  );
  const result = client.finishLogin(password, start.state, first.body.loginResponse);
  if (!result) throw new Error('panel login failed');
  await agent.json('POST', '/api/login/finish', {
    attemptId: first.body.attemptId,
    finishLoginRequest: result.finishRequest,
  });
  app.panelDb.run(`UPDATE ${table} SET must_change_password = 0`);
  return agent;
}
