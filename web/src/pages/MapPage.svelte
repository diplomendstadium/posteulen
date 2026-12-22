<script lang="ts">
  /**
   * Map (SPEC 12.1): own home, contacts, own owls on the way, day and night. Positions and the
   * night areas are recomputed every 5 minutes from the flight plans – no server request.
   * v0.8.5: no flight paths and overnight marks any more (the map got crowded too quickly).
   */
  import { onDestroy } from 'svelte';
  import { t, fill } from '../lib/i18n.svelte.ts';
  import { MAP, TIME } from '@posteulen/shared/constants.ts';
  import { positionAt } from '@posteulen/shared/game/flight.ts';
  import { islandArrival, tripPosition } from '@posteulen/shared/game/vacation.ts';
  import { occupiedBoxes, placeLabels, type LabelRequest } from '@posteulen/shared/map/labels.ts';
  import MapView from '../components/MapView.svelte';
  import { mapInfo, type MapFlight, type MapInfo } from '../lib/owls.ts';
  import { dateTime, time } from '../lib/format.ts';
  import { live } from '../lib/live.svelte.ts';
  import LiveView from '../components/LiveView.svelte';
  import { liveClock, liveOffered, watchLive } from '../lib/live/availability.svelte.ts';
  import type { LiveTrack } from '@posteulen/shared/live/live.ts';

  let info = $state<MapInfo | null>(null);
  let now = $state(Date.now());

  async function load(): Promise<void> {
    try {
      info = await mapInfo();
      now = Date.now();
    } catch {
      // Loaded again with the next update.
    }
  }

  $effect(() => {
    void live.mapVersion;
    void load();
  });

  const timer = setInterval(() => {
    if (document.visibilityState === 'visible') now = Date.now();
  }, MAP.CLIENT_REFRESH_MINUTES * TIME.MINUTE);
  onDestroy(() => clearInterval(timer));

  const owls = $derived(
    (info?.flights ?? []).map((flight) => ({ flight, at: positionAt(flight.segments, now) })),
  );

  /**
   * v1.4: own owls on holiday (SPEC 9.12, 12.1) – each on its way to or from the island, and those
   * resting at the owl care station together as one mark on Inchlonaig.
   */
  const holiday = $derived(
    (info?.vacation?.owls ?? []).map((entry) => ({ ...entry, at: tripPosition(entry.trip, now) })),
  );
  const holidayFlying = $derived(
    holiday.filter((entry) => entry.at.phase === 'out' || entry.at.phase === 'back'),
  );
  const onIsland = $derived(holiday.filter((entry) => entry.at.phase === 'island').length);

  /**
   * v3.0: the live view (SPEC 8.14) from the list below the map – from the flight plans the map
   * already has; the map itself stays as it is.
   */
  let watching = $state<{ owl: string; species: string; track: LiveTrack } | null>(null);
  const anyOnTheWay = $derived(owls.length > 0 || holiday.length > 0);
  $effect(() => {
    if (anyOnTheWay) return watchLive();
  });
  const offered = (track: LiveTrack): boolean => liveClock.now > 0 && liveOffered(track);

  function holidayText(entry: (typeof holiday)[number]): string {
    const back = dateTime(entry.trip.homeAt);
    if (entry.at.phase === 'island') return fill(t.map.vacationIsland, { time: back });
    if (entry.at.phase === 'back') return fill(t.map.vacationBack, { time: back });
    const arrival = islandArrival(entry.trip);
    return arrival === null
      ? fill(t.map.vacationOutTurn, { time: back })
      : fill(t.map.vacationOut, { time: dateTime(arrival) });
  }

  type ToSvg = (lat: number, lon: number) => { x: number; y: number };

  /** Sizes in screen pixels (v0.2: readable on phones); `scale` converts to SVG units. */
  const SIZE = {
    home: 10,
    contact: 9,
    bot: 11,
    owl: 14,
    font: 16,
    owlFont: 15,
    glyph: 19,
  };

  /**
   * The map opens just wide enough to show the user, their contacts and their owls (v0.2);
   * v0.7: without bots (they may live anywhere in later versions).
   */
  const fit = $derived(
    info
      ? [
          info.home,
          ...info.contacts
            .filter((contact) => !contact.bot)
            .map((contact) => ({ lat: contact.lat, lon: contact.lon })),
          ...owls.flatMap(({ at }) => (at ? [at.position] : [])),
          ...holiday.map((entry) => entry.at.point),
        ]
      : null,
  );

  /** Marker positions and non-overlapping label positions for the current zoom. */
  function layout(map: MapInfo, toSvg: ToSvg, scale: number) {
    const home = toSvg(map.home.lat, map.home.lon);
    const flying = owls.flatMap(({ flight, at }) =>
      at ? [{ flight, p: toSvg(at.position.lat, at.position.lon) }] : [],
    );
    const travelling = holidayFlying.map((entry) => ({
      entry,
      p: toSvg(entry.at.point.lat, entry.at.point.lon),
    }));
    const island =
      onIsland > 0 && map.vacation ? toSvg(map.vacation.island.lat, map.vacation.island.lon) : null;
    const contacts = map.contacts.map((contact) => ({
      contact,
      p: toSvg(contact.lat, contact.lon),
      text: `${contact.name ?? t.letters.unknown}${contact.bot ? ` (${t.bots.label})` : ''}`,
    }));
    const requests: LabelRequest[] = [
      {
        key: 'home',
        x: home.x,
        y: home.y,
        radius: SIZE.home * scale,
        text: t.map.legendHome,
        fontSize: SIZE.font * scale,
      },
      ...flying.map(({ flight, p }) => ({
        key: `owl-${flight.id}`,
        x: p.x,
        y: p.y,
        radius: SIZE.owl * scale,
        text: flight.owl.name,
        fontSize: SIZE.owlFont * scale,
      })),
      ...travelling.map(({ entry, p }) => ({
        key: `holiday-${entry.id}`,
        x: p.x,
        y: p.y,
        radius: SIZE.owl * scale,
        text: entry.owl.name,
        fontSize: SIZE.owlFont * scale,
      })),
      ...(island
        ? [
            {
              key: 'island',
              x: island.x,
              y: island.y,
              radius: SIZE.owl * scale,
              text: fill(t.map.island, { count: onIsland }),
              fontSize: SIZE.owlFont * scale,
            },
          ]
        : []),
      ...contacts.map(({ contact, p, text }) => ({
        key: `contact-${contact.id}`,
        x: p.x,
        y: p.y,
        radius: SIZE.bot * scale,
        text,
        fontSize: SIZE.font * scale,
      })),
    ];
    const placed = placeLabels(requests);
    const labels = new Map(placed.map((label) => [label.key, label]));
    const at = (key: string) => labels.get(key) ?? { x: 0, y: 0 };
    return {
      home,
      homeLabel: at('home'),
      flying,
      travelling,
      island,
      contacts,
      at,
      occupied: occupiedBoxes(requests, placed),
    };
  }

  const purposeText = (flight: MapFlight): string =>
    flight.purpose === 'gold'
      ? t.map.purposeGold
      : flight.purpose === 'gift'
        ? t.map.purposeGift
        : flight.purpose === 'chick'
          ? t.map.purposeChick
          : t.map.purposeLetter;

  function whereText(flight: MapFlight, phase: string | undefined, waiting = false): string {
    const next = flight.stops.find((stop) => stop.status === 'pending');
    const parts: string[] = [];
    // v0.8.5: resting at a recipient right now (before: only "Brief" without where).
    const resting = flight.stops.find((stop) => stop.status === 'resting');
    if (resting) {
      parts.push(
        fill(t.map.restingAt, {
          name: resting.name ?? t.letters.unknown,
          time: dateTime(resting.restUntil ?? resting.arrivesAt, true),
        }),
      );
      if (next?.type === 'deliver')
        parts.push(
          fill(t.map.nextStop, {
            name: next.name ?? t.letters.unknown,
            time: dateTime(next.arrivesAt),
          }),
        );
      return parts.join(', ');
    }
    // v1.5.1: the nap before a recipient until the planned arrival (planned delivery).
    if (phase === 'sleep') parts.push(waiting ? t.map.waiting : t.map.sleeping);
    if (next?.type === 'deliver') {
      parts.push(
        fill(t.map.nextStop, {
          name: next.name ?? t.letters.unknown,
          time: dateTime(next.arrivesAt),
        }),
      );
    } else if (next) {
      parts.push(fill(t.map.homeAt, { time: dateTime(next.arrivesAt) }));
    }
    return parts.join(', ');
  }
</script>

<MapView
  label={t.map.worldLabel}
  nightAt={now}
  {fit}
  occupied={(toSvg, scale) => (info ? layout(info, toSvg, scale).occupied : [])}
>
  {#snippet markers(toSvg, scale)}
    {#if info}
      {const view = $derived(layout(info, toSvg, scale))}
      {#each view.contacts as { contact, p, text } (contact.id)}
        {const label = $derived(view.at(`contact-${contact.id}`))}
        <g class={['contact', { bot: contact.bot }]}>
          {#if contact.bot}
            <!-- Bots: a diamond, distinguishable from people without colour (SPEC 14). -->
            <polygon
              points={`${p.x},${p.y - SIZE.bot * scale} ${p.x + SIZE.bot * scale},${p.y} ${p.x},${p.y + SIZE.bot * scale} ${p.x - SIZE.bot * scale},${p.y}`}
              stroke-width={2.5 * scale}
            />
          {:else}
            <circle cx={p.x} cy={p.y} r={SIZE.contact * scale} stroke-width={2.5 * scale} />
          {/if}
          <text x={label.x} y={label.y} font-size={SIZE.font * scale}>{text}</text>
        </g>
      {/each}
      <g class="home">
        <rect
          x={view.home.x - SIZE.home * scale}
          y={view.home.y - SIZE.home * scale}
          width={2 * SIZE.home * scale}
          height={2 * SIZE.home * scale}
          stroke-width={2 * scale}
        />
        <text x={view.homeLabel.x} y={view.homeLabel.y} font-size={SIZE.font * scale}>
          {t.map.legendHome}
        </text>
      </g>
      {#each view.flying as { flight, p } (flight.id)}
        {const label = $derived(view.at(`owl-${flight.id}`))}
        <g class="owl" data-testid="map-owl">
          <circle cx={p.x} cy={p.y} r={SIZE.owl * scale} stroke-width={2.5 * scale} />
          <text
            class="owl-glyph"
            x={p.x}
            y={p.y + 0.36 * SIZE.glyph * scale}
            font-size={SIZE.glyph * scale}
          >
            🦉
          </text>
          <text x={label.x} y={label.y} font-size={SIZE.owlFont * scale}>{flight.owl.name}</text>
        </g>
      {/each}
      {#each view.travelling as { entry, p } (entry.id)}
        {const label = $derived(view.at(`holiday-${entry.id}`))}
        <g class="owl" data-testid="map-owl">
          <circle cx={p.x} cy={p.y} r={SIZE.owl * scale} stroke-width={2.5 * scale} />
          <text
            class="owl-glyph"
            x={p.x}
            y={p.y + 0.36 * SIZE.glyph * scale}
            font-size={SIZE.glyph * scale}
          >
            🦉
          </text>
          <text x={label.x} y={label.y} font-size={SIZE.owlFont * scale}>{entry.owl.name}</text>
        </g>
      {/each}
      {#if view.island}
        {const label = $derived(view.at('island'))}
        <!-- v1.4: the owls resting at the owl care station, one mark with their number. -->
        <g class="owl island" data-testid="map-island">
          <rect
            x={view.island.x - SIZE.owl * scale}
            y={view.island.y - SIZE.owl * scale}
            width={2 * SIZE.owl * scale}
            height={2 * SIZE.owl * scale}
            rx={4 * scale}
            stroke-width={2.5 * scale}
          />
          <text
            class="owl-glyph"
            x={view.island.x}
            y={view.island.y + 0.36 * SIZE.glyph * scale}
            font-size={SIZE.glyph * scale}
          >
            🏝
          </text>
          <text x={label.x} y={label.y} font-size={SIZE.owlFont * scale}>
            {fill(t.map.island, { count: onIsland })}
          </text>
        </g>
      {/if}
    {/if}
  {/snippet}
</MapView>

<ul class="legend card">
  <li><span class="key home-key" aria-hidden="true"></span>{t.map.legendHome}</li>
  <li><span class="key contact-key" aria-hidden="true"></span>{t.map.legendContact}</li>
  <li><span class="key bot-key" aria-hidden="true"></span>{t.map.legendBot}</li>
  <li><span class="key owl-key" aria-hidden="true"></span>{t.map.legendOwl}</li>
  {#if holiday.length > 0}
    <li><span class="key island-key" aria-hidden="true"></span>{t.map.legendIsland}</li>
  {/if}
  <li><span class="key night-key" aria-hidden="true"></span>{t.map.legendNight}</li>
</ul>

{#snippet liveButton(owl: string, species: string, track: LiveTrack)}
  <button
    class="button secondary live-button"
    type="button"
    data-testid="live-button"
    aria-label={fill(t.live.buttonLabel, { owl })}
    onclick={() => (watching = { owl, species, track })}
  >
    {t.live.button}
  </button>
{/snippet}

{#if watching}
  <LiveView
    owl={watching.owl}
    species={watching.species}
    track={watching.track}
    onclose={() => (watching = null)}
  />
{/if}

<section class="card" aria-labelledby="flights-title">
  <h2 id="flights-title">{t.map.flightsTitle}</h2>
  {#if owls.length === 0 && holiday.length === 0}
    <p>{t.map.flightsNone}</p>
  {:else}
    <ul class="flights">
      {#each owls as { flight, at } (flight.id)}
        {const track = $derived({ segments: flight.segments })}
        <li>
          {fill(t.map.flightLine, {
            owl: flight.owl.name,
            purpose: purposeText(flight),
            where: whereText(flight, at?.phase, at?.waiting === true),
          })}
          {#if offered(track)}
            {@render liveButton(flight.owl.name, flight.owl.species, track)}
          {/if}
        </li>
      {/each}
      {#each holiday as entry (entry.id)}
        {const track = $derived({ trip: entry.trip })}
        <li>
          {fill(t.map.flightLine, {
            owl: entry.owl.name,
            purpose: t.map.purposeVacation,
            where: holidayText(entry),
          })}
          {#if offered(track)}
            {@render liveButton(entry.owl.name, entry.owl.species, track)}
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  <p class="hint">
    {fill(t.map.updated, { time: time(now), minutes: MAP.CLIENT_REFRESH_MINUTES })}
  </p>
</section>

<style>
  .live-button {
    display: block;
    margin: 0.35rem 0 0.5rem;
  }

  .contact.bot polygon {
    fill: var(--parchment-deep);
    stroke: var(--wood-dark);
  }

  .contact circle {
    fill: var(--paper);
    stroke: var(--wood-dark);
  }

  .home rect {
    fill: var(--seal);
    stroke: var(--paper);
  }

  .owl circle,
  .island rect {
    fill: var(--wood);
    stroke: var(--paper);
  }

  text {
    text-anchor: middle;
    fill: var(--ink);
    font-family: var(--font-body);
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 0.25em;
    pointer-events: none;
  }

  .owl-glyph {
    stroke: none;
  }

  .legend {
    list-style: none;
    padding: 0.75rem 1rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.25rem;
    margin: 0.75rem 0;
  }

  .legend li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .key {
    display: inline-block;
    width: 1rem;
    height: 1rem;
    border: 2px solid var(--wood-dark);
  }

  .home-key {
    background: var(--seal);
  }

  .contact-key {
    border-radius: 50%;
    background: var(--paper);
  }

  /* v1.4: a rounded square – told apart from the round owls without colour (SPEC 14). */
  .island-key {
    border-radius: 0.2rem;
    background: var(--wood);
  }

  .bot-key {
    width: 0.8rem;
    height: 0.8rem;
    margin: 0 0.1rem;
    transform: rotate(45deg);
    background: var(--parchment-deep);
  }

  .owl-key {
    border-radius: 50%;
    background: var(--wood);
  }

  .night-key {
    background: rgb(25 30 70 / 28%);
  }

  .hint {
    color: var(--ink-soft);
  }
</style>
