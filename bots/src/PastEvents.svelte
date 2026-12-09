<script lang="ts">
  /**
   * v0.8: the archive – events that ran, newest first, with aggregated numbers (SPEC 10.8).
   * v1.5.2: their texts, pictures and context can still change (only unread letters), and they
   * can be deleted for good after a fresh login (SPEC 10.10).
   */
  import { fill, speciesName, t } from '../../admin/src/lib/i18n.svelte.ts';
  import { dateTime, gold } from './lib/format.ts';
  import EventForm from './EventForm.svelte';
  import EventPurge from './EventPurge.svelte';
  import EventReach from './EventReach.svelte';
  import type { BotView, EventView } from './lib/types.ts';

  let {
    bot,
    events,
    onchanged,
  }: { bot: BotView; events: readonly EventView[]; onchanged: () => void } = $props();

  let editing = $state<EventView | null>(null);
  let deleting = $state<string | null>(null);
  let notice = $state<string | null>(null);

  function done(note?: string): void {
    editing = null;
    deleting = null;
    notice = note ?? null;
    onchanged();
  }
</script>

<h2 class="plate">{t.centre.pastTitle}</h2>
<p class="card">{t.centre.pastRetention}</p>
{#if notice}<p class="card notice" role="status">{notice}</p>{/if}
{#if editing}
  {#key editing}
    <EventForm {bot} event={editing} ondone={done} />
  {/key}
{/if}
{#if events.length === 0}
  <p class="card">{t.centre.pastNone}</p>
{:else}
  <ul class="events">
    {#each events as event (event.id)}
      <li class="card" data-testid="past-event">
        <h3>
          {dateTime(event.dueAt)} · {t.centre[
            `pastState_${event.state as 'running' | 'archived' | 'skipped'}`
          ]}
        </h3>
        {#if event.startedAt}<p>
            {fill(t.centre.pastStarted, { time: dateTime(event.startedAt) })}
          </p>{/if}
        {#if event.archivedAt}<p>
            {fill(t.centre.pastArchived, { time: dateTime(event.archivedAt) })}
          </p>{/if}
        <EventReach reach={event.reach} />
        <p>{fill(t.centre.pastNumbers, { ...event.stats })}</p>
        {#if event.move}<p>{t.centre.summaryMove}: {event.move.lat}, {event.move.lon}</p>{/if}
        {#if event.gift && 'gold' in event.gift}<p>
            {fill(t.centre.summaryGold, { amount: gold(event.gift.gold) })}
          </p>{/if}
        {#if event.gift && 'species' in event.gift}<p>
            {fill(t.centre.summaryOwl, { species: speciesName(event.gift.species) })}
          </p>{/if}
        {#if event.gift && 'biscuits' in event.gift}<p>
            {fill(t.centre.summaryBiscuits, { count: event.gift.biscuits })}
          </p>{/if}
        {#if event.gift && 'treats' in event.gift}<p>
            {fill(t.centre.summaryTreats, { count: event.gift.treats })}
          </p>{/if}
        {#if event.gift && 'mealworms' in event.gift}<p>
            {fill(t.centre.summaryMealworms, { count: event.gift.mealworms })}
          </p>{/if}
        {#if event.letter}
          <details>
            <summary>{t.centre.summaryLetter}</summary>
            <p class="text">
              <strong>{t.centre.textFirstDe}</strong><br />{event.letter.texts.de.first}
            </p>
            <p class="text">
              <strong>{t.centre.textFollowDe}</strong><br />{event.letter.texts.de.follow}
            </p>
            <p class="text">
              <strong>{t.centre.textFirstEn}</strong><br />{event.letter.texts.en.first}
            </p>
            <p class="text">
              <strong>{t.centre.textFollowEn}</strong><br />{event.letter.texts.en.follow}
            </p>
          </details>
        {/if}
        <p class="actions">
          {#if event.state !== 'skipped'}
            <button
              class="button secondary"
              type="button"
              onclick={() => {
                notice = null;
                deleting = null;
                editing = event;
              }}
            >
              {t.centre.pastEdit}
            </button>
          {/if}
          <button
            class="button danger"
            type="button"
            aria-expanded={deleting === event.id}
            onclick={() => {
              notice = null;
              editing = null;
              deleting = deleting === event.id ? null : event.id;
            }}
          >
            {t.centre.pastDelete}
          </button>
        </p>
        {#if deleting === event.id}
          <EventPurge
            botId={bot.id}
            eventId={event.id}
            ondone={done}
            oncancel={() => (deleting = null)}
          />
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  .events {
    list-style: none;
    padding: 0;
    display: grid;
    gap: 1rem;
  }

  .text {
    white-space: pre-wrap;
  }

  .actions {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .notice {
    font-weight: 700;
  }
</style>
