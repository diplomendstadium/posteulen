<script lang="ts">
  /**
   * v3.3.1: the order of one's own owls (SPEC 8.10) – stored with the account, takes effect at
   * once everywhere one's own owls stand side by side.
   */
  import {
    DEFAULT_OWL_ORDER,
    OWL_ORDERS,
    type OwlOrder,
  } from '@posteulen/shared/game/owl-order.ts';
  import ErrorText from './ErrorText.svelte';
  import { account, changeOwlOrder } from '../lib/auth.svelte.ts';
  import { t } from '../lib/i18n.svelte.ts';
  import { errorMessage } from '../lib/messages.ts';
  import { status } from '../lib/status.svelte.ts';

  const labels = $derived<Record<OwlOrder, { name: string; hint: string }>>({
    seniority: { name: t.settings.owlOrderSeniority, hint: t.settings.owlOrderSeniorityHint },
    lore: { name: t.settings.owlOrderLore, hint: t.settings.owlOrderLoreHint },
    'lore-desc': { name: t.settings.owlOrderLoreDesc, hint: t.settings.owlOrderLoreDescHint },
    ladies: { name: t.settings.owlOrderLadies, hint: t.settings.owlOrderLadiesHint },
    gentlemen: { name: t.settings.owlOrderGentlemen, hint: t.settings.owlOrderGentlemenHint },
    swift: { name: t.settings.owlOrderSwift, hint: t.settings.owlOrderSwiftHint },
  });

  const current = $derived(account.profile?.owlOrder ?? DEFAULT_OWL_ORDER);
  let busy = $state(false);
  let error = $state<string | null>(null);

  async function choose(order: OwlOrder, input: HTMLInputElement): Promise<void> {
    if (busy || order === current) return;
    busy = true;
    error = null;
    try {
      await changeOwlOrder(order);
    } catch (caught) {
      // Back to what is stored.
      for (const radio of input.closest('fieldset')?.querySelectorAll('input') ?? [])
        radio.checked = radio.value === current;
      error = errorMessage(caught);
    } finally {
      busy = false;
    }
  }
</script>

<section class="card" aria-labelledby="owl-order-title" data-testid="owl-order">
  <h2 id="owl-order-title">{t.settings.owlOrderTitle}</h2>
  <p>{t.settings.owlOrderIntro}</p>
  <fieldset>
    <legend>{t.settings.owlOrderLegend}</legend>
    {#each OWL_ORDERS as order (order)}
      <label class="option">
        <input
          type="radio"
          name="owl-order"
          value={order}
          checked={current === order}
          disabled={busy || !status.online}
          aria-describedby={`owl-order-${order}`}
          onchange={(event) => void choose(order, event.currentTarget)}
        />
        <span>
          <span class="name">{labels[order].name}</span>
          <span class="hint" id={`owl-order-${order}`}>{labels[order].hint}</span>
        </span>
      </label>
    {/each}
  </fieldset>
  <ErrorText message={error} />
</section>

<style>
  fieldset {
    border: none;
    padding: 0;
    margin: 0;
  }

  legend {
    font-weight: 700;
    margin-bottom: 0.25rem;
  }

  .option {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    min-height: 2.75rem;
    font-weight: 400;
    margin: 0.5rem 0;
  }

  .option input {
    flex: none;
    width: 1.5rem;
    height: 1.5rem;
    margin-top: 0.1rem;
    accent-color: var(--wood);
  }

  .name {
    display: block;
    font-weight: 600;
  }

  .hint {
    display: block;
    font-size: 0.9rem;
    color: var(--ink-soft);
  }

  section {
    margin-bottom: 1.5rem;
  }
</style>
