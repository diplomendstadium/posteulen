<script lang="ts">
  /**
   * v1.5.2: deleting an event that ran, for good (SPEC 10.10, 10.12): a clear warning, then the
   * password of the control centre once more (and the code of the second factor, if it is on).
   */
  import { onMount } from 'svelte';
  import { api } from '../../admin/src/lib/api.ts';
  import { confirmEventDelete, twoFactorState } from '../../admin/src/lib/auth.ts';
  import { message } from '../../admin/src/lib/messages.ts';
  import { fill, t } from '../../admin/src/lib/i18n.svelte.ts';
  import { autofocus } from '@posteulen/shared/autofocus.ts';

  let {
    botId,
    eventId,
    ondone,
    oncancel,
  }: {
    botId: string;
    eventId: string;
    ondone: (note: string) => void;
    oncancel: () => void;
  } = $props();

  let password = $state('');
  let code = $state('');
  let withCode = $state(false);
  let busy = $state(false);
  let error = $state<string | null>(null);

  onMount(() => {
    void twoFactorState()
      .then((state) => (withCode = state.active))
      .catch(() => undefined);
  });

  async function purge(submit: SubmitEvent): Promise<void> {
    submit.preventDefault();
    if (busy) return;
    busy = true;
    error = null;
    try {
      const checked = await confirmEventDelete(password, withCode ? code : undefined);
      if (checked === 'wrong') error = t.admin.wrong;
      else if (checked === 'code') error = t.twoFactor.wrong;
      else if ('wait' in checked) error = fill(t.start.wait, { seconds: checked.wait });
      else {
        const result = await api<{ letters: number; replies: number }>(
          'POST',
          `/api/bots/${botId}/events/${eventId}/purge`,
          { token: checked.token },
        );
        ondone(fill(t.centre.pastDeleted, { ...result }));
      }
    } catch (caught) {
      error = message(caught);
    } finally {
      busy = false;
    }
  }
</script>

<form class="purge" onsubmit={(submit) => void purge(submit)} novalidate data-testid="event-purge">
  <h4>{t.centre.pastDeleteTitle}</h4>
  <p class="warning" role="note"><span aria-hidden="true">⚠</span> {t.centre.pastDeleteWarning}</p>
  <label for={`purge-password-${eventId}`}>{t.centre.pastDeletePassword}</label>
  <input
    id={`purge-password-${eventId}`}
    type="password"
    autocomplete="current-password"
    {@attach autofocus}
    bind:value={password}
  />
  {#if withCode}
    <label for={`purge-code-${eventId}`}>{t.twoFactor.code}</label>
    <input
      id={`purge-code-${eventId}`}
      type="text"
      autocomplete="one-time-code"
      maxlength="32"
      bind:value={code}
    />
    <p class="hint">{t.twoFactor.codeHint}</p>
  {/if}
  {#if error}<p class="error" role="alert">⚠ {error}</p>{/if}
  <p class="actions">
    <button
      class="button danger"
      type="submit"
      disabled={busy || !password || (withCode && code.trim() === '')}
    >
      {t.centre.pastDeleteRun}
    </button>
    <button class="button secondary" type="button" onclick={oncancel}>{t.centre.cancel}</button>
  </p>
</form>

<style>
  .purge {
    border: 2px solid var(--seal);
    border-radius: 0.5rem;
    padding: 0.75rem;
    margin-top: 0.75rem;
  }

  h4 {
    margin: 0 0 0.5rem;
    color: var(--seal);
  }

  .warning {
    font-weight: 700;
  }

  input {
    display: block;
    width: 100%;
    max-width: 24rem;
    min-height: 2.75rem;
    font: inherit;
    padding: 0.5rem 0.75rem;
    margin-bottom: 0.5rem;
  }

  .actions {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .error {
    color: var(--seal);
    font-weight: 700;
  }
</style>
