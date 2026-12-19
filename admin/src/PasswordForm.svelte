<script lang="ts">
  import { onMount } from 'svelte';
  import { t, fill, panel } from './lib/i18n.svelte.ts';
  import { checkPassword } from '@posteulen/shared/names.ts';
  import { drawPassphrase } from '@posteulen/shared/security/passphrase.ts';
  import { commonPasswords, passwordWeakness } from '@posteulen/shared/security/password.ts';
  import { changePassword, twoFactorState } from './lib/auth.ts';
  import { message } from './lib/messages.ts';

  let { current = '', ondone }: { current?: string; ondone: () => void } = $props();

  /** v1.4.3: with two-factor sign-in the change also needs a code (SPEC 5.11). */
  let twoFactor = $state(false);
  let code = $state('');
  /** v2.0.1: a passphrase suggestion as at registration, drawn here only (SPEC 7.2, 13). */
  let suggestion = $state<string | null>(null);
  onMount(() => {
    void drawPassphrase(panel.lang).then((phrase) => (suggestion = phrase));
    twoFactorState()
      .then((state) => (twoFactor = state.active))
      .catch(() => (twoFactor = false));
  });

  let currentPassword = $state('');
  let next = $state('');
  let repeat = $state('');
  let busy = $state(false);
  let error = $state<string | null>(null);

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const lengthError = checkPassword(next);
    error =
      lengthError === 'too_short'
        ? t.register.tooShort
        : lengthError === 'too_long'
          ? t.register.tooLong
          : next !== repeat
            ? t.register.mismatch
            : null;
    if (error) return;
    busy = true;
    try {
      // The panels guard the whole instance: frequent passwords and simple patterns are refused
      // as in the app (SPEC 7.2, 13) – the server never sees the password (OPAQUE).
      const weakness = passwordWeakness(next, '', await commonPasswords());
      if (weakness === 'common' || weakness === 'pattern') {
        error = weakness === 'common' ? t.register.common : t.register.pattern;
        return;
      }
      const outcome = await changePassword(
        current || currentPassword,
        next,
        twoFactor ? code : undefined,
      );
      if (outcome === 'ok') {
        currentPassword = next = repeat = code = '';
        ondone();
      } else if (outcome === 'wrong') error = t.admin.wrong;
      else if (outcome === 'code') error = t.twoFactor.wrong;
      else error = fill(t.start.wait, { seconds: outcome.wait });
    } catch (caught) {
      error = message(caught);
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit} novalidate>
  {#if !current}
    <label for="admin-current">{t.admin.currentPassword}</label>
    <input
      id="admin-current"
      type="password"
      autocomplete="current-password"
      bind:value={currentPassword}
    />
  {/if}
  <label for="admin-new">{t.admin.newPassword}</label>
  <input
    id="admin-new"
    type="password"
    autocomplete="new-password"
    aria-describedby="admin-new-hint"
    bind:value={next}
  />
  <p class="hint" id="admin-new-hint">
    {t.admin.passwordHint}
    {#if suggestion}{t.register.passwordSuggestion}
      <span class="suggestion" data-testid="password-suggestion">{suggestion}</span>{/if}
  </p>
  <label for="admin-repeat">{t.admin.newPasswordRepeat}</label>
  <input id="admin-repeat" type="password" autocomplete="new-password" bind:value={repeat} />
  {#if twoFactor}
    <label for="admin-code">{t.twoFactor.code}</label>
    <input
      id="admin-code"
      type="text"
      autocomplete="one-time-code"
      maxlength="32"
      bind:value={code}
    />
  {/if}
  {#if error}<p class="error" role="alert">⚠ {error}</p>{/if}
  <!-- v2.0.1: with room above the button, also right after the repeated password. -->
  <p class="actions">
    <button class="button" type="submit" disabled={busy}>{t.admin.save}</button>
  </p>
</form>

<style>
  label {
    margin-top: 0.75rem;
  }

  .error {
    color: var(--seal);
    font-weight: 700;
  }

  .hint {
    margin: 0.25rem 0 0;
    color: var(--ink-soft);
    font-size: 0.95rem;
  }

  /* Easy to select and copy as a whole; long phrases may wrap (as at registration). */
  .suggestion {
    font-weight: 700;
    color: var(--ink);
    user-select: all;
    overflow-wrap: anywhere;
  }

  .actions {
    margin-top: 1.25rem;
  }
</style>
