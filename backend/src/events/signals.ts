/**
 * v3.3.5: from the panel process to the process of the app (SPEC 3). The admin panel and the bots
 * control centre change the game database themselves, but the live connections, the pushes, the
 * event queue and the letters of the bots run in the app. What has to happen there at once goes
 * through the table `panel_signals`: the panel writes a row after its transaction, the app looks
 * once a second whether another process has written to the database and then takes the rows.
 *
 * Nothing depends on a signal arriving: at every start the app catches up with due events,
 * pending pushes and waiting letters by itself.
 */
import * as v from 'valibot';
import type { Context } from '../context.ts';
import type { Database } from '../db/database.ts';
import { EventQueue } from '../queue/queue.ts';
import { PushService } from '../push/service.ts';
import { BotReplies } from '../bots/replies.ts';
import { CentralRunner } from '../central/runner.ts';
import { EventHub, TOPICS, type Topic } from './hub.ts';

const POLL_MS = 1_000;
const RETRY_MS = 1_000;

const Body = v.strictObject({
  /** The event queue has something new. */
  wake: v.boolean(),
  /** Letters of the bots of the control centre, replies of the Erklärbär. */
  central: v.boolean(),
  replies: v.boolean(),
  /** Notifications to push. */
  push: v.array(v.string()),
  /** Live hints: to one player or (null) to everybody connected. */
  hints: v.array(
    v.strictObject({ user: v.nullable(v.string()), topics: v.array(v.picklist(TOPICS)) }),
  ),
});

/** Collects what one step of the panel asks for and writes it as one row right afterwards. */
export class SignalOutbox {
  private wake = false;
  private central = false;
  private replies = false;
  private push: string[] = [];
  private hints = new Map<string | null, Set<Topic>>();
  private planned = false;
  private readonly db: Database;
  /** Only while both parts run in one process (development, tests): delivered at once. */
  delivered: (() => void) | undefined;

  constructor(db: Database) {
    this.db = db;
  }

  ask(kind: 'wake' | 'central' | 'replies'): void {
    this[kind] = true;
    this.plan();
  }

  pushNotification(id: string): void {
    this.push.push(id);
    this.plan();
  }

  hint(user: string | null, topics: readonly Topic[]): void {
    const known = this.hints.get(user) ?? new Set<Topic>();
    for (const topic of topics) known.add(topic);
    this.hints.set(user, known);
    this.plan();
  }

  /** After the running step, so after the commit of its transaction. */
  private plan(): void {
    if (this.planned) return;
    this.planned = true;
    queueMicrotask(() => this.flush());
  }

  private flush(): void {
    const body: v.InferOutput<typeof Body> = {
      wake: this.wake,
      central: this.central,
      replies: this.replies,
      push: this.push,
      hints: [...this.hints].map(([user, topics]) => ({ user, topics: [...topics] })),
    };
    try {
      this.db.run('INSERT INTO panel_signals (body) VALUES (?)', JSON.stringify(body));
    } catch {
      // The database is busy: everything stays collected and goes a moment later.
      setTimeout(() => this.flush(), RETRY_MS).unref();
      return;
    }
    this.planned = false;
    this.wake = this.central = this.replies = false;
    this.push = [];
    this.hints = new Map();
    this.delivered?.();
  }
}

/** The side of the app. */
export class SignalInbox {
  private readonly ctx: Context;
  private timer: NodeJS.Timeout | undefined;
  private version = -1;

  constructor(ctx: Context) {
    this.ctx = ctx;
  }

  start(): void {
    this.drain();
    this.timer = setInterval(() => this.poll(), POLL_MS);
    this.timer.unref();
  }

  stop(): void {
    clearInterval(this.timer);
  }

  /** `data_version` changes only when another connection has written – almost free to ask. */
  private poll(): void {
    try {
      const version =
        this.ctx.db.get<{ data_version: number }>('PRAGMA data_version')?.data_version ?? -1;
      if (version === this.version) return;
      this.drain();
      this.version = version;
    } catch {
      // Busy just now: the next look comes in a second.
    }
  }

  drain(): void {
    const { db } = this.ctx;
    if (!db.get('SELECT 1 FROM panel_signals LIMIT 1')) return;
    const rows = db.transaction(() => {
      const found = db.all<{ id: number; body: string }>(
        'SELECT id, body FROM panel_signals ORDER BY id',
      );
      db.run('DELETE FROM panel_signals WHERE id <= ?', found.at(-1)?.id ?? 0);
      return found;
    });
    for (const row of rows) this.apply(row.body);
  }

  private apply(text: string): void {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return;
    }
    const parsed = v.safeParse(Body, raw);
    if (!parsed.success) return;
    const { ctx } = this;
    const { wake, central, replies, push, hints } = parsed.output;
    for (const { user, topics } of hints) {
      // The panel planned, changed or ended a maintenance: this process follows (SPEC 13 item 17).
      if (user === null && topics.includes('maintenance')) ctx.maintenance.refresh();
      if (user === null) ctx.hub.notifyAll(...topics);
      else ctx.hub.notify(user, ...topics);
    }
    for (const id of push) ctx.push.enqueue(id);
    if (wake) ctx.queue.wake();
    if (central) ctx.centralBots.kick();
    if (replies) ctx.botReplies.kick();
  }
}

// ── The same services in the panel process: they write as usual, the app does the rest ──

export class PanelHub extends EventHub {
  private readonly outbox: SignalOutbox;

  constructor(outbox: SignalOutbox) {
    super();
    this.outbox = outbox;
  }

  override notify(userId: string, ...topics: Topic[]): void {
    this.outbox.hint(userId, topics);
  }

  override notifyAll(...topics: Topic[]): void {
    this.outbox.hint(null, topics);
  }
}

/** Plans events in the database; only the app processes them. */
export class PanelQueue extends EventQueue {
  private readonly outbox: SignalOutbox;

  constructor(db: Database, now: () => number, outbox: SignalOutbox) {
    super(db, now);
    this.outbox = outbox;
  }

  override start(): void {
    throw new Error('the event queue runs in the process of the app');
  }

  override wake(): void {
    this.outbox.ask('wake');
  }
}

export class PanelPush extends PushService {
  private readonly outbox: SignalOutbox;

  constructor(ctx: Context, outbox: SignalOutbox) {
    super(ctx);
    this.outbox = outbox;
  }

  override enqueue(notificationId: string): void {
    this.outbox.pushNotification(notificationId);
  }
}

/** Tests of texts and translations run in the panel; letters start in the app only. */
export class PanelRunner extends CentralRunner {
  private readonly outbox: SignalOutbox;

  constructor(ctx: Context, outbox: SignalOutbox) {
    super(ctx, ctx.ai);
    this.outbox = outbox;
  }

  override kick(): void {
    this.outbox.ask('central');
  }
}

export class PanelReplies extends BotReplies {
  private readonly outbox: SignalOutbox;

  constructor(ctx: Context, outbox: SignalOutbox) {
    super(ctx, ctx.ai);
    this.outbox = outbox;
  }

  override kick(): void {
    this.outbox.ask('replies');
  }
}
