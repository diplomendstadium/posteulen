<script lang="ts">
  /** Name, home and deletion (SPEC 7.3–7.5, 8.10). */
  import { t, fill, locale, chosenHome } from '../lib/i18n.svelte.ts';
  import { isLand } from '@posteulen/shared/map/landmask.ts';
  import ErrorText from './ErrorText.svelte';
  import MapView from './MapView.svelte';
  import PlaceSearch from './PlaceSearch.svelte';
  import PasswordInput from './PasswordInput.svelte';
  import TwoFactorInput from './TwoFactorInput.svelte';
  import { account, changeHome, changeName, deleteAccount } from '../lib/auth.svelte.ts';
  import { landMask } from '../lib/map/map-data.ts';
  import { errorMessage } from '../lib/messages.ts';
  import { navigate } from '../lib/router.svelte.ts';
  import { status } from '../lib/status.svelte.ts';

  let name = $state('');
  let nameError = $state<string | null>(null);
  let nameDone = $state<string | null>(null);
  let home = $state<{ lat: number; lon: number } | null>(null);
  let homeError = $state<string | null>(null);
  let homeDone = $state(false);
  /** v3.1.1: the name of a place chosen through the search, and where the map should go. */
  let homePlace = $state<string | null>(null);
  let focus = $state<{ lat: number; lon: number } | null>(null);
  let password = $state('');
  let code = $state('');
  const twoFactor = $derived(account.profile?.twoFactor?.active === true);
  let deleteError = $state<string | null>(null);
  let busy = $state(false);

  const profile = $derived(account.profile);
  const year = new Date().getUTCFullYear();
  const nameBlocked = $derived((profile?.nameChangedYear ?? 0) >= year);
  const homeBlocked = $derived((profile?.homeChangesLeft ?? 0) <= 0);
  const homeFrom = $derived(
    profile
      ? new Intl.DateTimeFormat(locale(), { dateStyle: 'long' }).format(
          new Date(`${profile.homeChangeFrom}T00:00:00Z`),
        )
      : '',
  );

  async function run(work: () => Promise<void>, onError: (message: string) => void) {
    if (busy || !status.online) return;
    busy = true;
    try {
      await work();
    } catch (caught) {
      onError(errorMessage(caught));
    } finally {
      busy = false;
    }
  }

  const saveName = () =>
    run(
      async () => {
        nameError = null;
        await changeName(name.trim());
        nameDone = fill(t.settings.nameChanged, { name: account.profile?.name ?? '' });
        name = '';
      },
      (message) => (nameError = message),
    );

  async function pick(
    position: { lat: number; lon: number },
    place: string | null = null,
  ): Promise<void> {
    homeDone = false;
    const rounded = {
      lat: Math.round(position.lat * 100) / 100,
      lon: Math.round(position.lon * 100) / 100,
    };
    if (!isLand(await landMask(), rounded.lat, rounded.lon)) {
      homeError = t.errors.home_invalid;
      home = null;
      homePlace = null;
      return;
    }
    homeError = null;
    home = rounded;
    homePlace = place;
  }

  const saveHome = () =>
    run(
      async () => {
        if (!home) return;
        await changeHome(home);
        home = null;
        homeDone = true;
      },
      (message) => (homeError = message),
    );

  const remove = () =>
    run(
      async () => {
        deleteError = null;
        if (!confirm(t.settings.deleteConfirm)) return;
        const outcome = await deleteAccount(password, twoFactor ? code : undefined);
        if (outcome === 'ok') navigate('/', true);
        else if (outcome === 'wrong') deleteError = t.settings.wrongOld;
        else if (outcome === 'code') deleteError = t.twoFactor.wrong;
        else deleteError = fill(t.start.wait, { seconds: outcome.wait });
      },
      (message) => (deleteError = message),
    );
</script>

<section class="card" aria-labelledby="name-title">
  <h2 id="name-title">{t.settings.nameTitle}</h2>
  <p data-testid="current-name">
    {t.settings.currentName} <strong class="current-name">{account.profile?.name ?? ''}</strong>
  </p>
  <p>{t.settings.nameIntro}</p>
  {#if nameBlocked}
    <p class="notice"><span aria-hidden="true">ℹ</span><span>{t.settings.nameBlocked}</span></p>
  {:else}
    <form
      onsubmit={(event) => {
        event.preventDefault();
        void saveName();
      }}
    >
      <label for="new-name">{t.settings.newName}</label>
      <input
        id="new-name"
        type="text"
        bind:value={name}
        maxlength="40"
        autocomplete="off"
        required
      />
      <ErrorText message={nameError} />
      <button class="button" type="submit" disabled={busy || !status.online}>
        {t.settings.nameSave}
      </button>
    </form>
  {/if}
  {#if nameDone}<p class="notice" role="status">
      <span aria-hidden="true">✔</span><span>{nameDone}</span>
    </p>{/if}
</section>

<section class="card" aria-labelledby="home-title">
  <h2 id="home-title">{t.settings.homeTitle}</h2>
  <p>{t.settings.homeIntro}</p>
  {#if homeBlocked}
    <p class="notice">
      <span aria-hidden="true">ℹ</span><span>
        {fill(t.settings.homeBlocked, { date: homeFrom })}
      </span>
    </p>
  {:else}
    <p>{fill(t.settings.homeLeft, { count: profile?.homeChangesLeft ?? 0 })}</p>
    <PlaceSearch
      onchoose={(hit) => {
        focus = { lat: hit.lat, lon: hit.lon };
        void pick(hit, hit.name);
      }}
    />
    <MapView region="europe" {focus} onpick={(position) => void pick(position)}>
      {#snippet markers(toSvg, scale)}
        {#if profile}
          {const now = $derived(toSvg(profile.home.lat, profile.home.lon))}
          <rect
            class="current"
            x={now.x - 9 * scale}
            y={now.y - 9 * scale}
            width={18 * scale}
            height={18 * scale}
          />
        {/if}
        {#if home}
          {const p = $derived(toSvg(home.lat, home.lon))}
          <circle class="pin" cx={p.x} cy={p.y} r={10 * scale} stroke-width={3 * scale} />
        {/if}
      {/snippet}
    </MapView>
    {#if home}
      <p role="status">
        {chosenHome(home.lat, home.lon, homePlace)}
      </p>
    {/if}
    <ErrorText message={homeError} />
    <button
      class="button save-home"
      type="button"
      disabled={!home || busy || !status.online}
      onclick={() => void saveHome()}
    >
      {t.settings.homeSave}
    </button>
  {/if}
  {#if homeDone}<p class="notice" role="status">
      <span aria-hidden="true">✔</span><span>{t.settings.homeChanged}</span>
    </p>{/if}
</section>

<section class="card" aria-labelledby="delete-title">
  <h2 id="delete-title">{t.settings.deleteTitle}</h2>
  <p>{t.settings.deleteIntro}</p>
  <form
    onsubmit={(event) => {
      event.preventDefault();
      void remove();
    }}
  >
    <PasswordInput
      id="delete-password"
      label={t.settings.deletePassword}
      autocomplete="current-password"
      bind:value={password}
    />
    {#if twoFactor}<TwoFactorInput id="delete-code" bind:value={code} />{/if}
    <ErrorText message={deleteError} />
    <button class="button danger" type="submit" disabled={busy || !password || !status.online}>
      {t.settings.deleteButton}
    </button>
  </form>
</section>

<style>
  section {
    margin-bottom: 1.5rem;
  }

  input {
    width: 100%;
    max-width: 24rem;
    margin-bottom: 0.75rem;
  }

  /* v3.3.1: room between the map and the button on phones (SPEC 14). */
  .save-home {
    margin-top: 0.75rem;
  }

  .pin {
    fill: var(--seal);
    stroke: var(--paper);
  }

  .current {
    fill: var(--wood);
    opacity: 0.7;
  }
</style>
