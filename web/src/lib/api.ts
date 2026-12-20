/**
 * Fetch wrapper for the user API: JSON only, CSRF header, version check (SPEC 6, 16.3).
 *
 * Account binding (SPEC 5.5): every request made while signed in belongs to the account
 * context it started in. It carries the expected account ID (`x-posteulen-account`; the server
 * refuses with `409 account_mismatch` if the session cookie belongs to another account by then),
 * is aborted when the context ends, and its answer is dropped – without any side effect – if the
 * context changed while it was under way. A 401 only ends the context it was made in.
 */
import { status } from './status.svelte.ts';
import { enterMaintenance } from './maintenance.svelte.ts';
import { currentContext, isCurrent, StaleContextError, type AccountContext } from './context.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: Record<string, unknown>;

  constructor(statusCode: number, body: Record<string, unknown>) {
    super(String(body['code'] ?? 'internal'));
    this.status = statusCode;
    this.code = String(body['code'] ?? 'internal');
    this.body = body;
  }
}

/** An answer of an outdated account context: dropped, never shown (status 0, code "stale"). */
export class StaleApiError extends ApiError {
  constructor() {
    super(0, { code: 'stale' });
  }
}

export function isStale(error: unknown): boolean {
  return error instanceof StaleApiError || error instanceof StaleContextError;
}

type Listener = (context: AccountContext, reason: string) => void;
const unauthorizedListeners = new Set<Listener>();
const mismatchListeners = new Set<(context: AccountContext) => void>();

/**
 * Called on a 401 of a request whose account context is still current (SPEC 5.5: the browser
 * then deletes the local data of exactly this account). A late 401 of an earlier session is
 * ignored.
 */
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

/** The session cookie belongs to another account by now (another tab signed in). */
export function onAccountMismatch(listener: (context: AccountContext) => void): () => void {
  mismatchListeners.add(listener);
  return () => mismatchListeners.delete(listener);
}

/**
 * The password change replaces the session of this very context (SPEC 5.6 step 4): the server
 * deletes the old one and sets a new cookie with its answer. A request sent meanwhile – e.g. the
 * refresh after the system message „Passwort geändert“, which the live connection announces
 * before the answer has arrived – would still carry the old cookie. Requests made meanwhile
 * therefore wait for the change; one that had already left gets a 401 that must not sign out,
 * and it is sent once more with the new cookie.
 */
let renewing: Promise<unknown> | null = null;
let renewals = 0;

export async function renewingSession<T>(work: () => Promise<T>): Promise<T> {
  const done = work();
  renewing = done;
  try {
    return await done;
  } finally {
    if (renewing === done) renewing = null;
    renewals++;
  }
}

export interface ApiOptions {
  /**
   * The account context of the request. Default: the current one at the time of the call;
   * `null` for requests without an account (login, registration, session check).
   */
  readonly context?: AccountContext | null;
  /** Internal: the repetition of a request sent while the session was being replaced. */
  readonly retried?: boolean;
}

export async function api<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  options: ApiOptions = {},
): Promise<T> {
  // A request made while the session is being replaced waits for the new cookie (the request
  // that replaces it starts before `renewing` is set and does not wait for itself).
  if (renewing) await renewing.catch(() => undefined);
  const context = options.context === undefined ? currentContext() : options.context;
  if (context && !isCurrent(context)) throw new StaleApiError();
  const renewalsAtStart = renewals;
  const headers: Record<string, string> = {
    'x-posteulen': '1',
    'x-posteulen-client-version': __POSTEULEN_VERSION__,
  };
  if (context) headers['x-posteulen-account'] = context.accountId;
  if (body !== undefined) headers['content-type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
      ...(context ? { signal: context.signal } : {}),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    if (context && !isCurrent(context)) throw new StaleApiError();
    status.online = navigator.onLine;
    throw new ApiError(0, { code: 'offline' });
  }
  let data: Record<string, unknown>;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    if (context && !isCurrent(context)) throw new StaleApiError();
    // A body that could not be read (e.g. aborted by a navigation) is never a success:
    // returning {} here once let a page set its list to undefined.
    if (response.ok) throw new ApiError(0, { code: 'offline' });
    data = {};
  }
  // Checked after the answer is complete: a request that finished just before a change of
  // account (and could no longer be aborted) must not touch the new account's state either.
  if (context && !isCurrent(context)) throw new StaleApiError();
  if (!response.ok) {
    if (response.status === 409 && data['code'] === 'client_outdated') status.updateReady = true;
    // v2.0.2: the instance is being maintained – the notice replaces the app (SPEC 13 item 17).
    if (response.status === 503 && data['code'] === 'maintenance')
      enterMaintenance(typeof data['endsAt'] === 'number' ? data['endsAt'] : null);
    if (context && response.status === 409 && data['code'] === 'account_mismatch') {
      for (const listener of mismatchListeners) listener(context);
      throw new StaleApiError();
    }
    if (context && response.status === 401 && data['code'] === 'unauthorized') {
      if (renewing || renewalsAtStart !== renewals) {
        // Sent with the session being replaced: once more with the new cookie.
        await renewing?.catch(() => undefined);
        if (!options.retried) return api<T>(method, path, body, { ...options, retried: true });
      }
      for (const listener of unauthorizedListeners) listener(context, String(data['reason'] ?? ''));
    }
    throw new ApiError(response.status, data);
  }
  return data as T;
}
