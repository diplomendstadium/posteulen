<script lang="ts">
  /**
   * v3.3.5 (SPEC 5.12): says for which recipients the letter key is still wrapped as before,
   * without protection against future quantum computers – they have not opened the app since the
   * new keys exist. Silent while the vault loads and once every key is there.
   */
  import { t, fill } from '../lib/i18n.svelte.ts';
  import { live } from '../lib/live.svelte.ts';
  import { quantumSafe, vault } from '../lib/vault.svelte.ts';

  let { recipients }: { recipients: readonly string[] } = $props();

  const names = $derived(
    vault.synced
      ? live.contacts
          .filter((c) => recipients.includes(c.userId) && !c.keyWarning && !quantumSafe(c.userId))
          .map((c) => c.name)
      : [],
  );
</script>

{#each names as name (name)}
  <p class="hint" data-testid="kem-hint">
    <span aria-hidden="true">🗝</span>
    {fill(t.contacts.kemMissing, { name })}
  </p>
{/each}

<style>
  .hint {
    color: var(--ink-soft);
    font-size: 0.95rem;
    margin: 0.5rem 0;
  }
</style>
