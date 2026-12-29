/**
 * v2.0.2: the maintenance mode (SPEC 13 item 17). The admin plans a maintenance with an
 * announcement, a start and an end (or starts it at once). From the announcement on, the app and
 * the bots control centre show a banner that cannot be closed; while it runs, the user API and the
 * API of the control centre answer `503 maintenance` (except the status itself), open apps are
 * cut off, the event queue rests (everything due is caught up afterwards, in order), and right
 * after the start the root helper makes a backup (`posteulen-maintenance-backup.path`). Only the
 * admin panel keeps working. The days of a maintenance count as active days for every account
 * that was active when it began (9.10, 9.1.5).
 *
 * The state follows from the time alone: every request and every run of the queue first catches
 * up with a start or end that is due (`sync`); a timer only makes sure this also happens when
 * nobody asks.
 *
 * v3.3.5: the app and the panel process both watch the plan in the database (SPEC 3). Whoever
 * notices a due start or end first writes it; each process then does its own part once it sees the
 * change: the app cuts off the open apps and wakes the world again, the panel asks the root helper
 * for the backup.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ACCOUNT, MAINTENANCE, OPERATIONS, TIME } from '@posteulen/shared/constants.ts';
import type { Context } from '../context.ts';
import type { Database } from '../db/database.ts';
import { HttpError } from '../http/errors.ts';
import { utcDay } from '../security/ids.ts';
import { ACTIVE_DAY_SQL } from '../contacts/model.ts';
import { logError } from './error-log.ts';

export type MaintenanceState = 'planned' | 'active' | 'done';
export type BackupState = 'none' | 'requested' | 'ok' | 'failed';

interface Row {
  readonly announce_at: number;
  readonly starts_at: number;
  readonly ends_at: number;
  readonly state: MaintenanceState;
  readonly started_at: number | null;
  readonly ended_at: number | null;
  readonly backup: BackupState;
  readonly backup_at: number | null;
}

/** What the app and the control centre learn (public, without login). */
export interface MaintenanceStatus {
  /** none: nothing announced; announced: the banner; active: the notice instead of the app. */
  readonly phase: 'none' | 'announced' | 'active';
  readonly startsAt: number | null;
  readonly endsAt: number | null;
}

/** What the admin panel shows. */
export interface MaintenanceAdminView {
  readonly state: MaintenanceState | null;
  readonly announceAt: number | null;
  readonly startsAt: number | null;
  readonly endsAt: number | null;
  readonly startedAt: number | null;
  readonly endedAt: number | null;
  readonly backup: BackupState;
  readonly backupAt: number | null;
  readonly maxHours: number;
  readonly maxAheadDays: number;
  readonly announceDefaultHours: number;
}

export interface MaintenancePlan {
  /** null: now. */
  readonly startsAt: number | null;
  readonly endsAt: number;
  /** null: right away (at once with the plan). */
  readonly announceAt: number | null;
}

/** Paths of the user and bots APIs that stay reachable during a maintenance. */
const OPEN_PATHS = new Set(['/api/maintenance', '/api/health', '/api/version']);

function readRow(db: Database): Row | undefined {
  return db.get<Row>('SELECT * FROM maintenance WHERE id = 1');
}

/** v2.0.2: the root helper reports the backup of a maintenance (`posteulen-cli`). */
export function setMaintenanceBackup(db: Database, state: 'ok' | 'failed', now: number): boolean {
  const changed =
    db.run(
      "UPDATE maintenance SET backup = ?, backup_at = ? WHERE id = 1 AND backup = 'requested'",
      state,
      now,
    ).changes === 1;
  if (changed && state === 'failed') {
    logError(
      db,
      {
        component: 'Wartungsmodus',
        severity: 'error',
        what: 'Die Sicherung zu Beginn der Wartung ist fehlgeschlagen.',
        cause: 'Siehe „journalctl -u posteulen-maintenance-backup“ auf dem Server.',
        action:
          'Vor Arbeiten an der Datenbank von Hand sichern: „sudo systemctl start posteulen-backup“.',
      },
      now,
    );
  }
  return changed;
}

export class Maintenance {
  private readonly ctx: Context;
  private row: Row | undefined;
  private timer: NodeJS.Timeout | undefined;
  private running = false;
  /** Work that waits for the end of the running maintenance (start-up steps of the world). */
  private waiting: (() => void)[] = [];

  constructor(ctx: Context) {
    this.ctx = ctx;
    this.row = readRow(ctx.db);
  }

  /** Starts watching the time (server start); a running maintenance keeps the queue resting. */
  start(): void {
    this.running = true;
    this.sync(this.ctx.now());
    // It began while the panel process was not running: the backup is still to be asked for.
    if (this.row?.state === 'active' && this.row.backup === 'requested')
      this.requestBackup(this.ctx.now());
    this.arm();
  }

  /** The other process changed the plan: look again now. */
  refresh(): void {
    this.sync(this.ctx.now());
    this.arm();
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
  }

  /** True while the maintenance runs (after catching up with a due start or end). */
  active(now: number = this.ctx.now()): boolean {
    this.sync(now);
    return this.row?.state === 'active';
  }

  /** Runs `work` once the running maintenance has ended (at once if none runs). */
  afterEnd(work: () => void): void {
    if (this.active()) this.waiting.push(work);
    else work();
  }

  /** Requests to the user and bots APIs that are refused now. */
  blocks(url: string | undefined, now: number = this.ctx.now()): boolean {
    return this.active(now) && !(url !== undefined && OPEN_PATHS.has(url));
  }

  /** The planned end of the running maintenance (for the answer `503 maintenance`). */
  endsAt(): number | null {
    return this.row?.state === 'active' ? this.row.ends_at : null;
  }

  status(now: number = this.ctx.now()): MaintenanceStatus {
    this.sync(now);
    const row = this.row;
    if (row?.state === 'active')
      return { phase: 'active', startsAt: row.starts_at, endsAt: row.ends_at };
    if (row?.state === 'planned' && now >= row.announce_at)
      return { phase: 'announced', startsAt: row.starts_at, endsAt: row.ends_at };
    return { phase: 'none', startsAt: null, endsAt: null };
  }

  adminView(now: number = this.ctx.now()): MaintenanceAdminView {
    this.sync(now);
    const row = this.row;
    return {
      state: row?.state ?? null,
      announceAt: row?.announce_at ?? null,
      startsAt: row?.starts_at ?? null,
      endsAt: row?.ends_at ?? null,
      startedAt: row?.started_at ?? null,
      endedAt: row?.ended_at ?? null,
      backup: row?.backup ?? 'none',
      backupAt: row?.backup_at ?? null,
      maxHours: MAINTENANCE.MAX_HOURS,
      maxAheadDays: MAINTENANCE.MAX_AHEAD_DAYS,
      announceDefaultHours: MAINTENANCE.ANNOUNCE_DEFAULT_HOURS,
    };
  }

  /**
   * Plans a maintenance or changes the planned one. While one runs, only its end can move (not
   * before now, at most MAX_HOURS after its start). Errors: `maintenance_period`,
   * `maintenance_too_long`, `maintenance_too_far`.
   */
  plan(input: MaintenancePlan, now: number = this.ctx.now()): void {
    this.sync(now);
    const current = this.row;
    if (current?.state === 'active') {
      const started = current.started_at ?? current.starts_at;
      if (input.endsAt <= now) throw new HttpError(400, 'maintenance_period');
      if (input.endsAt - started > MAINTENANCE.MAX_HOURS * TIME.HOUR)
        throw new HttpError(400, 'maintenance_too_long');
      this.ctx.db.run('UPDATE maintenance SET ends_at = ? WHERE id = 1', input.endsAt);
      this.changed();
      return;
    }
    // A start up to a minute in the past counts as now (the form needs a moment).
    const startsAt =
      input.startsAt === null || input.startsAt <= now + TIME.MINUTE
        ? now
        : Math.round(input.startsAt);
    if (input.startsAt !== null && input.startsAt < now - TIME.MINUTE)
      throw new HttpError(400, 'maintenance_period');
    const endsAt = Math.round(input.endsAt);
    if (endsAt <= startsAt) throw new HttpError(400, 'maintenance_period');
    if (endsAt - startsAt > MAINTENANCE.MAX_HOURS * TIME.HOUR)
      throw new HttpError(400, 'maintenance_too_long');
    if (startsAt - now > MAINTENANCE.MAX_AHEAD_DAYS * TIME.DAY)
      throw new HttpError(400, 'maintenance_too_far');
    const announceAt = Math.min(
      startsAt,
      Math.max(now, input.announceAt === null ? now : Math.round(input.announceAt)),
    );
    this.ctx.db.run(
      `INSERT INTO maintenance (id, announce_at, starts_at, ends_at, state, backup)
       VALUES (1, ?, ?, ?, 'planned', 'none')
       ON CONFLICT (id) DO UPDATE SET announce_at = excluded.announce_at,
         starts_at = excluded.starts_at, ends_at = excluded.ends_at, state = 'planned',
         started_at = NULL, ended_at = NULL, backup = 'none', backup_at = NULL`,
      announceAt,
      startsAt,
      endsAt,
    );
    this.changed();
    this.sync(now);
  }

  /** Cancels a planned maintenance (`409 maintenance_none` if there is none). */
  cancel(now: number = this.ctx.now()): void {
    this.sync(now);
    if (this.row?.state !== 'planned') throw new HttpError(409, 'maintenance_none');
    this.ctx.db.run('DELETE FROM maintenance WHERE id = 1');
    this.changed();
  }

  /** Ends the running maintenance now (`409 maintenance_none` if none runs). */
  endNow(now: number = this.ctx.now()): void {
    this.sync(now);
    if (this.row?.state !== 'active') throw new HttpError(409, 'maintenance_none');
    this.finish(now);
  }

  /** Catches up with a start or end that is due, also with one the other process wrote. */
  sync(now: number): void {
    this.look(now);
    const row = this.row;
    if (!row) return;
    if (row.state === 'planned' && now >= row.starts_at) this.begin(row, now);
    const after = this.row;
    if (after?.state === 'active' && now >= after.ends_at) this.finish(after.ends_at);
  }

  /** Reads the plan and does this process's part of what has changed since the last look. */
  private look(now: number): void {
    const before = this.row;
    this.row = readRow(this.ctx.db);
    const running = (row: Row | undefined) => (row?.state === 'active' ? row.started_at : null);
    if (running(before) === running(this.row)) return;
    if (running(before) !== null) this.ended();
    if (running(this.row) !== null) this.begun(now);
  }

  private begin(row: Row, now: number): void {
    const startedAt = Math.max(row.starts_at, Math.min(now, row.ends_at));
    this.ctx.db.atomic(() =>
      this.ctx.db.run(
        "UPDATE maintenance SET state = 'active', started_at = ?, backup = 'requested', backup_at = ? WHERE id = 1 AND state = 'planned'",
        startedAt,
        now,
      ),
    );
    this.look(now);
  }

  private begun(now: number): void {
    // The apps learn it at once, then every live connection ends (the users are cut off).
    this.ctx.hub.notifyAll('maintenance');
    this.ctx.hub.closeAll();
    if (this.row?.backup === 'requested') this.requestBackup(now);
  }

  /**
   * On a server the root helper makes the backup (a file the path unit watches). Only the panel
   * process can ask for it.
   */
  private requestBackup(now: number): void {
    if (this.ctx.config.env !== 'production' || !this.ctx.panelDb) return;
    const file = this.ctx.config.maintenanceBackupFile;
    try {
      const temporary = path.join(path.dirname(file), `.maintenance-backup.${process.pid}`);
      fs.writeFileSync(temporary, `${now}\n`, { mode: 0o644 });
      fs.renameSync(temporary, file);
    } catch (error) {
      setMaintenanceBackup(this.ctx.db, 'failed', now);
      logError(
        this.ctx.db,
        {
          component: 'Wartungsmodus',
          severity: 'warning',
          what: 'Die Sicherung zu Beginn der Wartung konnte nicht angestoßen werden.',
          cause: error instanceof Error ? error.message : 'Unbekannt.',
          action: 'Von Hand sichern: „sudo systemctl start posteulen-backup“.',
        },
        now,
      );
    }
  }

  private finish(at: number): void {
    const row = this.row;
    if (!row) return;
    const started = row.started_at ?? row.starts_at;
    // The end and the active days in one step (inside the transaction of a request or of the
    // queue if there is one, else in its own): a crash in between must not lose active days.
    this.ctx.db.atomic(() => {
      const ended = this.ctx.db.run(
        "UPDATE maintenance SET state = 'done', ended_at = ? WHERE id = 1 AND state = 'active'",
        at,
      ).changes;
      if (ended === 1) countAsActive(this.ctx.db, started, at);
    });
    this.look(at);
  }

  private ended(): void {
    // The world lives in the process of the app: the panel only tells it to look.
    if (this.ctx.panelDb) {
      this.ctx.hub.notifyAll('maintenance');
      this.arm();
      return;
    }
    // Everything that fell due meanwhile now runs, in order – the queue, the replies of the
    // bots and the pushes that waited (SPEC 13 item 17).
    const waiting = this.waiting;
    this.waiting = [];
    queueMicrotask(() => {
      for (const work of waiting) {
        try {
          work();
        } catch (error) {
          logError(
            this.ctx.db,
            {
              component: 'Wartungsmodus',
              severity: 'error',
              what: 'Ein Schritt nach dem Ende der Wartung ist fehlgeschlagen.',
              cause: error instanceof Error ? error.message : 'Unerwarteter Fehler.',
              action: 'Wird beim nächsten Start des Dienstes erneut versucht. Bitte melden.',
            },
            this.ctx.now(),
          );
        }
      }
      this.ctx.queue.wake();
      this.ctx.botReplies.kick();
      this.ctx.centralBots.kick();
      this.ctx.push.resendPending(this.ctx.now());
    });
    this.arm();
  }

  /** After a change by the admin: the banner of open apps (and the plan of the app), the timer. */
  private changed(): void {
    this.look(this.ctx.now());
    this.ctx.hub.notifyAll('maintenance');
    this.arm();
  }

  /** Wakes up at the next announcement, start or end (at the latest after an hour). */
  private arm(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.running) return;
    const row = this.row;
    if (!row || row.state === 'done') return;
    const now = this.ctx.now();
    const next = [row.announce_at, row.starts_at, row.ends_at].filter((at) => at > now);
    const due = next.length > 0 ? Math.min(...next) : now;
    const delay = Math.max(0, Math.min(OPERATIONS.WORKER_MAX_SLEEP_MS, due - now));
    this.timer = setTimeout(() => {
      this.timer = undefined;
      const before = this.row?.state;
      const announced = this.row ? this.ctx.now() >= this.row.announce_at : false;
      this.sync(this.ctx.now());
      // The banner appears in open apps at the moment of the announcement.
      if (before === 'planned' && this.row?.state === 'planned' && announced)
        this.ctx.hub.notifyAll('maintenance');
      this.arm();
    }, delay);
    this.timer.unref?.();
  }
}

/**
 * The days of a maintenance count as active days (SPEC 9.10, 9.1.5) for every account that was
 * active when it began: the day log marks them active, and inactivity counts from the last one.
 */
function countAsActive(db: Database, from: number, to: number): void {
  const first = utcDay(from);
  const last = utcDay(Math.max(from, to - 1));
  const days: string[] = [];
  for (let at = Date.parse(`${first}T00:00:00Z`); utcDay(at) <= last; at += TIME.DAY)
    days.push(utcDay(at));
  const since = utcDay(from - ACCOUNT.INACTIVE_AFTER_DAYS * TIME.DAY);
  const users = db.all<{ id: string }>(
    `SELECT u.id FROM users u WHERE u.state != 'deleting' AND ${ACTIVE_DAY_SQL('u')} >= ?`,
    since,
  );
  for (const user of users) {
    for (const day of days) {
      db.run(
        `INSERT INTO activity_days (user_id, day, active) VALUES (?, ?, 1)
         ON CONFLICT (user_id, day) DO UPDATE SET active = 1`,
        user.id,
        day,
      );
    }
    db.run(
      'UPDATE users SET idle_ref = ? WHERE id = ? AND (idle_ref IS NULL OR idle_ref < ?)',
      last,
      user.id,
      last,
    );
  }
}
