<script lang="ts">
  /**
   * v2.0.2: the maintenance mode (SPEC 13 item 17) – plan a maintenance with announcement, start
   * and end (or start it at once), change or cancel it, end a running one early. While it runs,
   * only this panel works; right after the start the server makes a backup.
   */
  import { onMount } from 'svelte';
  import { fill, locale, t } from './lib/i18n.svelte.ts';
  import { api } from './lib/api.ts';
  import { message } from './lib/messages.ts';

  interface View {
    state: 'planned' | 'active' | 'done' | null;
    announceAt: number | null;
    startsAt: number | null;
    endsAt: number | null;
    startedAt: number | null;
    endedAt: number | null;
    backup: 'none' | 'requested' | 'ok' | 'failed';
    backupAt: number | null;
    maxHours: number;
    maxAheadDays: number;
    announceDefaultHours: number;
  }

  const HOUR = 60 * 60 * 1000;
  const pad = (n: number) => String(n).padStart(2, '0');
  const local = (ms: number): string => {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const time = (ms: number): string =>
    new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(ms),
    );

  let view = $state<View | null>(null);
  let now = $state(false);
  let start = $state(local(Date.now() + 3 * 24 * HOUR));
  let end = $state(local(Date.now() + 3 * 24 * HOUR + 2 * HOUR));
  let announce = $state(local(Date.now() + 24 * HOUR));
  let busy = $state(false);
  let error = $state<string | null>(null);
  let saved = $state(false);

  /** Fills the form from a planned or running maintenance. */
  function take(next: View): void {
    view = next;
    if (next.state === 'planned' || next.state === 'active') {
      if (next.startsAt !== null) start = local(next.startsAt);
      if (next.endsAt !== null) end = local(next.endsAt);
      if (next.announceAt !== null) announce = local(next.announceAt);
      now = false;
    }
  }

  async function load(): Promise<void> {
    try {
      take(await api<View>('GET', '/api/maintenance'));
    } catch (caught) {
      error = message(caught);
    }
  }

  onMount(() => {
    void load();
  });

  /** v2.0.2: the announcement follows the start (default 48 hours before) until changed. */
  function startChanged(): void {
    if (view?.state === 'planned') return;
    const at = new Date(start).getTime();
    if (Number.isFinite(at))
      announce = local(Math.max(Date.now(), at - (view?.announceDefaultHours ?? 48) * HOUR));
  }

  async function run(work: () => Promise<View>): Promise<void> {
    if (busy) return;
    busy = true;
    error = null;
    saved = false;
    try {
      take(await work());
      saved = true;
    } catch (caught) {
      error = message(caught);
    } finally {
      busy = false;
    }
  }

  function save(event: SubmitEvent): void {
    event.preventDefault();
    if (now && view?.state !== 'active' && !confirm(t.admin.maintenanceConfirmNow)) return;
    void run(() =>
      api<View>('PUT', '/api/maintenance', {
        startsAt: now ? null : new Date(start).getTime(),
        endsAt: new Date(end).getTime(),
        announceAt: now ? null : new Date(announce).getTime(),
      }),
    );
  }

  const running = $derived(view?.state === 'active');
  const planned = $derived(view?.state === 'planned');
</script>

<section class="card" aria-labelledby="maintenance-title" data-testid="maintenance">
  <h2 id="maintenance-title">{t.admin.maintenanceTitle}</h2>
  <p>{t.admin.maintenanceIntro}</p>
  {#if view}
    <p>
      {fill(t.admin.maintenanceLimits, { hours: view.maxHours, days: view.maxAheadDays })}
    </p>
    <p class="state" role="status">
      {#if running && view.startedAt !== null && view.endsAt !== null}
        <strong>
          {fill(t.admin.maintenanceActive, {
            start: time(view.startedAt),
            end: time(view.endsAt),
          })}
        </strong>
      {:else if planned && view.startsAt !== null && view.endsAt !== null && view.announceAt !== null}
        {fill(t.admin.maintenancePlanned, {
          start: time(view.startsAt),
          end: time(view.endsAt),
          announce: time(view.announceAt),
        })}
      {:else if view.state === 'done' && view.startedAt !== null && view.endedAt !== null}
        {fill(t.admin.maintenanceDone, { start: time(view.startedAt), end: time(view.endedAt) })}
      {:else}
        {t.admin.maintenanceNone}
      {/if}
    </p>
    {#if view.state === 'active' || view.state === 'done'}
      <p class="backup" data-testid="maintenance-backup">
        {#if view.backup === 'ok' && view.backupAt !== null}
          {fill(t.admin.maintenanceBackupOk, { time: time(view.backupAt) })}
        {:else if view.backup === 'failed'}
          <span class="error">{t.admin.maintenanceBackupFailed}</span>
        {:else if view.backup === 'requested'}
          {t.admin.maintenanceBackupRequested}
        {/if}
      </p>
    {/if}
    <form onsubmit={save}>
      {#if !running}
        <label class="check">
          <input type="checkbox" bind:checked={now} />
          {t.admin.maintenanceStartNow}
        </label>
        {#if !now}
          <label for="maintenance-start">{t.admin.maintenanceStart}</label>
          <input
            id="maintenance-start"
            type="datetime-local"
            bind:value={start}
            onchange={startChanged}
            required
          />
          <label for="maintenance-announce">{t.admin.maintenanceAnnounce}</label>
          <input id="maintenance-announce" type="datetime-local" bind:value={announce} required />
        {/if}
      {/if}
      <label for="maintenance-end">{t.admin.maintenanceEnd}</label>
      <input id="maintenance-end" type="datetime-local" bind:value={end} required />
      {#if error}<p class="error" role="alert">⚠ {error}</p>{/if}
      {#if saved}<p role="status">{t.admin.maintenanceSaved}</p>{/if}
      <div class="buttons">
        <button class="button" type="submit" disabled={busy}>
          {running
            ? t.admin.maintenanceChangeEnd
            : planned
              ? t.admin.maintenanceSave
              : t.admin.maintenancePlan}
        </button>
        {#if planned}
          <button
            class="button secondary"
            type="button"
            disabled={busy}
            onclick={() => void run(() => api<View>('DELETE', '/api/maintenance'))}
          >
            {t.admin.maintenanceCancel}
          </button>
        {/if}
        {#if running}
          <button
            class="button secondary"
            type="button"
            disabled={busy}
            onclick={() => void run(() => api<View>('POST', '/api/maintenance/end', {}))}
          >
            {t.admin.maintenanceEndNow}
          </button>
        {/if}
      </div>
    </form>
  {:else if error}
    <p class="error" role="alert">⚠ {error}</p>
  {/if}
</section>

<style>
  section {
    margin-bottom: 1.5rem;
  }

  input[type='datetime-local'] {
    display: block;
    width: 100%;
    max-width: 30rem;
    min-height: 2.75rem;
    font: inherit;
    padding: 0.5rem 0.75rem;
    margin-bottom: 0.75rem;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    margin-bottom: 0.5rem;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .error {
    color: var(--seal);
    font-weight: 700;
  }
</style>
