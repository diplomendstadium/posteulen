/**
 * Live updates while the app is visible (SPEC 11.6): Server-Sent Events carrying only hints
 * ("chats changed"), never content. The client then fetches what it needs.
 */
import type { ServerResponse } from 'node:http';

export const TOPICS = [
  'chats',
  'contacts',
  'news',
  'system',
  'profile',
  'push',
  'owls',
  'finance',
  'map',
  /** v0.7.2: an own owl came home (overlay). */
  'homecomings',
  /** v0.8.2: timed banners of the admin. */
  'banners',
  /** v2.0.2: a maintenance was announced, changed or begins (SPEC 13 item 17). */
  'maintenance',
] as const;
export type Topic = (typeof TOPICS)[number];

const MAX_PER_USER = 3;
const HEARTBEAT_MS = 25_000;

export class EventHub {
  private readonly streams = new Map<string, Set<ServerResponse>>();
  /** Whether the session a stream was opened with is still valid. */
  private readonly alive = new WeakMap<ServerResponse, () => boolean>();
  private readonly heartbeat: NodeJS.Timeout;

  constructor() {
    this.heartbeat = setInterval(() => this.beat(), HEARTBEAT_MS);
    this.heartbeat.unref?.();
  }

  /**
   * Keeps streams open and ends those whose session has gone meanwhile (expired, deleted with
   * the account, ended by another login) – a stream never outlives its session for long.
   */
  beat(): void {
    for (const [userId, set] of this.streams) {
      for (const stream of set) {
        if (this.isAlive(stream)) {
          stream.write(': ping\n\n');
        } else {
          stream.end();
          set.delete(stream);
        }
      }
      if (set.size === 0) this.streams.delete(userId);
    }
  }

  /** A stream without a check stays; a check that fails counts as a gone session. */
  private isAlive(stream: ServerResponse): boolean {
    try {
      return this.alive.get(stream)?.() ?? true;
    } catch {
      return false;
    }
  }

  add(userId: string, stream: ServerResponse, alive?: () => boolean): void {
    if (alive) this.alive.set(stream, alive);
    const set = this.streams.get(userId) ?? new Set<ServerResponse>();
    if (set.size >= MAX_PER_USER) {
      const oldest = set.values().next().value;
      if (oldest) {
        oldest.end();
        set.delete(oldest);
      }
    }
    set.add(stream);
    this.streams.set(userId, set);
    stream.on('close', () => {
      set.delete(stream);
      // v3.3.4: only the own set – after `close` a new login may already have a set of its own.
      if (set.size === 0 && this.streams.get(userId) === set) this.streams.delete(userId);
    });
  }

  notify(userId: string, ...topics: Topic[]): void {
    const set = this.streams.get(userId);
    if (!set) return;
    const data = `event: changed\ndata: ${JSON.stringify({ topics })}\n\n`;
    for (const stream of set) stream.write(data);
  }

  /** v0.7: a hint to everybody connected (e.g. the daily gold, which reaches all accounts). */
  notifyAll(...topics: Topic[]): void {
    const data = `event: changed\ndata: ${JSON.stringify({ topics })}\n\n`;
    for (const set of this.streams.values()) for (const stream of set) stream.write(data);
  }

  /** Ends all streams of a user (logout, login elsewhere). */
  close(userId: string): void {
    for (const stream of this.streams.get(userId) ?? []) stream.end();
    this.streams.delete(userId);
  }

  /** v2.0.2: ends every stream (start of a maintenance); the apps then show the notice. */
  closeAll(): void {
    for (const set of this.streams.values()) for (const stream of set) stream.end();
    this.streams.clear();
  }

  connected(userId: string): number {
    return this.streams.get(userId)?.size ?? 0;
  }

  shutdown(): void {
    clearInterval(this.heartbeat);
    for (const set of this.streams.values()) for (const stream of set) stream.end();
    this.streams.clear();
  }
}
