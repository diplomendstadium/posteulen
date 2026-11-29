<script lang="ts">
  /**
   * v1.5.1: planned delivery (SPEC 8.4, 8.10, 9.4.2) – only with the setting switched on: "As
   * early as possible" (preselected for every letter, gold and gift) or a later arrival, at most
   * three days after the earliest one, in the time of the device. The owl sets off at once and
   * naps shortly before the recipient until it is time (the server plans it).
   */
  import { FLIGHT, TIME } from '@posteulen/shared/constants.ts';
  import { t, fill } from '../lib/i18n.svelte.ts';
  import { dateTime } from '../lib/format.ts';
  import { account } from '../lib/auth.svelte.ts';
  import ErrorText from './ErrorText.svelte';

  let {
    earliest,
    value = $bindable(null),
    id,
  }: {
    /** The earliest possible arrival of the chosen owl (null: not known yet). */
    earliest: number | null;
    /** The planned arrival (null: as early as possible). */
    value?: number | null;
    id: string;
  } = $props();

  const QUARTER = 15 * TIME.MINUTE;
  let later = $state(false);
  let text = $state('');

  const shown = $derived(account.profile?.scheduledDelivery === true && earliest !== null);
  const latest = $derived(
    earliest === null ? null : earliest + FLIGHT.SCHEDULE_MAX_DELAY_HOURS * TIME.HOUR,
  );

  /** A moment as the value of an <input type="datetime-local"> in the time of the device. */
  function local(ms: number): string {
    const date = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
    return date.toISOString().slice(0, 16);
  }

  /** The typed time (device time), or null. */
  const parsed = $derived.by((): number | null => {
    if (text === '') return null;
    const ms = new Date(text).getTime();
    return Number.isFinite(ms) ? ms : null;
  });
  const outOfRange = $derived(
    later &&
      earliest !== null &&
      latest !== null &&
      (parsed === null || parsed < earliest - TIME.MINUTE || parsed > latest),
  );

  // The chosen time goes to the parent only while it is valid; otherwise as early as possible.
  $effect(() => {
    value = shown && later && !outOfRange && parsed !== null ? parsed : null;
  });

  function chooseLater(): void {
    later = true;
    if (text === '' && earliest !== null)
      text = local(Math.ceil((earliest + TIME.HOUR) / QUARTER) * QUARTER);
  }
</script>

{#if shown && earliest !== null && latest !== null}
  <fieldset class="arrival" data-testid="arrival-choice">
    <legend>{t.schedule.legend}</legend>
    <label class="option"
      ><input type="radio" name={`${id}-when`} checked={!later} onchange={() => (later = false)} />
      {fill(t.schedule.asap, { time: dateTime(earliest) })}</label
    >
    <label class="option"
      ><input type="radio" name={`${id}-when`} checked={later} onchange={chooseLater} />
      {t.schedule.later}</label
    >
    {#if later}
      <label for={id}>{t.schedule.at}</label>
      <input
        {id}
        type="datetime-local"
        bind:value={text}
        min={local(earliest)}
        max={local(latest)}
        aria-describedby={`${id}-hint`}
        required
      />
      <ErrorText
        message={outOfRange
          ? fill(t.schedule.outOfRange, { from: dateTime(earliest), to: dateTime(latest) })
          : null}
      />
      <p id={`${id}-hint`} class="hint">{fill(t.schedule.hint, { time: dateTime(latest) })}</p>
    {/if}
  </fieldset>
{/if}

<style>
  .arrival {
    border: none;
    padding: 0;
    margin: 0 0 1rem;
  }

  legend {
    font-weight: 700;
    margin-bottom: 0.25rem;
    padding: 0;
  }

  .option {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 400;
    margin: 0.25rem 0;
  }

  .option input {
    width: 1.25rem;
    height: 1.25rem;
    flex: none;
  }

  input[type='datetime-local'] {
    display: block;
    min-height: 2.75rem;
    max-width: 16rem;
    margin-bottom: 0.5rem;
  }

  .hint {
    color: var(--ink-soft);
    margin-top: 0;
  }
</style>
