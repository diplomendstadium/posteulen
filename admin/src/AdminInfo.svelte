<script lang="ts">
  /**
   * v1.5.3: admin info (SPEC 13 item 16) – up to three players, by name, for good or until a point
   * in time, get news from this panel as system messages. The list shows only the players who get
   * it now; each can be ended at once. The player gets a system message both times.
   */
  import { onMount } from 'svelte';
  import { t, fill, locale } from './lib/i18n.svelte.ts';
  import { api } from './lib/api.ts';
  import { message } from './lib/messages.ts';
  import { ADMIN_INFO } from '@posteulen/shared/constants.ts';

  interface Entry {
    name: string;
    since: number;
    until: number | null;
  }

  let players = $state<Entry[]>([]);
  let name = $state('');
  let duration = $state<'forever' | 'until'>('forever');
  let until = $state('');
  let done = $state<string | null>(null);
  let error = $state<string | null>(null);
  let busy = $state(false);

  const time = (ms: number): string =>
    new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(ms),
    );

  async function load(): Promise<void> {
    try {
      players = (await api<{ players: Entry[] }>('GET', '/api/admin-info')).players;
    } catch (caught) {
      error = message(caught);
    }
  }

  onMount(() => {
    void load();
  });

  async function grant(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (busy || name.trim() === '') return;
    error = null;
    done = null;
    // The field holds the local time of this device (datetime-local).
    const end = duration === 'until' ? new Date(until).getTime() : null;
    if (end !== null && !(end > Date.now())) {
      error = t.admin.privilegedPast;
      return;
    }
    busy = true;
    try {
      const entry = await api<Entry>('POST', '/api/admin-info', { name: name.trim(), until: end });
      done = fill(t.admin.adminInfoGranted, { name: entry.name });
      name = '';
      await load();
    } catch (caught) {
      error = message(caught);
    } finally {
      busy = false;
    }
  }

  async function revoke(entry: Entry): Promise<void> {
    if (!confirm(fill(t.admin.adminInfoRevokeConfirm, { name: entry.name }))) return;
    error = null;
    done = null;
    await api('POST', '/api/admin-info/revoke', { name: entry.name }).catch(
      (caught: unknown) => (error = message(caught)),
    );
    await load();
  }
</script>

<section class="card" aria-labelledby="admin-info-title">
  <h2 id="admin-info-title">{t.admin.adminInfoTitle}</h2>
  <p>{t.admin.adminInfoIntro}</p>
  {#if players.length >= ADMIN_INFO.MAX_RECIPIENTS}
    <p class="hint" data-testid="admin-info-full">{t.admin.adminInfoFull}</p>
  {:else}
    <form onsubmit={grant}>
      <label for="admin-info-name">{t.admin.privilegedName}</label>
      <input
        id="admin-info-name"
        type="text"
        bind:value={name}
        maxlength="40"
        autocomplete="off"
        spellcheck="false"
      />
      <fieldset>
        <legend>{t.admin.privilegedDuration}</legend>
        <label>
          <input type="radio" value="forever" bind:group={duration} />
          {t.admin.privilegedForever}
        </label>
        <label>
          <input type="radio" value="until" bind:group={duration} />
          {t.admin.privilegedUntilOption}
        </label>
      </fieldset>
      {#if duration === 'until'}
        <label for="admin-info-until">{t.admin.privilegedUntil}</label>
        <input id="admin-info-until" type="datetime-local" bind:value={until} required />
      {/if}
      <p>
        <button class="button" type="submit" disabled={busy}>{t.admin.adminInfoGrant}</button>
      </p>
    </form>
  {/if}
  {#if error}<p class="error" role="alert">⚠ {error}</p>{/if}
  {#if done}<p role="status">{done}</p>{/if}
  {#if players.length === 0}
    <p>{t.admin.adminInfoNone}</p>
  {:else}
    <ul class="list" data-testid="admin-info-list">
      {#each players as entry (entry.name)}
        <li>
          <span>
            {fill(t.admin.privilegedEntry, {
              name: entry.name,
              since: time(entry.since),
              until:
                entry.until === null
                  ? t.admin.privilegedEntryForever
                  : fill(t.admin.privilegedEntryUntil, { until: time(entry.until) }),
            })}
          </span>
          <button class="button secondary" type="button" onclick={() => void revoke(entry)}>
            {t.admin.privilegedRevoke}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  section {
    margin-bottom: 1.5rem;
  }

  fieldset {
    border: none;
    padding: 0;
    margin: 0.75rem 0;
  }

  fieldset label {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-right: 1.25rem;
    font-weight: 400;
  }

  .hint {
    color: var(--ink-soft);
  }

  .list {
    list-style: none;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }

  .list li {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: center;
    justify-content: space-between;
  }
</style>
