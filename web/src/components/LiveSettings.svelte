<script lang="ts">
  /**
   * v3.0: the consent to the live view in this browser (SPEC 8.10, 8.14) – until when it holds,
   * and withdrawing it. Not offered through the onion address or on a Tor-only instance.
   * v3.1.0: the heights of the 3D view separately – they can be withdrawn on their own;
   * withdrawing the live view takes them back as well.
   */
  import { t, fill } from '../lib/i18n.svelte.ts';
  import { currentContext } from '../lib/context.ts';
  import { dateTime } from '../lib/format.ts';
  import { consentUntil, revokeConsent } from '../lib/live/consent.ts';

  const accountId = currentContext()?.accountId ?? null;
  let until = $state(accountId === null ? null : consentUntil(accountId));
  let terrainUntil = $state(
    accountId === null ? null : consentUntil(accountId, Date.now(), undefined, 'terrain'),
  );
  let revoked = $state<'all' | 'terrain' | null>(null);

  function revoke(): void {
    if (accountId !== null) revokeConsent(accountId);
    until = null;
    terrainUntil = null;
    revoked = 'all';
  }

  function revokeTerrain(): void {
    if (accountId !== null) revokeConsent(accountId, undefined, 'terrain');
    terrainUntil = null;
    revoked = 'terrain';
  }
</script>

<section class="card" aria-labelledby="live-settings-title" data-testid="live-settings">
  <h2 id="live-settings-title">{t.live.settingsTitle}</h2>
  {#if until !== null}
    <p>{fill(t.live.settingsGranted, { date: dateTime(until) })}</p>
    {#if terrainUntil !== null}
      <p data-testid="live-settings-terrain">
        {fill(t.live.settingsTerrainGranted, { date: dateTime(terrainUntil) })}
      </p>
    {/if}
    {#if revoked === 'terrain'}
      <p class="notice" role="status">
        <span aria-hidden="true">✔</span><span>{t.live.revokedTerrain}</span>
      </p>
    {/if}
    <p class="actions">
      <button class="button secondary" type="button" onclick={revoke}>{t.live.revoke}</button>
      {#if terrainUntil !== null}
        <button class="button secondary" type="button" onclick={revokeTerrain}>
          {t.live.revokeTerrain}
        </button>
      {/if}
    </p>
  {:else if revoked === 'all'}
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

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin: 0;
  }
</style>
