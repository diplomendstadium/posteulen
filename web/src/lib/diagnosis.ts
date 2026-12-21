/**
 * v3.3.0: the voluntary error report for a letter this device cannot show (SPEC 8.4.2).
 *
 * First the app tries again in the regular way – synchronises the vault, loads the letter and
 * opens it with the same checks as the chat; nothing is reset, deleted or overwritten. Then it
 * puts together a report from a closed list of fields (`DiagnosisData`): coarse words and
 * numbers about the app, browser and keys, never the letter, its length, keys, names or IDs.
 * Browser and system are only the family and main version; no screen size, fonts, languages or
 * other details that could tell devices apart.
 */
import { CONTEXTS } from '@posteulen/shared/crypto/contexts.ts';
import { LETTER_FORMAT_STYLED } from '@posteulen/shared/crypto/letter.ts';
import {
  DIAGNOSIS,
  DiagnosisData,
  causeOf,
  failureCode,
  stepOf,
  toMinute,
} from '@posteulen/shared/diagnosis.ts';
import { VERSION } from '@posteulen/shared/version.ts';
import * as v from 'valibot';
import { api } from './api.ts';
import { account } from './auth.svelte.ts';
import { currentContext, type AccountContext } from './context.ts';
import { noteFailure, openedBefore, reopenLetter, type ShownLetter } from './letters.ts';
import { refreshTopics } from './live.svelte.ts';
import { vault, whenVaultSynced } from './vault.svelte.ts';
import { deviceOf, type NavigatorLike } from './diagnosis-device.ts';

export { deviceOf, type NavigatorLike };

type Report = v.InferOutput<typeof DiagnosisData>;
type KeyState = Report['before'];

function standalone(): boolean | null {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true
    );
  } catch {
    return null;
  }
}

/** The service worker's version (asked by message), and whether its caches are this build's. */
async function versions(): Promise<Report['versions']> {
  const app = VERSION;
  let serviceWorker: Report['versions']['serviceWorker'];
  try {
    const controller = navigator.serviceWorker?.controller;
    if (!('serviceWorker' in navigator)) serviceWorker = 'unknown';
    else if (!controller) serviceWorker = 'none';
    else {
      const version = await new Promise<string | null>((resolve) => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => resolve(null), 1000);
        channel.port1.onmessage = (event) => {
          clearTimeout(timer);
          const reply = (event.data as { version?: unknown } | null)?.version;
          resolve(typeof reply === 'string' ? reply : null);
        };
        controller.postMessage({ type: 'version' }, [channel.port2]);
      });
      serviceWorker = version === null ? 'unknown' : version === app ? 'current' : 'outdated';
    }
  } catch {
    serviceWorker = 'unknown';
  }
  let cache: Report['versions']['cache'] = 'unknown';
  try {
    if (typeof caches !== 'undefined') {
      const shells = (await caches.keys()).filter((name) => name.startsWith('posteulen-shell-'));
      cache =
        shells.length === 0
          ? 'none'
          : shells.every((name) => name.startsWith(`posteulen-shell-${app}-`))
            ? 'current'
            : 'outdated';
    }
  } catch {
    cache = 'unknown';
  }
  return { app, serviceWorker, cache };
}

async function storage(): Promise<Report['storage']> {
  const has = (test: () => boolean): 'yes' | 'no' | 'unknown' => {
    try {
      return test() ? 'yes' : 'no';
    } catch {
      return 'unknown';
    }
  };
  let persistent: 'yes' | 'no' | 'unknown' = 'unknown';
  try {
    if (navigator.storage?.persisted)
      persistent = (await navigator.storage.persisted()) ? 'yes' : 'no';
  } catch {
    persistent = 'unknown';
  }
  const indexedDb = has(() => typeof indexedDB !== 'undefined' && indexedDB !== null);
  const localStorageOk = has(() => typeof localStorage !== 'undefined' && localStorage !== null);
  return {
    indexedDb,
    localStorage: localStorageOk,
    serviceWorker: has(() => 'serviceWorker' in navigator),
    webCrypto: has(() => typeof crypto !== 'undefined' && crypto.subtle !== undefined),
    webAssembly: has(() => typeof WebAssembly === 'object'),
    persistent,
    error: indexedDb === 'yes' ? 'none' : indexedDb === 'no' ? 'unavailable' : 'unknown',
  };
}

/** Whether the keys are there – never the keys or their fingerprints. */
export function keyState(
  letter: Pick<ShownLetter, 'role' | 'plaintext'>,
  peerId: string,
): KeyState {
  const contactNeeded = letter.role === 'recipient' && letter.plaintext === null;
  return {
    vaultLoaded: vault.loaded,
    vaultSynced: vault.synced,
    ownKeys: account.keys ? 'available' : 'missing',
    contactKeys: !contactNeeded
      ? 'not_needed'
      : (vault.entries[peerId]?.entry.keySets.length ?? 0) > 0
        ? 'available'
        : 'missing',
    pendingSync: vault.synced ? 'none' : 'running',
  };
}

export interface Diagnosis {
  readonly report: Report;
  /** The letter as opened again: readable (text) or still not. */
  readonly letter: ShownLetter | null;
}

/**
 * Tries the letter again and puts together the report. `letter` is how the chat shows it now
 * (it could not be shown); `more` how far back the chat reaches.
 */
export async function diagnoseLetter(
  peerId: string,
  letter: ShownLetter,
  more: number,
  context: AccountContext | null = currentContext(),
  nav: NavigatorLike = navigator,
): Promise<Diagnosis> {
  const accountId = context?.accountId ?? '';
  const firstAt = noteFailure(accountId, letter.id);
  const before = keyState(letter, peerId);
  const code = failureCode(letter.failure);
  // 1. The regular synchronisation of the vault (contacts, then the bindings).
  let sync: Report['retry']['sync'];
  if (nav.onLine === false) sync = 'offline';
  else {
    try {
      await refreshTopics('contacts');
      sync = (await whenVaultSynced(context ?? undefined, DIAGNOSIS.SYNC_WAIT_MS))
        ? 'ok'
        : 'timeout';
    } catch {
      sync = 'failed';
    }
  }
  // 2. Load the letter again and open it with the usual checks.
  let fetch: Report['retry']['fetch'] = 'ok';
  let again: ShownLetter | null = null;
  try {
    again = (await reopenLetter(peerId, letter.id, more, context)).letter;
    if (!again) fetch = 'not_found';
  } catch {
    fetch = 'failed';
  }
  const retryAt = Date.now();
  const after = keyState(letter, peerId);
  const readable = again !== null && again.text !== null;
  const retryCode = failureCode(again?.failure ?? (fetch === 'ok' ? undefined : letter.failure));
  const report: Report = {
    format: DIAGNOSIS.FORMAT,
    versions: await versions(),
    device: deviceOf(nav, standalone()),
    letter: {
      role: letter.role,
      kind: letter.kind,
      status: letter.status,
      read: letter.read,
      openedBefore: openedBefore(accountId, letter.id) ? 'yes' : 'unknown',
    },
    error: {
      code,
      cause: causeOf(code, before.ownKeys === 'available'),
      step: stepOf(code),
      at: toMinute(firstAt),
    },
    retry: {
      at: toMinute(retryAt),
      sync,
      fetch,
      result: readable ? 'readable' : retryCode,
      cause: readable ? 'none' : causeOf(retryCode, after.ownKeys === 'available'),
    },
    before,
    after,
    storage: await storage(),
    protocol: {
      letterFormat: LETTER_FORMAT_STYLED,
      vaultFormat: Number(/\/v(\d+)$/.exec(CONTEXTS.AD_VAULT)?.[1] ?? 1),
    },
  };
  // The same strict check as on the server: nothing outside the list leaves the app.
  return { report: v.parse(DiagnosisData, report), letter: readable ? again : null };
}

/** Sends one report, after the player agreed to exactly this one. */
export async function sendDiagnosis(
  letterId: string,
  report: Report,
  context: AccountContext | null = currentContext(),
): Promise<void> {
  await api(
    'POST',
    `/api/letters/${encodeURIComponent(letterId)}/diagnosis`,
    { report: v.parse(DiagnosisData, report) },
    { context },
  );
}
