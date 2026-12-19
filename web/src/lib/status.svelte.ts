/** Online state and app updates (SPEC 15, 16.3). */
import { navigate } from './router.svelte.ts';
import { watchUpdates } from './sw-updates.ts';

export const status = $state({ online: navigator.onLine, updateReady: false });

window.addEventListener('online', () => (status.online = true));
window.addEventListener('offline', () => (status.online = false));

const SW_URL = '/sw.js';

interface TrustedTypesLike {
  createPolicy(
    name: string,
    rules: { createScriptURL: (input: string) => string },
  ): { createScriptURL(input: string): unknown };
}

/**
 * Trusted Types (D-07) also guard service worker URLs. This policy allows exactly one URL.
 */
function serviceWorkerUrl(): string {
  const trustedTypes = (window as unknown as { trustedTypes?: TrustedTypesLike }).trustedTypes;
  if (!trustedTypes) return SW_URL;
  const policy = trustedTypes.createPolicy('posteulen-sw', {
    createScriptURL: (input) => {
      if (input !== SW_URL) throw new TypeError('unexpected service worker URL');
      return input;
    },
  });
  return policy.createScriptURL(SW_URL) as string;
}

/** v1.2.4: the paths a tap on a push may open in the running app (`PUSH_TARGETS` in sw.ts). */
const PUSH_PATH = /^\/app(\/(briefe(\/system)?|eulen|adressbuch|einstellungen))?$/;

export async function registerServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  // v1.2.4: a tap on a push while the app is open shows the page that fits the push.
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: unknown; url?: unknown } | null;
    if (data?.type === 'open' && typeof data.url === 'string' && PUSH_PATH.test(data.url))
      navigate(data.url);
  });
  let registration: ServiceWorkerRegistration | undefined;
  try {
    registration = await navigator.serviceWorker.register(serviceWorkerUrl(), { scope: '/' });
  } catch {
    // Without a service worker the app still works, just without offline start and push.
    return;
  }
  if (!registration) return;
  watchUpdates(navigator.serviceWorker, registration, {
    reload: () => location.reload(),
    updateReady: () => (status.updateReady = true),
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void registration.update();
  });
}

/**
 * "Reload" in the banner: activates a waiting service worker (the page reloads on the change
 * of controller). v0.5: if none is waiting – the banner can also come from the server ("app
 * outdated") – or the change does not happen within a few seconds, the page simply reloads.
 */
export async function applyUpdate(): Promise<void> {
  const registration =
    'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  const waiting = registration?.waiting;
  if (!waiting) {
    location.reload();
    return;
  }
  waiting.postMessage({ type: 'skip-waiting' });
  setTimeout(() => location.reload(), 3000);
}
