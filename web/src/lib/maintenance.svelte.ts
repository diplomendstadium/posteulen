/**
 * v2.0.2: the maintenance mode (SPEC 13 item 17). The app asks for the status once when it
 * starts and again when the server hints at a change (SSE topic `maintenance`) or answers
 * `503 maintenance`. From the announcement on, a banner that cannot be closed says when the owl
 * post office closes; during the maintenance the notice replaces the app. No polling: one timer
 * looks again at the planned start or end (spread over a minute, so not every app asks at once).
 */
import { MAINTENANCE } from '@posteulen/shared/constants.ts';

export type MaintenancePhase = 'none' | 'announced' | 'active';

export const maintenance = $state<{
  phase: MaintenancePhase;
  startsAt: number | null;
  endsAt: number | null;
}>({ phase: 'none', startsAt: null, endsAt: null });

/** Timers fire at the latest after a day (longer delays do not work in browsers). */
const MAX_DELAY_MS = 24 * 60 * 60 * 1000;

let timer: ReturnType<typeof setTimeout> | undefined;

function arm(): void {
  if (timer) clearTimeout(timer);
  timer = undefined;
  const at =
    maintenance.phase === 'announced'
      ? maintenance.startsAt
      : maintenance.phase === 'active'
        ? maintenance.endsAt
        : null;
  if (at === null) return;
  const spread = Math.floor(Math.random() * MAINTENANCE.RECHECK_SPREAD_MS);
  const delay = Math.min(MAX_DELAY_MS, Math.max(1000, at - Date.now() + spread));
  timer = setTimeout(() => void checkMaintenance(), delay);
}

function apply(phase: MaintenancePhase, startsAt: number | null, endsAt: number | null): void {
  const wasActive = maintenance.phase === 'active';
  maintenance.phase = phase;
  maintenance.startsAt = startsAt;
  maintenance.endsAt = endsAt;
  arm();
  // Over: start afresh, so everything (also the live connection) comes back cleanly.
  if (wasActive && phase !== 'active') location.reload();
}

/** Asks the server (without login; also on the start page). */
export async function checkMaintenance(): Promise<void> {
  try {
    const response = await fetch('/api/maintenance', {
      headers: { 'x-posteulen': '1' },
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok) return;
    const data = (await response.json()) as {
      phase?: unknown;
      startsAt?: unknown;
      endsAt?: unknown;
    };
    const phase: MaintenancePhase =
      data.phase === 'announced' || data.phase === 'active' ? data.phase : 'none';
    apply(
      phase,
      typeof data.startsAt === 'number' ? data.startsAt : null,
      typeof data.endsAt === 'number' ? data.endsAt : null,
    );
  } catch {
    // Offline: the next request or start of the app asks again.
  }
}

/** A request was refused with `503 maintenance`: the notice takes over at once. */
export function enterMaintenance(endsAt: number | null): void {
  if (maintenance.phase === 'active' && maintenance.endsAt === endsAt) return;
  apply('active', maintenance.startsAt, endsAt);
}
