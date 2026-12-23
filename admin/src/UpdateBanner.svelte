<script lang="ts">
  /**
   * v3.3.2: there was an update while this page was open (SPEC 16.3) – shared by the admin panel
   * and the bots control centre. It stays in view while scrolling: until the page is reloaded,
   * the server refuses everything, also signing in.
   */
  import { onMount } from 'svelte';
  import { t } from './lib/i18n.svelte.ts';
  import { page, watchVersion } from './lib/version.svelte.ts';

  onMount(watchVersion);
</script>

{#if page.outdated}
  <div class="update-banner" role="status" data-testid="update-banner">
    <span aria-hidden="true">↻</span>
    <span class="text">{t.admin.updateNotice}</span>
    <button class="button" type="button" onclick={() => location.reload()}>{t.app.reload}</button>
  </div>
{/if}

<style>
  .update-banner {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.5rem 0.75rem;
    padding: 0.75rem 1rem;
    background: var(--parchment-deep);
    color: var(--ink);
    border-bottom: 2px solid var(--wood);
    font-weight: 700;
  }

  .text {
    flex: 0 1 auto;
    min-width: 0;
  }
</style>
