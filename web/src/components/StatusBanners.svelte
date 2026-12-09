<script lang="ts">
  import { fill, t } from '../lib/i18n.svelte.ts';
  import { applyUpdate, status } from '../lib/status.svelte.ts';
  import { dayAndTime } from '../lib/format.ts';
  import { maintenance } from '../lib/maintenance.svelte.ts';
</script>

<!-- v2.0.2: an announced maintenance – on every page, cannot be closed (SPEC 13 item 17). -->
{#if maintenance.phase === 'announced' && maintenance.startsAt !== null && maintenance.endsAt !== null}
  <div class="banner maintenance" role="status" data-testid="maintenance-banner">
    <span aria-hidden="true">🛠</span>
    <span>
      {fill(t.maintenance.banner, {
        start: dayAndTime(maintenance.startsAt),
        end: dayAndTime(maintenance.endsAt),
      })}
    </span>
  </div>
{/if}

{#if !status.online}
  <div class="banner offline" role="status">
    <span aria-hidden="true">⚠</span>
    <span>{t.app.offline}</span>
  </div>
{/if}
{#if status.updateReady}
  <div class="banner" role="status">
    <span aria-hidden="true">↻</span>
    <span>{t.app.updateAvailable}</span>
    <button class="button" type="button" onclick={() => void applyUpdate()}>{t.app.reload}</button>
  </div>
{/if}

<style>
  .banner {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    background: var(--wood-dark);
    color: var(--on-wood);
    font-weight: 700;
  }

  .offline {
    background: var(--seal);
  }

  /* v2.0.2: like the parchment banners, but it stays. */
  .maintenance {
    background: var(--parchment-deep);
    color: var(--ink);
    border-bottom: 2px solid var(--wood);
    justify-content: center;
  }
</style>
