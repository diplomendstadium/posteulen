<script lang="ts">
  /**
   * v3.3.0: the owl that carries a chick (SPEC 9.9) – like the choice of a gold transport: own
   * owls that carry gold and are ready, loan owls of the day that carry gold (borrowed on sending
   * at their price), and for a chick that must be given away without any of them the free owl of
   * the post office. Each with its arrival at the chosen contact.
   */
  import { t, fill, goldText, speciesName } from '../lib/i18n.svelte.ts';
  import { chickCarriers, type CarrierChoice } from '../lib/owls.ts';
  import { errorMessage } from '../lib/messages.ts';
  import { dateTime } from '../lib/format.ts';

  let {
    chickId,
    recipient,
    clutchId = null,
    id,
    value = $bindable<string | null>(null),
    onarrival,
  }: {
    chickId: string;
    recipient: string;
    clutchId?: string | null;
    id: string;
    value?: string | null;
    /** The arrival of the chosen owl (null: none chosen). */
    onarrival: (at: number | null) => void;
  } = $props();

  let choices = $state<CarrierChoice[] | null>(null);
  let error = $state<string | null>(null);

  $effect(() => {
    const wanted = `${chickId}|${recipient}|${clutchId ?? ''}`;
    choices = null;
    error = null;
    value = null;
    onarrival(null);
    if (!chickId || !recipient) return;
    chickCarriers(chickId, recipient, clutchId)
      .then((list) => {
        if (`${chickId}|${recipient}|${clutchId ?? ''}` !== wanted) return;
        choices = list;
        const first = list[0];
        value = first?.id ?? null;
        onarrival(first?.arrivesAt ?? null);
      })
      .catch((caught: unknown) => (error = errorMessage(caught)));
  });

  function label(choice: CarrierChoice): string {
    const owl = `${choice.name} (${speciesName(choice.species)})`;
    if (choice.free) return fill(t.owls.carrierFree, { owl });
    if (choice.offer) return fill(t.owls.carrierLoan, { owl, price: goldText(choice.price ?? 0) });
    return owl;
  }

  function choose(choice: CarrierChoice): void {
    value = choice.id;
    onarrival(choice.arrivesAt);
  }
</script>

{#if chickId && recipient}
  <fieldset class="carriers" data-testid="carrier-choice">
    <legend>{t.owls.carrier}</legend>
    <p class="hint">{t.owls.carrierHint}</p>
    {#if error}
      <p class="error" role="alert">{error}</p>
    {:else if choices === null}
      <p class="hint" role="status">{t.owls.carrierLoading}</p>
    {:else if choices.length === 0}
      <p class="notice" data-testid="carrier-none">
        <span aria-hidden="true">ℹ</span><span>{t.owls.carrierNone}</span>
      </p>
    {:else}
      {#each choices as choice (choice.id)}
        <label class="choice">
          <input
            type="radio"
            name={id}
            value={choice.id}
            checked={value === choice.id}
            onchange={() => choose(choice)}
          />
          <span>
            {label(choice)}
            <small>{fill(t.owls.carrierArrival, { time: dateTime(choice.arrivesAt) })}</small>
          </span>
        </label>
      {/each}
    {/if}
  </fieldset>
{/if}

<style>
  .carriers {
    border: 1px solid var(--wood);
    border-radius: 0.5rem;
    margin: 0 0 0.75rem;
    padding: 0.5rem 0.75rem;
  }

  .choice {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    min-height: 2.75rem;
    padding: 0.25rem 0;
  }

  .choice input {
    margin-top: 0.3rem;
  }

  small {
    display: block;
    color: var(--ink-soft);
  }

  .hint {
    margin: 0 0 0.5rem;
    color: var(--ink-soft);
  }

  .error {
    color: var(--seal);
    font-weight: 700;
  }
</style>
