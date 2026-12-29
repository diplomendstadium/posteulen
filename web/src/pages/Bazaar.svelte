<script lang="ts">
  /**
   * v2.0.0: the owl bazaar (SPEC 8.5, 9.13), behind the door at the end of "Meine Eulen". Up to
   * four offers of others, chosen anew at every visit – first those the player could take up –
   * then the player's own offers (at most three). An offer shows only the standard picture,
   * species and sex of the owl, what is wanted and how long it is still valid. Nobody learns
   * who is behind an offer. Players who may not swap right now only read why.
   */
  import { t, fill, speciesName, i18n } from '../lib/i18n.svelte.ts';
  import { SPECIES } from '@posteulen/shared/species.ts';
  import { offerDaysLeft, offerLeft } from '@posteulen/shared/game/bazaar.ts';
  import OwlPicture from '../components/OwlPicture.svelte';
  import GaugeBar from '../components/GaugeBar.svelte';
  import ErrorText from '../components/ErrorText.svelte';
  import { errorMessage } from '../lib/messages.ts';
  import { dayAndTime } from '../lib/format.ts';
  import { status } from '../lib/status.svelte.ts';
  import { onMount } from 'svelte';
  import { navigate } from '../lib/router.svelte.ts';
  import { askNameFor } from '../lib/owls.ts';
  import PlaceImage from '../components/PlaceImage.svelte';
  import {
    acceptOffer,
    changeOffer,
    loadBazaar,
    makeOffer,
    withdrawOffer,
    type Age,
    type Bazaar,
    type BazaarOffer,
    type BazaarWish,
    type OwnOffer,
    type Sex,
  } from '../lib/bazaar.ts';

  let bazaar = $state<Bazaar | null>(null);
  let error = $state<string | null>(null);
  let busy = $state(false);
  /** The time the validity bars are measured against (set at every load). */
  let now = $state(Date.now());

  async function load(): Promise<void> {
    try {
      bazaar = await loadBazaar();
      now = Date.now();
      error = null;
    } catch (caught) {
      error = errorMessage(caught);
    }
  }

  // A new choice of offers at every visit (not with every live update – the offers in view
  // stay put while the player decides; their own actions load again).
  onMount(() => void load());

  const sexText = (sex: Sex): string => (sex === 'f' ? t.bazaar.female : t.bazaar.male);
  const wishText = (wish: BazaarWish): string =>
    // v3.3.5: a chick, whatever its species and sex.
    wish.species === null && wish.sex === null && wish.age === 'chick'
      ? fill(t.bazaar.wanted, { wish: t.bazaar.anyChick })
      : fill(t.bazaar.wanted, {
          wish: `${wish.species ? speciesName(wish.species) : t.bazaar.anySpecies}, ${
            wish.sex ? sexText(wish.sex) : t.bazaar.anySex
          }, ${
            wish.age === null
              ? t.bazaar.anyAge
              : wish.age === 'chick'
                ? t.bazaar.chick
                : t.bazaar.adult
          }`,
        });
  /** An owl or (v3.3.4) a chick on offer: species and sex. */
  const offeredText = (item: { species: string; sex: Sex; isChick: boolean }): string =>
    fill(item.isChick ? t.bazaar.offeredChick : t.bazaar.offered, {
      species: speciesName(item.species),
      sex: sexText(item.sex),
    });
  const yourOwlText = (
    name: string,
    item: { species: string; sex: Sex; isChick: boolean },
  ): string =>
    fill(item.isChick ? t.bazaar.yourChick : t.bazaar.yourOwl, {
      name,
      species: speciesName(item.species),
      sex: sexText(item.sex),
    });
  const daysText = (expiresAt: number): string => {
    const days = offerDaysLeft(expiresAt, now);
    return days === 1 ? t.bazaar.dayLeft : fill(t.bazaar.daysLeft, { count: days });
  };

  /** Species that can be wished for: all but the phoenix, by name. */
  const wishable = $derived(
    SPECIES.filter((species) => !species.mythical)
      .map((species) => ({ id: species.id, name: speciesName(species.id) }))
      .sort((a, b) => a.name.localeCompare(b.name, i18n.lang)),
  );

  // ── Swapping ───────────────────────────────────────────────────────────────────────────────
  let swapDialog = $state<HTMLDialogElement | null>(null);
  let swapping = $state<BazaarOffer | null>(null);
  let giving = $state<string | null>(null);
  let swapError = $state<string | null>(null);

  const matching = $derived(
    swapping && bazaar ? bazaar.owls.filter((owl) => swapping?.matches.includes(owl.id)) : [],
  );
  const givingName = $derived(matching.find((owl) => owl.id === giving)?.name ?? '');

  function startSwap(offer: BazaarOffer): void {
    swapping = offer;
    giving = offer.matches[0] ?? null;
    swapError = null;
    swapDialog?.showModal();
  }

  async function swap(): Promise<void> {
    if (busy || !swapping || !giving) return;
    busy = true;
    swapError = null;
    try {
      const swapped = await acceptOffer(swapping.id, giving);
      swapDialog?.close();
      // The new owl waits for its name on the overview (SPEC 9.2.3) – v2.0.1 this one first.
      askNameFor(swapped.owlId);
      navigate('/app/eulen');
    } catch (caught) {
      swapError = errorMessage(caught);
      await load();
    } finally {
      busy = false;
    }
  }

  // ── Own offers ─────────────────────────────────────────────────────────────────────────────
  let editing = $state<OwnOffer | 'new' | null>(null);
  let formOwl = $state('');
  let formSpecies = $state('');
  let formSex = $state<'' | Sex>('');
  let formAge = $state<'' | Age>('adult');
  let formError = $state<string | null>(null);

  /** Owls that can be offered: not in another offer (the one being changed keeps its owl). */
  const offerable = $derived(
    bazaar
      ? bazaar.owls.filter(
          (owl) =>
            !bazaar?.mine.some(
              (offer) => offer.owlId === owl.id && (editing === 'new' || offer.id !== editing?.id),
            ),
        )
      : [],
  );

  function openForm(offer: OwnOffer | 'new'): void {
    editing = offer;
    formError = null;
    if (offer === 'new') {
      formOwl = offerable[0]?.id ?? '';
      formSpecies = '';
      formSex = '';
      // Chicks only for those who ask for one: they need a week until they fly.
      formAge = 'adult';
    } else {
      formOwl = offer.owlId;
      formSpecies = offer.want.species ?? '';
      formSex = offer.want.sex ?? '';
      formAge = offer.want.age ?? '';
    }
  }

  async function save(): Promise<void> {
    if (busy || !editing || !formOwl) return;
    if (!formSpecies && !formSex && formAge !== 'chick') {
      formError = t.bazaar.formNeedWish;
      return;
    }
    busy = true;
    formError = null;
    const input = {
      owlId: formOwl,
      wantSpecies: formSpecies || null,
      wantSex: formSex || null,
      wantAge: formAge || null,
    };
    try {
      if (editing === 'new') await makeOffer(input);
      else await changeOffer(editing.id, input);
      editing = null;
      await load();
    } catch (caught) {
      formError = errorMessage(caught);
    } finally {
      busy = false;
    }
  }

  async function withdraw(offer: OwnOffer): Promise<void> {
    if (busy || !confirm(fill(t.bazaar.removeConfirm, { name: offer.owlName }))) return;
    busy = true;
    error = null;
    try {
      await withdrawOffer(offer.id);
      if (editing !== 'new' && editing?.id === offer.id) editing = null;
      await load();
    } catch (caught) {
      error = errorMessage(caught);
    } finally {
      busy = false;
    }
  }
</script>

<!-- v2.0.1: the picture of the season right below the heading, above everything else. -->
<PlaceImage place="bazaar" />

<div class="card intro">
  <p>{t.bazaar.intro}</p>
  <p>
    {bazaar?.holidayUntil
      ? fill(t.bazaar.rulesHoliday, { time: dayAndTime(bazaar.holidayUntil) })
      : t.bazaar.rules}
  </p>
</div>

<ErrorText message={error} />

{#if bazaar && !bazaar.open}
  <p class="notice" data-testid="bazaar-closed">
    <span aria-hidden="true">ℹ</span><span>
      {bazaar.giftAgainAt !== null
        ? fill(t.bazaar.closedUntil, { time: dayAndTime(bazaar.giftAgainAt) })
        : t.bazaar.closed}
    </span>
  </p>
{:else if bazaar}
  <section aria-labelledby="offers-title">
    <h2 id="offers-title" class="plate">{t.bazaar.offersTitle}</h2>
    {#if bazaar.offers.length === 0}
      <p class="hint">{t.bazaar.offersNone}</p>
    {:else}
      <ul class="offers">
        {#each bazaar.offers as offer (offer.id)}
          <li class="card" data-testid="bazaar-offer">
            <OwlPicture
              speciesId={offer.species}
              kind={offer.isChick ? 'chick' : 'normal'}
              alt={speciesName(offer.species)}
              size={480}
            />
            <h3>{offeredText(offer)}</h3>
            <p class="wish">{wishText(offer.want)}</p>
            <div class="validity">
              <GaugeBar share={offerLeft(offer.expiresAt, now)} />
              <span class="days">{daysText(offer.expiresAt)}</span>
            </div>
            {#if offer.matches.length === 0}<p class="hint">{t.bazaar.noMatch}</p>{/if}
            <button
              class="button"
              type="button"
              disabled={busy || !status.online || offer.matches.length === 0}
              onclick={() => startSwap(offer)}
            >
              {t.bazaar.swap}
            </button>
          </li>
        {/each}
      </ul>
      <p class="hint">{t.bazaar.offersAgain}</p>
    {/if}
  </section>

  <section aria-labelledby="mine-title">
    <h2 id="mine-title" class="plate">{t.bazaar.mineTitle}</h2>
    <p class="hint">
      {bazaar.mine.length === 0
        ? t.bazaar.mineNone
        : fill(t.bazaar.mineCount, { count: bazaar.mine.length, max: bazaar.maxOffers })}
    </p>
    {#if bazaar.mine.length > 0}
      <ul class="offers">
        {#each bazaar.mine as offer (offer.id)}
          <li class="card" data-testid="bazaar-mine">
            <OwlPicture
              speciesId={offer.species}
              kind={offer.isChick ? 'chick' : 'normal'}
              alt={offer.owlName}
              size={480}
            />
            <h3>{yourOwlText(offer.owlName, offer)}</h3>
            <p class="wish">{wishText(offer.want)}</p>
            <div class="validity">
              <GaugeBar share={offerLeft(offer.expiresAt, now)} />
              <span class="days">{daysText(offer.expiresAt)}</span>
            </div>
            <div class="buttons">
              <button
                class="button secondary"
                type="button"
                disabled={busy || !status.online}
                onclick={() => openForm(offer)}
              >
                {t.bazaar.edit}
              </button>
              <button
                class="button secondary"
                type="button"
                disabled={busy || !status.online}
                onclick={() => void withdraw(offer)}
              >
                {t.bazaar.remove}
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if editing}
      <form
        class="card offer-form"
        aria-labelledby="offer-form-title"
        onsubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <h3 id="offer-form-title">
          {editing === 'new' ? t.bazaar.formNew : t.bazaar.formEdit}
        </h3>
        <label for="offer-owl">{t.bazaar.formOwl}</label>
        <select id="offer-owl" bind:value={formOwl} required>
          {#each offerable as owl (owl.id)}
            <option value={owl.id}>{yourOwlText(owl.name, owl)}</option>
          {/each}
        </select>
        <label for="offer-species">{t.bazaar.formSpecies}</label>
        <select id="offer-species" bind:value={formSpecies}>
          <option value="">{t.bazaar.anySpecies}</option>
          {#each wishable as species (species.id)}
            <option value={species.id}>{species.name}</option>
          {/each}
        </select>
        <label for="offer-sex">{t.bazaar.formSex}</label>
        <select id="offer-sex" bind:value={formSex}>
          <option value="">{t.bazaar.anySex}</option>
          <option value="f">{t.bazaar.female}</option>
          <option value="m">{t.bazaar.male}</option>
        </select>
        <label for="offer-age">{t.bazaar.formAge}</label>
        <select id="offer-age" bind:value={formAge}>
          <option value="">{t.bazaar.anyAge}</option>
          <option value="adult">{t.bazaar.adult}</option>
          <option value="chick">{t.bazaar.chick}</option>
        </select>
        <p class="hint">{t.bazaar.formHint}</p>
        <ErrorText message={formError} />
        <div class="buttons">
          <button class="button" type="submit" disabled={busy || !status.online || !formOwl}>
            {t.bazaar.save}
          </button>
          <button class="button secondary" type="button" onclick={() => (editing = null)}>
            {t.bazaar.cancel}
          </button>
        </div>
      </form>
    {:else if bazaar.mine.length < bazaar.maxOffers}
      {#if offerable.length === 0}
        <p class="hint">{t.bazaar.formNoOwls}</p>
      {:else}
        <p>
          <button
            class="button"
            type="button"
            disabled={busy || !status.online}
            onclick={() => openForm('new')}
          >
            {t.bazaar.newOffer}
          </button>
        </p>
      {/if}
    {/if}
  </section>
{/if}

<dialog bind:this={swapDialog} aria-labelledby="swap-title" onclose={() => (swapping = null)}>
  <h2 id="swap-title">{t.bazaar.swapTitle}</h2>
  {#if swapping}
    <p>{offeredText(swapping)}</p>
    <fieldset>
      <legend>{t.bazaar.swapPick}</legend>
      {#each matching as owl (owl.id)}
        <label class="choice">
          <input type="radio" name="giving" value={owl.id} bind:group={giving} />
          {yourOwlText(owl.name, owl)}
        </label>
      {/each}
    </fieldset>
    {#if giving}<p class="sure" role="alert">
        {fill(bazaar?.holidayUntil ? t.bazaar.swapConfirmHoliday : t.bazaar.swapConfirm, {
          name: givingName,
          time: bazaar?.holidayUntil ? dayAndTime(bazaar.holidayUntil) : '',
        })}
      </p>{/if}
    <ErrorText message={swapError} />
    <div class="buttons">
      <button
        class="button"
        type="button"
        disabled={busy || !status.online || !giving}
        onclick={() => void swap()}
      >
        {t.bazaar.swapYes}
      </button>
      <button class="button secondary" type="button" onclick={() => swapDialog?.close()}>
        {t.bazaar.cancel}
      </button>
    </div>
  {/if}
</dialog>

<style>
  .intro {
    margin: 0 0 1rem;
  }

  .intro p {
    margin: 0.25rem 0;
    line-height: 1.55;
  }

  .offers {
    list-style: none;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
    gap: 1rem;
  }

  .offers li {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    --owl-size: 100%;
  }

  .offers li > .button,
  .offers li > .buttons {
    margin-top: auto;
  }

  h3 {
    margin: 0.25rem 0 0;
    hyphens: auto;
    overflow-wrap: anywhere;
  }

  .wish {
    margin: 0;
    font-weight: 700;
  }

  .validity {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .days {
    white-space: nowrap;
    color: var(--ink-soft);
  }

  .hint {
    color: var(--ink-soft);
    margin: 0.25rem 0 0.75rem;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .offer-form {
    display: grid;
    gap: 0.35rem;
    max-width: 32rem;
    margin-top: 1rem;
  }

  select {
    min-height: 2.75rem;
    font: inherit;
    max-width: 100%;
  }

  fieldset {
    border: none;
    padding: 0;
    margin: 0 0 0.75rem;
    display: grid;
    gap: 0.5rem;
  }

  .choice {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
  }

  .sure {
    font-weight: 700;
  }
</style>
