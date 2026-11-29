<script lang="ts">
  /**
   * v1.3.1: the pouch (SPEC 9.1.6) – on top of the post office, „Meine Eulen“ and the rescue
   * centre, only while it holds owl biscuits, treats or (v1.5.1) mealworms.
   */
  import { t, fill } from '../lib/i18n.svelte.ts';
  import { bag, bagItem } from '../lib/purse.ts';

  const pouch = $derived(bag());
  const items = $derived(
    (['biscuits', 'treats', 'mealworms'] as const)
      .filter((kind) => pouch[kind] > 0)
      .map((kind) => bagItem(kind, pouch[kind])),
  );
  /** "a, b und c" – the last two joined by „und“. */
  const list = $derived(
    items.length <= 1
      ? (items[0] ?? '')
      : `${items.slice(0, -1).join(', ')}${t.bag.and}${items[items.length - 1]}`,
  );
</script>

{#if items.length > 0}
  <p class="notice bag" data-testid="bag-notice">
    <span aria-hidden="true">👝</span><span>{fill(t.bag.text, { items: list })}</span>
  </p>
{/if}

<style>
  .bag {
    margin: 0 0 1rem;
  }
</style>
