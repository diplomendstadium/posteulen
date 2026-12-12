<script lang="ts">
  /**
   * v3.0: the consent to the live view in this browser (SPEC 8.10, 8.14) – until when it holds,
   * and withdrawing it. Not offered through the onion address or on a Tor-only instance.
   */
  import { t, fill } from '../lib/i18n.svelte.ts';
  import { currentContext } from '../lib/context.ts';
  import { dateTime } from '../lib/format.ts';
  import { consentUntil, revokeConsent } from '../lib/live/consent.ts';

  const accountId = currentContext()?.accountId ?? null;
  let until = $state(accountId === null ? null : consentUntil(accountId));
  let revoked = $state(false);

  function revoke(): void {
    if (accountId !== null) revokeConsent(accountId);
    until = null;
    revoked = true;
  }
</script>

<section class="card" aria-labelledby="live-settings-title" data-testid="live-settings">
  <h2 id="live-settings-title">{t.live.settingsTitle}</h2>
  {#if until !== null}
    <p>{fill(t.live.settingsGranted, { date: dateTime(until) })}</p>
    <button class="button secondary" type="button" onclick={revoke}>{t.live.revoke}</button>
  {:else if revoked}
    <p class="notice" role="status">
      <span aria-hidden="true">✔</span><span>{t.live.revoked}</span>
    </p>
  {:else}
    <p>{t.live.settingsNone}</p>
  {/if}
</section>

<style>
  section {
    margin-bottom: 1.5rem;
  }
</style>
