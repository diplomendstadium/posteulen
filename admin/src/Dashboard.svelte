<script lang="ts">
  import { onMount } from 'svelte';
  import { t, fill } from './lib/i18n.svelte.ts';
  import { locale } from './lib/i18n.svelte.ts';
  import { api } from './lib/api.ts';
  import { message } from './lib/messages.ts';
  import PasswordForm from './PasswordForm.svelte';
  import TwoFactor from './TwoFactor.svelte';
  import Operations from './Operations.svelte';
  import AiSettings from './AiSettings.svelte';
  import Vouchers from './Vouchers.svelte';
  import Privileged from './Privileged.svelte';
  import AdminInfo from './AdminInfo.svelte';
  import Feedback from './Feedback.svelte';
  import Banners from './Banners.svelte';
  import Maintenance from './Maintenance.svelte';
  import Tor from './Tor.svelte';
  import ServerLoad from './ServerLoad.svelte';
  import Storage from './Storage.svelte';
  import DiagnosisReports, { type Report } from './DiagnosisReports.svelte';
  import { copyText } from './lib/clipboard.ts';

  type Mode = 'closed' | 'invite' | 'open';
  interface Invite {
    id: string;
    hint: string;
    expiresAt: number;
  }
  interface Entry {
    id: number;
    at: number;
    component: string;
    severity: 'info' | 'warning' | 'error';
    what: string;
    cause: string;
    action: string;
    read: boolean;
    /** v0.6.1: how often the same message occurred, and when last. */
    count: number;
    lastAt: number;
    /** v3.3.0: voluntary error reports of this entry (SPEC 13 item 7). */
    diagnosis?: { caseId: string | null; reports: Report[] };
  }

  let mode = $state<Mode>('closed');
  /** v1.4.2: open registration takes invite codes only while the disk is nearly full. */
  let storageFull = $state(false);
  let modeSaved = $state(false);
  let invites = $state<Invite[]>([]);
  let fresh = $state<{ code: string; expiresAt: number } | null>(null);
  let entries = $state<Entry[]>([]);
  let error = $state<string | null>(null);
  let passwordChanged = $state(false);
  /** v3.3.0: "Alle Fehlermeldungen kopieren" – feedback, or the text to copy by hand. */
  let copiedAll = $state<string | null>(null);
  let manualCopy = $state<string | null>(null);
  let manualField = $state<HTMLTextAreaElement | null>(null);

  async function copyAll(): Promise<void> {
    copiedAll = manualCopy = null;
    try {
      const { text } = await api<{ text: string }>('GET', '/api/errors/export');
      const count = /, (\d+) Einträge/.exec(text)?.[1] ?? '0';
      if (await copyText(text)) copiedAll = fill(t.admin.diagCopiedAll, { count });
      else {
        manualCopy = text;
        copiedAll = t.admin.diagCopyManual;
      }
    } catch (caught) {
      error = message(caught);
    }
  }

  $effect(() => {
    if (manualCopy !== null && manualField) {
      manualField.focus();
      manualField.select();
    }
  });

  const time = (ms: number): string =>
    new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(ms),
    );

  async function load(): Promise<void> {
    try {
      const registration = await api<{ mode: Mode; storageFull?: boolean }>(
        'GET',
        '/api/settings/registration',
      );
      mode = registration.mode;
      storageFull = registration.storageFull === true;
      invites = (await api<{ invites: Invite[] }>('GET', '/api/invites')).invites;
      entries = (await api<{ entries: Entry[] }>('GET', '/api/errors')).entries;
    } catch (caught) {
      error = message(caught);
    }
  }

  onMount(() => {
    void load();
  });

  async function saveMode(event: Event): Promise<void> {
    const value = (event.currentTarget as HTMLSelectElement).value as Mode;
    try {
      mode = (await api<{ mode: Mode }>('PUT', '/api/settings/registration', { mode: value })).mode;
      modeSaved = true;
    } catch (caught) {
      error = message(caught);
    }
  }

  async function createInvite(): Promise<void> {
    try {
      fresh = await api<{ code: string; expiresAt: number }>('POST', '/api/invites', {});
      await load();
    } catch (caught) {
      error = message(caught);
    }
  }

  async function revoke(id: string): Promise<void> {
    await api('DELETE', `/api/invites/${id}`).catch((caught: unknown) => (error = message(caught)));
    await load();
  }

  async function markRead(id: number): Promise<void> {
    await api('PATCH', `/api/errors/${id}`, { read: true }).catch(
      (caught: unknown) => (error = message(caught)),
    );
    await load();
  }

  async function remove(id: number): Promise<void> {
    await api('DELETE', `/api/errors/${id}`).catch((caught: unknown) => (error = message(caught)));
    await load();
  }
</script>

{#if error}<p class="error" role="alert">⚠ {error}</p>{/if}

<!-- v1.2.1: the server dashboard at the very top; v1.4.2 the free space for the database. -->
<ServerLoad />
<Storage />

<Operations />

<!-- v2.0.2: the maintenance mode (SPEC 13 item 17). -->
<Maintenance />

<Banners />

<AiSettings />

<Tor />

<section class="card" aria-labelledby="reg-title">
  <h2 id="reg-title">{t.admin.registrationTitle}</h2>
  <select aria-labelledby="reg-title" value={mode} onchange={(event) => void saveMode(event)}>
    <option value="closed">{t.admin.modeClosed}</option>
    <option value="invite">{t.admin.modeInvite}</option>
    <option value="open">{t.admin.modeOpen}</option>
  </select>
  {#if modeSaved}<p role="status">✔ {t.admin.modeSaved}</p>{/if}
  {#if storageFull && mode === 'open'}<p class="hint" data-testid="registration-storage">
      {t.admin.registrationStorage}
    </p>{/if}
</section>

<section class="card" aria-labelledby="inv-title">
  <h2 id="inv-title">{t.admin.invitesTitle}</h2>
  <p>{t.admin.invitesIntro}</p>
  <button class="button" type="button" onclick={() => void createInvite()}>
    {t.admin.inviteCreate}
  </button>
  {#if fresh}
    <p class="code" role="status">
      {fill(t.admin.inviteNew, { code: fresh.code, until: time(fresh.expiresAt) })}
    </p>
  {/if}
  {#if invites.length === 0}
    <p>{t.admin.invitesNone}</p>
  {:else}
    <ul class="list">
      {#each invites as invite (invite.id)}
        <li>
          <span>
            {fill(t.admin.inviteHint, { hint: invite.hint, until: time(invite.expiresAt) })}
          </span>
          <button class="button secondary" type="button" onclick={() => void revoke(invite.id)}>
            {t.admin.inviteRevoke}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<Vouchers />
<Privileged />
<AdminInfo />

<section class="card" aria-labelledby="err-title">
  <h2 id="err-title">{t.admin.errorsTitle}</h2>
  <!-- v3.3.0: every entry with every error report, whatever is shown or expanded here. -->
  <p class="copy-all">
    <button class="button secondary" type="button" onclick={() => void copyAll()}>
      {t.admin.diagCopyAll}
    </button>
  </p>
  {#if copiedAll}<p role="status" data-testid="copy-all-result">{copiedAll}</p>{/if}
  {#if manualCopy !== null}
    <label for="copy-all-text">{t.admin.diagCopyManualLabel}</label>
    <textarea id="copy-all-text" readonly rows="10" bind:this={manualField} value={manualCopy}
    ></textarea>
  {/if}
  {#if entries.length === 0}
    <p>{t.admin.errorsNone}</p>
  {:else}
    <ul class="list errors">
      {#each entries as entry (entry.id)}
        <li>
          <div>
            <p class="what">
              <strong>{t.admin[`severity_${entry.severity}`]}</strong> · {time(entry.at)} · {entry.component}
              {#if !entry.read}<span class="badge">{t.admin.unread}</span>{/if}
              {#if entry.diagnosis}<span class="badge">{t.admin.diagBadge}</span>{/if}
            </p>
            {#if entry.count > 1}<p class="repeated">
                {fill(t.admin.errorRepeated, { count: entry.count, time: time(entry.lastAt) })}
              </p>{/if}
            <p>{entry.what}</p>
            <p><strong>{t.admin.errorCause}:</strong> {entry.cause}</p>
            <p><strong>{t.admin.errorAction}:</strong> {entry.action}</p>
          </div>
          <div class="buttons">
            {#if !entry.read}<button
                class="button secondary"
                type="button"
                onclick={() => void markRead(entry.id)}
              >
                {t.admin.errorRead}
              </button>{/if}
            <button class="button secondary" type="button" onclick={() => void remove(entry.id)}>
              {t.admin.errorDelete}
            </button>
          </div>
          {#if entry.diagnosis}
            <div class="report">
              <DiagnosisReports caseId={entry.diagnosis.caseId} reports={entry.diagnosis.reports} />
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<section class="card" aria-labelledby="pw-title">
  <h2 id="pw-title">{t.admin.passwordTitle}</h2>
  <PasswordForm ondone={() => (passwordChanged = true)} />
  {#if passwordChanged}<p role="status">✔ {t.admin.changed}</p>{/if}
</section>

<!-- v1.4.3: two-factor sign-in right below the password (SPEC 5.11). -->
<TwoFactor command="admin-reset" />

<!-- v0.7.1: last item: messages of users, without sender. -->
<Feedback />

<style>
  section {
    margin-bottom: 1.5rem;
  }

  select {
    min-height: 2.75rem;
    font: inherit;
    padding: 0.25rem 0.5rem;
  }

  .list {
    list-style: none;
    padding: 0;
  }

  .list li {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    align-items: center;
    padding: 0.5rem 0;
    border-top: 1px solid var(--line);
  }

  .errors li {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .errors .report {
    flex-basis: 100%;
  }

  .errors p {
    margin: 0 0 0.25rem;
  }

  .errors li > div:first-child {
    flex: 1;
    min-width: 0;
  }

  textarea {
    display: block;
    width: 100%;
    font: inherit;
    font-family: monospace;
  }

  .buttons {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .code {
    font-weight: 700;
    font-size: 1.2rem;
  }

  .badge {
    white-space: nowrap;
    border: 2px solid var(--seal);
    color: var(--seal);
    border-radius: 999px;
    padding: 0 0.5rem;
    font-size: 0.85rem;
  }

  .error {
    color: var(--seal);
    font-weight: 700;
  }
</style>
