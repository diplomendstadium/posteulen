<script lang="ts">
  /**
   * Give an owl to a contact, optionally with a cover letter (SPEC 9.2.7) – v2.0.1 also a chick
   * that hatched here (9.9). The expected arrival shows as soon as a contact is chosen, as for
   * letters, and goes to the overview with the message after sending.
   * v3.3.0: a chick goes with an owl that carries gold (SPEC 9.9).
   */
  import { t, fill } from '../lib/i18n.svelte.ts';
  import CoverInput from './CoverInput.svelte';
  import KemHint from './KemHint.svelte';
  import ArrivalChoice from './ArrivalChoice.svelte';
  import CarrierChoice from './CarrierChoice.svelte';
  import ErrorText from './ErrorText.svelte';
  import { giftEarliest, giftOwl, type Owl } from '../lib/owls.ts';
  import { KeyMismatchError } from '../lib/letters.ts';
  import { live } from '../lib/live.svelte.ts';
  import { errorMessage } from '../lib/messages.ts';
  import { showOwlImage } from '../lib/overlay.svelte.ts';
  import { status } from '../lib/status.svelte.ts';
  import { dateTime } from '../lib/format.ts';

  let { owl, ondone }: { owl: Owl; ondone: (message: string) => void } = $props();

  let recipient = $state('');
  let cover = $state<string | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);
  /** v1.5.1: planned delivery – the earliest arrival for the chosen contact (SPEC 8.4). */
  let earliest = $state<number | null>(null);
  let arriveAt = $state<number | null>(null);
  /** v3.3.0: the owl that carries a chick (SPEC 9.9). */
  let carrier = $state<string | null>(null);

  async function loadEarliest(): Promise<void> {
    earliest = null;
    // A chick: the arrival of the carrier chosen below.
    if (!recipient || owl.isChick) return;
    const wanted = recipient;
    try {
      const at = await giftEarliest(owl.id, wanted);
      if (recipient === wanted) earliest = at;
    } catch (caught) {
      error = errorMessage(caught);
    }
  }
  // v1.4: not to contacts that already have the most own owls (SPEC 9.2.3).
  const contacts = $derived(
    live.contacts.filter((c) => c.active && !c.keyWarning && c.owlsFull !== true),
  );
  const nameOf = (id: string): string =>
    live.contacts.find((c) => c.userId === id)?.name ?? t.letters.unknown;

  async function send(): Promise<void> {
    if (!recipient || busy || (owl.isChick && !carrier)) return;
    busy = true;
    error = null;
    try {
      const result = await giftOwl(
        owl.id,
        recipient,
        cover,
        arriveAt,
        owl.isChick ? carrier : null,
      );
      const arrival = fill(t.owls.giftArrival, {
        name: nameOf(recipient),
        time: dateTime(result.arrivesAt),
      });
      if (owl.isChick) {
        // v3.3.0: the owl that carries the chick takes off (SPEC 9.9).
        const sent = fill(t.owls.chickGiftSent, {
          owl: result.owl.name,
          name: owl.name ?? '',
          recipient: nameOf(recipient),
        });
        showOwlImage(result.owl.species, 'departure', `${sent} ${arrival}`);
        ondone(`${sent} ${arrival}`);
        return;
      }
      showOwlImage(
        owl.species,
        'departure',
        `${fill(t.owls.departs, { name: owl.name ?? '' })}. ${arrival}`,
      );
      ondone(
        `${fill(t.owls.giftSent, { name: owl.name ?? '', recipient: nameOf(recipient) })} ${arrival}`,
      );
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

<form
  class="gift"
  onsubmit={(event) => {
    event.preventDefault();
    void send();
  }}
>
  <h3 class="name">{fill(t.owls.giftTitle, { name: owl.name ?? '' })}</h3>
  <p>{owl.isChick ? t.owls.giftIntroChick : t.owls.giftIntro}</p>
  <label for={`gift-to-${owl.id}`}>{t.owls.giftTo}</label>
  <select
    id={`gift-to-${owl.id}`}
    bind:value={recipient}
    required
    onchange={() => void loadEarliest()}
  >
    <option value="">{t.letters.choose}</option>
    {#each contacts as contact (contact.userId)}<option value={contact.userId}>
        {contact.name}
      </option>{/each}
  </select>
  {#if owl.isChick}
    <CarrierChoice
      chickId={owl.id}
      {recipient}
      id={`gift-carrier-${owl.id}`}
      bind:value={carrier}
      onarrival={(at) => (earliest = at)}
    />
  {/if}
  <CoverInput bind:value={cover} id={`gift-cover-${owl.id}`} />
  {#if cover !== null && recipient}<KemHint recipients={[recipient]} />{/if}
  <ArrivalChoice {earliest} bind:value={arriveAt} id={`gift-arrival-${owl.id}`} />
  <!-- v2.0.1: when the owl will be there, as for letters (SPEC 9.2.7). -->
  {#if recipient && earliest !== null}<p class="hint" data-testid="gift-arrival">
      {fill(t.owls.giftArrival, { name: nameOf(recipient), time: dateTime(arriveAt ?? earliest) })}
    </p>{/if}
  <ErrorText message={error} />
  <button
    class="button"
    type="submit"
    disabled={busy || !recipient || (owl.isChick && !carrier) || !status.online}
  >
    {t.owls.giftSend}
  </button>
</form>

<style>
  .gift {
    margin-top: 1rem;
    padding: 1rem;
    border: 2px dashed var(--wood);
    border-radius: 0.5rem;
  }

  h3 {
    margin-top: 0;
  }

  select {
    width: 100%;
    margin-bottom: 0.75rem;
  }

  .hint {
    margin: 0 0 0.75rem;
    font-weight: 700;
  }
</style>
