<script module lang="ts">
  import { decodePlaces, type PlaceIndex } from '@posteulen/shared/map/places.ts';

  /**
   * The list of places loads once per page, only when someone starts typing (own chunk, not in
   * the service worker's shell).
   */
  let loading: Promise<PlaceIndex> | null = null;
  function loadPlaces(): Promise<PlaceIndex> {
    loading ??= import('@posteulen/shared/map/places-data.ts').then((data) =>
      decodePlaces(data.PLACES_DATA),
    );
    loading.catch(() => (loading = null));
    return loading;
  }
</script>

<script lang="ts">
  /**
   * v3.1.1: choose a home by the name of a town or village instead of tapping the map (SPEC 12.4).
   * The list (GeoNames, places from 1,000 inhabitants in the European section) comes with the
   * app and is searched here in the browser; the server only ever sees the chosen pin.
   */
  import { searchPlaces, type PlaceHit } from '@posteulen/shared/map/places.ts';
  import { i18n, t, fill } from '../lib/i18n.svelte.ts';

  let { onchoose }: { onchoose: (hit: PlaceHit) => void } = $props();

  const id = `place-search-${Math.random().toString(36).slice(2, 8)}`;
  let query = $state('');
  let index = $state.raw<PlaceIndex | null>(null);
  let phase = $state<'idle' | 'loading' | 'failed'>('idle');
  /** The query of the place just chosen: no list until something else is typed. */
  let chosen = $state<string | null>(null);

  const hits = $derived(
    index && query !== chosen ? searchPlaces(index, query, i18n.lang) : ([] as PlaceHit[]),
  );
  const typed = $derived(query.trim().length >= 2 && query !== chosen);

  const countries = $derived(new Intl.DisplayNames([i18n.lang], { type: 'region' }));
  function where(hit: PlaceHit): string {
    let country = hit.country;
    try {
      country = countries.of(hit.country) ?? hit.country;
    } catch {
      // An unknown code stays as it is.
    }
    return hit.region ? `${hit.region}, ${country}` : country;
  }
  const title = (hit: PlaceHit): string => (hit.alias ? `${hit.name} (${hit.alias})` : hit.name);

  function load(): void {
    if (index || phase === 'loading') return;
    phase = 'loading';
    loadPlaces().then(
      (loaded) => {
        index = loaded;
        phase = 'idle';
      },
      () => (phase = 'failed'),
    );
  }

  function choose(hit: PlaceHit): void {
    query = hit.name;
    chosen = hit.name;
    onchoose(hit);
  }

  function keydown(event: KeyboardEvent): void {
    // Enter takes the first place – and never sends the form around the search.
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = hits[0];
    if (first) choose(first);
  }
</script>

<div class="place-search">
  <label for={id}>{t.places.label}</label>
  <input
    {id}
    type="search"
    autocomplete="off"
    spellcheck="false"
    placeholder={t.places.placeholder}
    aria-describedby="{id}-status"
    bind:value={query}
    onfocus={load}
    oninput={load}
    onkeydown={keydown}
  />
  <p id="{id}-status" class="status" role="status">
    {#if phase === 'loading' && typed}
      {t.places.loading}
    {:else if phase === 'failed'}
      {t.places.failed}
    {:else if index && typed}
      {hits.length === 0 ? t.places.none : fill(t.places.hits, { count: hits.length })}
    {/if}
  </p>
  {#if hits.length > 0}
    <ul class="hits" aria-label={t.places.results}>
      {#each hits as hit (`${hit.lat} ${hit.lon} ${hit.name}`)}
        <li>
          <button type="button" class="button secondary" onclick={() => choose(hit)}>
            <span class="name">{title(hit)}</span>
            <span class="where">{where(hit)}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
  <p class="credit">
    {t.places.credit}
    <a href="https://www.geonames.org" target="_blank" rel="noopener noreferrer external">
      GeoNames
    </a> (CC BY 4.0)
  </p>
</div>

<style>
  .place-search {
    margin: 0.5rem 0 0.75rem;
  }
  input {
    max-width: 24rem;
  }
  .status:empty {
    display: none;
  }
  .status {
    margin: 0.35rem 0 0;
  }
  .hits {
    list-style: none;
    margin: 0.35rem 0 0;
    padding: 0;
    max-width: 30rem;
  }
  .hits li + li {
    margin-top: 0.25rem;
  }
  /* A compact row per place: name and where it lies, left-aligned. */
  .hits .button {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.5rem;
    align-items: baseline;
    justify-content: flex-start;
    width: 100%;
    min-height: 2.75rem;
    padding: 0.35rem 0.75rem;
    border-radius: 0.5rem;
    text-align: left;
    font-weight: 400;
  }
  .name {
    font-weight: 700;
  }
  .where {
    font-size: 0.9em;
  }
  .credit {
    margin: 0.1rem 0 0;
    font-size: 0.8rem;
  }
  /* A link is a touch target, too (SPEC 14): at least 44 px high, also in small print. */
  .credit a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    min-width: 2.75rem;
  }
</style>
