<script lang="ts">
  /**
   * One chick of two or three must be given away within five days (SPEC 9.9) – v1.4 beyond the
   * most own owls all of them, one after the other, to contacts that still have room.
   * v3.3.0: an owl that carries gold brings the chick – without one the post office lends a
   * free owl (SPEC 9.9).
   */
  import { t, fill } from '../lib/i18n.svelte.ts';
  import CoverInput from './CoverInput.svelte';
  import KemHint from './KemHint.svelte';
  import ArrivalChoice from './ArrivalChoice.svelte';
  import CarrierChoice from './CarrierChoice.svelte';
  import ErrorText from './ErrorText.svelte';
  import { giftChick, type Clutch, type Owl } from '../lib/owls.ts';
  import { KeyMismatchError } from '../lib/letters.ts';
  import { live } from '../lib/live.svelte.ts';
  import { errorMessage } from '../lib/messages.ts';
  import { showOwlImage } from '../lib/overlay.svelte.ts';
  import { status } from '../lib/status.svelte.ts';
  import { dateTime } from '../lib/format.ts';

  let {
    clutch,
    chicks,
    ondone,
  }: { clutch: Clutch; chicks: readonly Owl[]; ondone: (message: string) => void } = $props();

  let chickId = $state('');
  let recipient = $state('');
  let cover = $state<string | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);
  const contacts = $derived(
    live.contacts.filter((c) => c.active && !c.keyWarning && c.owlsFull !== true),
  );
  const chosen = $derived(chicks.find((chick) => chick.id === chickId));
  /** v1.5.1: planned delivery – the earliest arrival with the chosen carrier (SPEC 8.4). */
  let earliest = $state<number | null>(null);
  let arriveAt = $state<number | null>(null);
  /** v3.3.0: the owl that carries the chick (SPEC 9.9). */
  let carrier = $state<string | null>(null);
  const nameOf = (id: string): string =>
    live.contacts.find((c) => c.userId === id)?.name ?? t.letters.unknown;

  async function send(): Promise<void> {
    if (!chosen || !recipient || !carrier || busy) return;
    if (chosen.name === null) return void (error = t.owls.clutchNameFirst);
    busy = true;
    error = null;
    try {
      const result = await giftChick(clutch.id, chosen.id, recipient, cover, arriveAt, carrier);
      const arrival = fill(t.owls.giftArrival, {
        name: nameOf(recipient),
        time: dateTime(result.arrivesAt),
      });
      // v3.3.0: the owl that carries the chick takes off (SPEC 9.9).
      const sent = fill(t.owls.chickGiftSent, {
        owl: result.owl.name,
        name: chosen.name,
        recipient: nameOf(recipient),
      });
      showOwlImage(result.owl.species, 'departure', `${sent} ${arrival}`);
      ondone(`${sent} ${arrival}`);
    } catch (caught) {
      error =
        caught instanceof KeyMismatchError
          ? fill(t.contacts.keyWarningLong, { name: nameOf(caught.message) })
          : errorMessage(caught);
    } finally {
      busy = false;
    }
  }
</script>

<!-- v1.5.0: hard to miss – on top of "Meine Eulen" with a red frame (SPEC 8.5, 9.9). -->
<section
  id="clutch"
  class="card clutch"
  aria-labelledby={`clutch-${clutch.id}`}
  data-testid="chick-gift"
>
  <h2 id={`clutch-${clutch.id}`}>{clutch.giftAll ? t.owls.clutchTitleAll : t.owls.clutchTitle}</h2>
  <p>
    {fill(clutch.giftAll ? t.owls.clutchIntroAll : t.owls.clutchIntro, {
      until: dateTime(clutch.giftDeadline),
    })}
  </p>
  {#if contacts.length === 0}
    <p class="no-recipients" data-testid="clutch-no-recipients">
      {fill(t.owls.clutchNoRecipients, { until: dateTime(clutch.giftDeadline) })}
    </p>
  {/if}
  <form
    onsubmit={(event) => {
      event.preventDefault();
      void send();
    }}
  >
    <label for={`clutch-chick-${clutch.id}`}>{t.owls.clutchChick}</label>
    <select id={`clutch-chick-${clutch.id}`} bind:value={chickId} required>
      <option value="">{t.letters.choose}</option>
      {#each chicks as chick (chick.id)}
        <option value={chick.id}>{chick.name ?? t.owls.unnamed}</option>
      {/each}
    </select>
    <label for={`clutch-to-${clutch.id}`}>{t.owls.giftTo}</label>
    <select id={`clutch-to-${clutch.id}`} bind:value={recipient} required>
      <option value="">{t.letters.choose}</option>
      {#each contacts as contact (contact.userId)}<option value={contact.userId}>
          {contact.name}
        </option>{/each}
    </select>
    <CarrierChoice
      {chickId}
      {recipient}
      clutchId={clutch.id}
      id={`clutch-carrier-${clutch.id}`}
      bind:value={carrier}
      onarrival={(at) => (earliest = at)}
    />
    <CoverInput bind:value={cover} id={`clutch-cover-${clutch.id}`} />
    {#if cover !== null && recipient}<KemHint recipients={[recipient]} />{/if}
    <ArrivalChoice {earliest} bind:value={arriveAt} id={`clutch-arrival-${clutch.id}`} />
    {#if recipient && earliest !== null}<p class="arrival" data-testid="gift-arrival">
        {fill(t.owls.giftArrival, {
          name: nameOf(recipient),
          time: dateTime(arriveAt ?? earliest),
        })}
      </p>{/if}
    <ErrorText message={error} />
    <button
      class="button"
      type="submit"
      disabled={busy || !chickId || !recipient || !carrier || !status.online}
    >
      {t.owls.giftSend}
    </button>
  </form>
</section>

<style>
  .clutch {
    margin-bottom: 1.5rem;
    border: 3px solid var(--seal);
  }

  .clutch h2 {
    color: var(--seal);
  }

  .no-recipients,
  .arrival {
    font-weight: 700;
  }

  select {
    width: 100%;
    max-width: 24rem;
    margin-bottom: 0.75rem;
  }
</style>
