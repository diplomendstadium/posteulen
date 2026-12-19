/** When a new version of the service worker takes over (SPEC 15, 16.3). */
export type UpdateEvents = 'updatefound' | 'statechange' | 'controllerchange';
export interface WorkerLike {
  postMessage(message: unknown): void;
  addEventListener(type: UpdateEvents, listener: () => void): void;
}
export interface ContainerLike {
  readonly controller: unknown;
  addEventListener(type: UpdateEvents, listener: () => void): void;
}
export interface RegistrationLike {
  readonly waiting: WorkerLike | null;
  readonly installing: WorkerLike | null;
  addEventListener(type: UpdateEvents, listener: () => void): void;
}

/**
 * Banner and reload on a new version of the service worker (SPEC 15) – without the browser's
 * objects, so the decisions can be tested.
 */
export function watchUpdates(
  container: ContainerLike,
  registration: RegistrationLike,
  actions: { readonly reload: () => void; readonly updateReady: () => void },
): void {
  // v0.5: a page that has just been loaded already runs the new version (pages always come
  // from the network). If a new service worker is still waiting – e.g. because an installed
  // Android app never closes all its windows – it is activated at once, without reloading;
  // before, the "please reload" banner came back after every reload.
  let silent = false;
  if (registration.waiting && container.controller) {
    silent = true;
    registration.waiting.postMessage({ type: 'skip-waiting' });
  }
  const markWaiting = (): void => {
    if (registration.waiting && container.controller && !silent) actions.updateReady();
  };
  markWaiting();
  // v3.2.0: reload only if this page has seen a new version. On the first visit a page opened
  // while the first service worker is still activating already counts it as its controller,
  // and WebKit reports its clients.claim() as a change of controller – the reload wiped the
  // form being filled in (found in the E2E tests under load).
  let newVersion = registration.installing !== null || registration.waiting !== null;
  registration.addEventListener('updatefound', () => {
    newVersion = true;
    registration.installing?.addEventListener('statechange', markWaiting);
  });
  // Reload only when a new version takes over, never on the very first installation
  // (that would wipe forms the user is filling in).
  const hadController = container.controller !== null;
  let reloading = false;
  container.addEventListener('controllerchange', () => {
    if (silent) {
      silent = false;
      return;
    }
    if (reloading || !hadController || !newVersion) return;
    reloading = true;
    actions.reload();
  });
}
