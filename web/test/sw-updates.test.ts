/**
 * When a new service worker takes over (SPEC 15): the page reloads only for a new version it has
 * seen – not when the first service worker claims a page opened while it was still activating
 * (WebKit, found in the E2E tests under load: the reload wiped the registration form).
 */
import { describe, expect, it } from 'vitest';
import { watchUpdates, type UpdateEvents, type WorkerLike } from '../src/lib/sw-updates.ts';

class Events {
  private readonly listeners = new Map<UpdateEvents, (() => void)[]>();
  addEventListener(type: UpdateEvents, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  fire(type: UpdateEvents): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
}

class Worker extends Events implements WorkerLike {
  readonly messages: unknown[] = [];
  postMessage(message: unknown): void {
    this.messages.push(message);
  }
}

class Registration extends Events {
  waiting: Worker | null = null;
  installing: Worker | null = null;
}

class Container extends Events {
  constructor(public controller: unknown) {
    super();
  }
}

function setup(controller: unknown, registration = new Registration()) {
  const container = new Container(controller);
  const counts = { reload: 0, banner: 0 };
  watchUpdates(container, registration, {
    reload: () => counts.reload++,
    updateReady: () => counts.banner++,
  });
  return { container, registration, counts };
}

describe('watchUpdates', () => {
  it('first visit: the first service worker takes over without a reload', () => {
    const { container, counts } = setup(null);
    container.controller = {};
    container.fire('controllerchange');
    expect(counts).toEqual({ reload: 0, banner: 0 });
  });

  it('a page opened while the first service worker activates: its claim does not reload', () => {
    // The page already counts the activating worker as its controller; nothing new was seen.
    const { container, counts } = setup({});
    container.fire('controllerchange');
    container.fire('controllerchange');
    expect(counts).toEqual({ reload: 0, banner: 0 });
  });

  it('a new version found while the page is open: banner, and one reload when it takes over', () => {
    const { container, registration, counts } = setup({});
    const next = new Worker();
    registration.installing = next;
    registration.fire('updatefound');
    registration.installing = null;
    registration.waiting = next;
    next.fire('statechange');
    expect(counts.banner).toBe(1);
    container.fire('controllerchange');
    container.fire('controllerchange');
    expect(counts.reload).toBe(1);
  });

  it('a version that was already installing when the page loaded counts as new', () => {
    const registration = new Registration();
    registration.installing = new Worker();
    const { container, counts } = setup({}, registration);
    container.fire('controllerchange');
    expect(counts.reload).toBe(1);
  });

  it('a version already waiting at load is activated silently, without a reload', () => {
    const registration = new Registration();
    const waiting = new Worker();
    registration.waiting = waiting;
    const { container, counts } = setup({}, registration);
    expect(waiting.messages).toEqual([{ type: 'skip-waiting' }]);
    container.fire('controllerchange');
    expect(counts).toEqual({ reload: 0, banner: 0 });
  });
});
