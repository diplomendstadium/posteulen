<script lang="ts">
  import { tick } from 'svelte';
  /**
   * Own owls (SPEC 8.5): picture, name, species, sex, energy, state and actions. v0.5: energy
   * and motivation bars, speed and recovery of the species, water and favourite snack.
   * v0.10: the cards live in OwlCards (shared with the post office).
   */
  import { t, fill, speciesName, i18n } from '../lib/i18n.svelte.ts';
  import { overviewOrder } from '@posteulen/shared/game/owls.ts';
  import { chosenOwlOrder } from '../lib/owl-order.ts';
  import { MAP, TIME } from '@posteulen/shared/constants.ts';
  import Link from '../components/Link.svelte';
  import OwlPicture from '../components/OwlPicture.svelte';
  import ErrorText from '../components/ErrorText.svelte';
  import ChickGift from '../components/ChickGift.svelte';
  import OwlCards from '../components/OwlCards.svelte';
  import BagNotice from '../components/BagNotice.svelte';
  import PlaceDoor from '../components/PlaceDoor.svelte';
  import {
    listOwls,
    nameOwl,
    takeNameFirst,
    toName,
    type Clutch,
    type GuestOwl,
    type Owl,
  } from '../lib/owls.ts';
  import GuestOwlCard from '../components/GuestOwl.svelte';
  import { errorMessage } from '../lib/messages.ts';
  import { live } from '../lib/live.svelte.ts';
  import { status } from '../lib/status.svelte.ts';

  const OWLS_REFRESH_MS = MAP.CLIENT_REFRESH_MINUTES * TIME.MINUTE;

  let owls = $state<Owl[]>([]);
  /** v0.7: owls of others resting here. */
  let guests = $state<GuestOwl[]>([]);
  let clutches = $state<Clutch[]>([]);
  /** v3.3.0: own owls and the most a player may have, shown at the very end (SPEC 8.5, 9.2.3). */
  let count = $state<{ own: number; max: number } | null>(null);
  let loaded = $state(false);
  let error = $state<string | null>(null);
  let busy = $state(false);
  let newName = $state('');

  // v2.0.1: the owl just bought or swapped first, then any other one waiting for its name.
  const nameFirst = takeNameFirst();
  const unnamed = $derived(toName(owls, nameFirst));

  /** v2.0.1: the last gift with its expected arrival – the card itself leaves the list. */
  let giftNotice = $state<string | null>(null);
  let giftBox = $state<HTMLElement | undefined>();
  async function showGift(message: string): Promise<void> {
    giftNotice = message;
    await tick();
    giftBox?.scrollIntoView({ block: 'center' });
  }

  async function load(): Promise<void> {
    try {
      const result = await listOwls();
      owls = result.owls;
      guests = result.guests ?? [];
      clutches = result.clutches;
      count = { own: result.ownCount, max: result.maxOwls };
      loaded = true;
    } catch {
      // Loaded again with the next update.
    }
  }

  $effect(() => {
    void live.owlsVersion;
    void load();
  });

  /**
   * v0.8.5: the server works out the flight phase and daylight when the list is fetched. While
   * the overview stays open with owls on their way, it is fetched again every five minutes (as
   * the map recalculates) – so a day flight turns into a nap without any new event.
   */
  const flying = $derived(owls.some((owl) => owl.state === 'flying'));
  $effect(() => {
    if (!flying) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, OWLS_REFRESH_MS);
    return () => clearInterval(timer);
  });

  function replace(updated: Owl): void {
    owls = owls.map((owl) => (owl.id === updated.id ? updated : owl));
  }

  /** The mandatory name right after buying or hatching (9.2.3). */
  async function saveName(owl: Owl): Promise<void> {
    if (busy) return;
    busy = true;
    error = null;
    try {
      replace((await nameOwl(owl.id, newName.trim())).owl);
      newName = '';
    } catch (caught) {
      error = errorMessage(caught);
    } finally {
      busy = false;
    }
  }

  /**
   * v1.2.1: own and loan owls together – on top the owls ready for post, below them (v1.4.1) the
   * visiting owls, then the ones on their way or busy (SPEC 8.5).
   */
  const named = $derived(owls.filter((owl) => owl.name !== null));
  // v3.3.1: within both groups in the order chosen in the settings (SPEC 8.10).
  const order = $derived(
    overviewOrder(named, (a, b) => a.localeCompare(b, i18n.lang), chosenOwlOrder<Owl>()),
  );
  const ready = $derived(
    order.ready.length > 0
      ? { id: 'ready-owls', title: t.owls.readyGroup, list: order.ready }
      : null,
  );
  const away = $derived(
    order.busy.length > 0 ? { id: 'busy-owls', title: t.owls.busyGroup, list: order.busy } : null,
  );
</script>

<ErrorText message={error} />

{#if unnamed}
  <section class="card naming" aria-labelledby="naming-title">
    <h2 id="naming-title">
      {unnamed.isChick
        ? t.owls.chickNameTitle
        : fill(t.owls.nameTitle, { species: speciesName(unnamed.species) })}
    </h2>
    <div class="naming-body">
      <OwlPicture
        speciesId={unnamed.species}
        kind={unnamed.isChick ? 'chick' : 'normal'}
        second={unnamed.second}
        chickLook={unnamed.chickLook}
        alt={speciesName(unnamed.species)}
      />
      <form
        onsubmit={(event) => {
          event.preventDefault();
          void saveName(unnamed);
        }}
      >
        <p class="sex" data-testid="naming-sex">
          {fill(t.owls.nameSex, {
            sex: unnamed.sex === 'f' ? t.owls.female : t.owls.male,
          })}
        </p>
        <label for="owl-name">{t.owls.nameLabel}</label>
        <input id="owl-name" bind:value={newName} maxlength="40" autocomplete="off" required />
        <p class="hint">{t.owls.nameHint}</p>
        <button class="button" type="submit" disabled={busy || !status.online}>
          {t.owls.save}
        </button>
      </form>
    </div>
  </section>
{/if}

{#each clutches as clutch (clutch.id)}
  <ChickGift
    {clutch}
    chicks={owls.filter((owl) => owl.clutchId === clutch.id && owl.isChick && owl.state === 'home')}
    ondone={(message) => {
      showGift(message);
      void load();
    }}
  />
{/each}

<!-- v2.0.1: after a gift – who gets the owl and when it will be there (SPEC 9.2.7, 9.9). -->
{#if giftNotice}<p class="notice" role="status" data-testid="gift-notice" bind:this={giftBox}>
    <span aria-hidden="true">🦉</span><span>{giftNotice}</span>
  </p>{/if}

<!-- v1.3.1: owl biscuits and treats in the pouch (SPEC 9.1.6); v1.5.0 below the chicks to give. -->
<BagNotice />

{#if loaded && owls.length === 0 && guests.length === 0}
  <p class="notice">
    <span aria-hidden="true">ℹ</span><span>{t.owls.none}</span>
  </p>
  <p><Link href="/app/menagerie" class="button">{t.owls.toMenagerie}</Link></p>
{/if}

{#snippet ownGroup(group: { id: string; title: string; list: typeof named })}
  <section aria-labelledby={group.id}>
    <h2 id={group.id} class="group plate">{group.title}</h2>
    <OwlCards
      owls={group.list}
      markLoans
      onchange={replace}
      onreload={() => void load()}
      onremove={(id) => (owls = owls.filter((other) => other.id !== id))}
      ongift={showGift}
    />
  </section>
{/snippet}

<!-- v1.4.1: "Bereit für Post" first, then the visiting owls, then the rest (SPEC 8.5). -->
{#if ready}{@render ownGroup(ready)}{/if}

{#if guests.length > 0}
  <!-- v0.7: visiting owls – they only rest here for a while. -->
  <section aria-labelledby="guest-owls">
    <h2 id="guest-owls" class="group plate">{t.owls.guestGroup}</h2>
    <ul class="owls">
      {#each guests as guest (guest.id)}
        <GuestOwlCard {guest} onchanged={() => void load()} />
      {/each}
    </ul>
  </section>
{/if}

{#if away}{@render ownGroup(away)}{/if}

<!-- v0.8.5: the explanation of motivation, care and sickness at the end of the page. -->
{#if loaded && owls.length > 0}
  <p class="hint plate motivation-hint">{t.owls.motivationHint}</p>
{/if}

<!-- v2.0.0: the door to the owl bazaar, at the very end of the page (SPEC 8.5, 9.13). -->
{#if loaded}
  <PlaceDoor href="/app/eulen/basar" label={t.bazaar.enter} icons={['🏮', '🦉']} />
{/if}

<!-- v3.3.0: how many owls of the most possible the player has, below everything (SPEC 8.5). -->
{#if loaded && count}
  <p class="notice owl-count" data-testid="owl-count">
    <span aria-hidden="true">🦉</span><span>
      {fill(count.own >= count.max ? t.owls.ownCountFull : t.owls.ownCountHint, {
        count: count.own,
        max: count.max,
      })}
    </span>
  </p>
{/if}

<style>
  .owls {
    list-style: none;
    padding: 0;
    display: grid;
    gap: 1rem;
  }

  .group {
    margin: 1.5rem 0 0.75rem;
  }

  .motivation-hint {
    margin: 1.5rem 0 1rem;
  }

  .owl-count {
    margin: 1.5rem 0 0.5rem;
  }

  .hint {
    color: var(--ink-soft);
    margin: 0.25rem 0;
  }

  .naming {
    margin-bottom: 1.5rem;
    border: 3px solid var(--wood);
  }

  .naming-body {
    display: grid;
    grid-template-columns: minmax(6rem, 10rem) 1fr;
    gap: 1rem;
  }

  input {
    min-height: 2.75rem;
    font: inherit;
    width: 100%;
    max-width: 24rem;
    padding: 0 0.75rem;
  }
</style>
