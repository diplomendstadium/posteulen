<script lang="ts">
  /**
   * v3.0: the live view of an owl on its way (SPEC 8.14) – a satellite picture filling the
   * screen, the owl fixed in the middle and flying upwards, the landscape moving beneath it at
   * its real speed. First (and after 28 days again) the player is asked; before a valid consent
   * nothing at all is fetched from the picture service. Nothing can be moved, turned or zoomed.
   * The view ends by itself when the owl lands or sleeps, when it gets dark there or when it
   * leaves the area of the mosaic; in the background it pauses completely. v3.0.1: one opening
   * lasts at most 5 minutes, and an account watches at most 60 minutes per UTC day in this
   * browser – shown once as a calm line, never as a countdown.
   *
   * v3.1.0: the same flight in 3D – the satellite picture draped over the terrain, seen over the
   * owl's shoulder (three.js, loaded only here). The heights come from a second provider and need
   * a consent of their own; the flat view (2D) stays available at any time and takes over by
   * itself without WebGL, on slow devices, without heights or after an error. Closing, hiding or
   * leaving the view stops every request and frame and gives back the graphics card.
   */
  import { onMount } from 'svelte';
  import { LIVE } from '@posteulen/shared/constants.ts';
  import {
    compassPoint,
    nextLiveDay,
    tilePixel,
    viewRadius,
    type LiveTrack,
  } from '@posteulen/shared/live/live.ts';
  import { plumageOf } from '@posteulen/shared/live/plumage.ts';
  import { t, fill } from '../lib/i18n.svelte.ts';
  import { currentContext } from '../lib/context.ts';
  import { duration, time } from '../lib/format.ts';
  import { coveredAt, liveTimeChanged, loadCoverage } from '../lib/live/availability.svelte.ts';
  import {
    consentUntil,
    grantConsent,
    preferredMode,
    rememberMode,
    type LiveMode,
  } from '../lib/live/consent.ts';
  import { LiveEngine, type EngineState, type Frame } from '../lib/live/engine.ts';
  import { fetchPicture } from '../lib/live/fetch-picture.ts';
  import { spendWatchTime, watchTimeLeft } from '../lib/live/watch-time.ts';
  import { LIVE_3D } from '@posteulen/shared/constants.ts';
  import { viewGeometry, type ViewGeometry } from '@posteulen/shared/live/camera.ts';
  import type { GridPoint } from '@posteulen/shared/live/laea.ts';
  import { heightAt, type HeightGrid } from '@posteulen/shared/live/terrain.ts';
  import { fetchTerrainTile, loadHeights, TerrainCache } from '../lib/live/terrain-loader.ts';
  import { LOWEST_LEVEL, PerfGovernor } from '../lib/live/perf.ts';
  import type { Renderer3d } from '../lib/live/renderer3d.ts';
  import { TERRAIN_SOURCES_URL } from '@posteulen/shared/live/terrain-credits.ts';

  let {
    owl,
    species,
    track,
    onclose,
  }: { owl: string; species: string; track: LiveTrack; onclose: () => void } = $props();

  const accountId = currentContext()?.accountId ?? null;
  let step = $state<'consent' | 'terrain' | 'live'>(
    accountId !== null && consentUntil(accountId) !== null ? 'live' : 'consent',
  );
  /** v3.1.0: both consents and the choice of the player – and whether WebGL can draw it. */
  function terrainAllowed(): boolean {
    return accountId !== null && consentUntil(accountId, Date.now(), undefined, 'terrain') !== null;
  }
  let webgl: boolean | null = null;
  /** v3.3.0: the largest texture of this device (from the probe of WebGL). */
  let textureLimit = 0;
  async function canDraw3d(): Promise<boolean> {
    if (webgl === null) {
      const probe = await import('../lib/live/renderer3d.ts');
      webgl = probe.webglAvailable();
      textureLimit = probe.webglTextureLimit();
    }
    return webgl;
  }

  /**
   * v3.3.0: larger pieces (finer pictures on wide stages) only on strong desktop devices – a
   * fine pointer, many cores, plenty of memory where the browser says so, large textures – and
   * only while the device keeps up. Phones and weak devices stay at 2 048 pixels.
   */
  function maxPieceSize(): number {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const strong =
      governor.level === 0 &&
      textureLimit >= 4096 &&
      !window.matchMedia('(pointer: coarse)').matches &&
      (nav.hardwareConcurrency || 0) >= 8 &&
      (nav.deviceMemory ?? 8) >= 8;
    return strong ? LIVE_3D.TILE_MAX_PX_STRONG : LIVE.TILE_MAX_PX;
  }
  let mode = $state<LiveMode>(
    terrainAllowed() && accountId !== null && preferredMode(accountId) !== '2d' ? '3d' : '2d',
  );
  /** Why the view went back to 2D by itself (shown once, calmly). */
  let fallbackNote = $state<string | null>(null);
  /** A frame was drawn in 3D (the owl sits a little lower then). */
  let showing3d = $state(false);
  let engineState = $state<EngineState>({ kind: 'loading', slow: false });
  let speed = $state<number | null>(null);
  /** Watching time left today when the view began (shown once, not counted down). */
  let leftAtStart = $state<number | null>(null);
  let bearing = $state(0);
  let stage = $state<HTMLDivElement>();
  let canvas = $state<HTMLCanvasElement>();
  let canvas3d = $state<HTMLCanvasElement>();
  let renderer: Renderer3d | null = null;
  let rendererLoading = false;
  /**
   * A context given back stays lost on its canvas: every new drawing gets a canvas of its own
   * (the old one goes with the context).
   */
  let canvasGeneration = $state(0);
  /** Terrain tiles of this view – emptied when it closes or goes into the background. */
  const terrainCache = new TerrainCache();
  const governor = new PerfGovernor();
  let view: ViewGeometry = viewGeometry(390, 844);
  /**
   * v3.3.0: how far the ground below the owl falls away within the heights in use (metres,
   * drawn) – the screen then shows ground farther out, and the covered area grows with it.
   */
  let relief: number = LIVE_3D.RELIEF_MIN_M;
  let reliefOf: HeightGrid | null = null;
  let reliefAt = -Infinity;
  let first = $state<HTMLButtonElement>();
  let bird = $state<HTMLDivElement>();

  // v3.0.1: the owl wears roughly the colours of its species – set through the CSSOM (CSP).
  $effect(() => {
    if (!bird) return;
    const colours = plumageOf(species);
    bird.style.setProperty('--owl-body', colours.body);
    bird.style.setProperty('--owl-wing', colours.wing);
    bird.style.setProperty('--owl-line', colours.line);
  });
  let engine: LiveEngine | null = null;
  let size = { width: 0, height: 0, ratio: 1 };
  const year = new Date().getFullYear();

  const ended = $derived(engineState.kind === 'ended' ? engineState.reason : null);
  const SESSION_MINUTES = LIVE.SESSION_MS / 60_000;
  const endText = $derived.by(() => {
    switch (ended) {
      case 'dark':
        return t.live.dark;
      case 'no_imagery':
        return t.live.noImagery;
      case 'session':
        return fill(t.live.sessionOver, { minutes: SESSION_MINUTES });
      case 'today':
        return fill(t.live.todayOver, {
          minutes: LIVE.DAY_MS / 60_000,
          time: time(nextLiveDay(Date.now())),
        });
      default:
        return t.live.landed;
    }
  });

  function timeLeft(): number {
    return accountId === null ? LIVE.DAY_MS : watchTimeLeft(accountId);
  }

  /**
   * Remembered for 28 days; if the browser refuses to store it, it holds for this view only.
   * v3.1.0: "Allow in 3D" agrees to both providers, "Allow 2D only" to the BKG alone.
   */
  async function allow(withTerrain: boolean): Promise<void> {
    if (accountId !== null) {
      grantConsent(accountId);
      if (withTerrain) grantConsent(accountId, Date.now(), undefined, 'terrain');
      rememberMode(accountId, withTerrain ? '3d' : '2d');
    }
    // Without WebGL not a single request for heights: 2D from the start, with a calm note.
    const three = withTerrain && (await canDraw3d());
    mode = three ? '3d' : '2d';
    if (withTerrain && !three) fallbackNote = t.live.fallbackNoWebgl;
    step = 'live';
  }

  /** v3.1.0: the heights asked for from inside the view (the time does not count meanwhile). */
  async function allowTerrain(): Promise<void> {
    if (accountId !== null) {
      grantConsent(accountId, Date.now(), undefined, 'terrain');
      rememberMode(accountId, '3d');
    }
    step = 'live';
    await switchMode('3d');
    resume();
  }

  function declineTerrain(): void {
    step = 'live';
    resume();
  }

  async function switchMode(next: LiveMode): Promise<void> {
    fallbackNote = null;
    if (next === '3d' && !(await canDraw3d())) {
      fallback(t.live.fallbackNoWebgl);
      return;
    }
    mode = next;
    if (next === '2d') releaseRenderer();
    measure();
    engine?.refresh();
  }

  function toggle(): void {
    if (mode === '3d') {
      if (accountId !== null) rememberMode(accountId, '2d');
      void switchMode('2d');
    } else if (!terrainAllowed()) {
      // Ask first – not a single request to the provider of heights before that.
      engine?.stop();
      step = 'terrain';
    } else {
      if (accountId !== null) rememberMode(accountId, '3d');
      void switchMode('3d');
    }
  }

  /** Back to the flat view by itself (no WebGL, too slow, no heights, an error). */
  function fallback(note: string): void {
    mode = '2d';
    fallbackNote = note;
    releaseRenderer();
    engine?.refresh();
  }

  function releaseRenderer(): void {
    if (renderer) {
      renderer.dispose();
      canvasGeneration += 1;
    }
    renderer = null;
    showing3d = false;
    governor.level = 0;
  }

  /** Creates the WebGL drawing lazily (three.js comes as a chunk of its own). */
  function ensureRenderer(): void {
    if (renderer || rendererLoading || !canvas3d || mode !== '3d') return;
    rendererLoading = true;
    void import('../lib/live/renderer3d.ts')
      .then(({ createRenderer3d, webglAvailable }) => {
        rendererLoading = false;
        if (mode !== '3d' || !canvas3d || !engine) return;
        webgl ??= webglAvailable();
        if (!webgl) return fallback(t.live.fallbackNoWebgl);
        try {
          renderer = createRenderer3d(canvas3d, () => fallback(t.live.fallbackError));
        } catch {
          return fallback(t.live.fallbackError);
        }
        governor.grace(Date.now() + 2000);
        measure();
      })
      .catch(() => {
        rendererLoading = false;
        fallback(t.live.fallbackError);
      });
  }

  function pixelRatio3d(): number {
    const device = Math.max(1, window.devicePixelRatio || 1);
    const best = Math.min(LIVE_3D.MAX_PIXEL_RATIO, device);
    const share = governor.level / LOWEST_LEVEL;
    return best - (best - LIVE_3D.MIN_PIXEL_RATIO) * share;
  }

  function measure(): void {
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    size = { width: rect.width, height: rect.height, ratio };
    // Setting the size empties the canvas – only when it really changes.
    const width = Math.round(rect.width * ratio);
    const height = Math.round(rect.height * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    view = viewGeometry(rect.width, rect.height, governor.level, relief);
    renderer?.resize(rect.width, rect.height, pixelRatio3d());
  }

  /**
   * v3.3.0: the fall of the ground below the owl, from the heights in use – looked at with every
   * new grid and every two seconds; a clear change measures the view anew (the camera stays, only
   * the area to load changes).
   */
  function updateRelief(heights: HeightGrid, owl: GridPoint, at: number): void {
    if (heights === reliefOf && at - reliefAt < 2000) return;
    reliefOf = heights;
    reliefAt = at;
    const below = (heightAt(heights, owl.e, owl.n) - heights.min) * LIVE_3D.EXAGGERATION;
    const next = Math.min(LIVE_3D.RELIEF_MAX_M, Math.max(LIVE_3D.RELIEF_MIN_M, below));
    if (Math.abs(next - relief) <= Math.max(100, relief * 0.15)) return;
    relief = next;
    // Only the geometry: resizing the canvases would empty them for a frame.
    view = viewGeometry(size.width, size.height, governor.level, relief);
  }

  /**
   * v3.1.0: a frame in 3D; false if it has to be drawn flat (no renderer or heights yet).
   * v3.3.0: heights suffice – without a picture the terrain is drawn like the map.
   */
  function draw3d(frame: Frame): boolean {
    if (mode !== '3d') return false;
    ensureRenderer();
    if (!renderer || !frame.heights) return false;
    updateRelief(frame.heights, frame.position, frame.at);
    try {
      renderer.draw({
        tile: frame.picture ? frame.tile : null,
        picture: (frame.picture as unknown as ImageBitmap | null) ?? null,
        heights: frame.heights,
        at: frame.at,
        position: frame.position,
        heading: frame.heading,
        speed: frame.speed,
        elapsed: frame.elapsed,
        view,
        lodBias: governor.level,
      });
    } catch {
      fallback(t.live.fallbackError);
      return false;
    }
    const verdict = governor.frame(frame.at);
    if (verdict === 'lower') measure();
    else if (verdict === 'fallback') fallback(t.live.fallbackSlow);
    return true;
  }

  function draw(frame: Frame): void {
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const { ratio } = size;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const in3d = draw3d(frame);
    if (in3d !== showing3d) showing3d = in3d;
    if (in3d) g.clearRect(0, 0, canvas.width, canvas.height);
    else {
      g.fillStyle = '#26332b';
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (!in3d && frame.picture && frame.tile) {
      // The picture drawn at 4 m per CSS pixel (a piece of 10 m per pixel 2.5 times larger).
      const s = (frame.tile.size / frame.tile.px / LIVE.METRES_PER_CSS_PX) * ratio;
      const at = tilePixel(frame.tile, frame.position);
      g.translate(canvas.width / 2, canvas.height / 2);
      // The direction of flight points up: the landscape turns, the owl does not.
      g.rotate(-frame.heading);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(
        frame.picture as unknown as ImageBitmap,
        -at.x * s,
        -at.y * s,
        frame.tile.px * s,
        frame.tile.px * s,
      );
    }
    // A small compass rose: where north is (top left).
    const r = 18 * ratio;
    g.setTransform(1, 0, 0, 1, 16 * ratio + r, 16 * ratio + r);
    g.fillStyle = 'rgb(255 250 240 / 85%)';
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.rotate(frame.north - frame.heading);
    g.fillStyle = '#8b1e1e';
    g.beginPath();
    g.moveTo(0, -r * 0.8);
    g.lineTo(r * 0.3, 0);
    g.lineTo(-r * 0.3, 0);
    g.closePath();
    g.fill();
    g.fillStyle = '#2b1d0e';
    g.beginPath();
    g.moveTo(0, r * 0.8);
    g.lineTo(r * 0.3, 0);
    g.lineTo(-r * 0.3, 0);
    g.closePath();
    g.fill();
  }

  function begin(): void {
    if (engine || !canvas) return;
    measure();
    leftAtStart = timeLeft();
    engine = new LiveEngine(track, {
      now: () => Date.now(),
      requestFrame: (callback) => requestAnimationFrame(callback),
      cancelFrame: (id) => cancelAnimationFrame(id),
      setTimer: (callback, ms) => window.setTimeout(callback, ms),
      clearTimer: (id) => window.clearTimeout(id),
      fetchPicture,
      draw,
      onState: (next) => {
        engineState = next;
        // The buttons under the owls look again at once (today's time may be used up).
        if (next.kind === 'ended') liveTimeChanged();
      },
      onMotion: (kmh, direction) => {
        speed = Math.round(kmh);
        bearing = direction;
      },
      covered: coveredAt,
      radius: () => viewRadius(size.width, size.height),
      timeLeft,
      spend: (ms) => {
        if (accountId !== null) spendWatchTime(accountId, ms);
      },
      // v3.1.0: heights only in 3D and only with the consent to them – asked every time.
      terrain: {
        active: () => mode === '3d' && webgl === true && terrainAllowed(),
        load: (tile, signal) =>
          loadHeights(tile, signal, { cache: terrainCache, fetchTile: fetchTerrainTile }),
        ahead: () => view.ahead,
        radius: () => view.radius,
        maxPx: maxPieceSize,
        onMissing: () => fallback(t.live.fallbackHeights),
      },
    });
    if (document.visibilityState === 'visible') engine.start();
  }

  function visibility(): void {
    if (!engine) return;
    if (document.visibilityState === 'visible') {
      if (step !== 'live') return;
      measure();
      governor.grace(Date.now() + 2000);
      engine.start();
    } else pause();
  }

  /**
   * In the background: no frames, timers or requests; the graphics card and the terrain tiles
   * are given back (only the current piece stays for the return, so it needs no new request).
   */
  function pause(): void {
    engine?.stop();
    releaseRenderer();
    terrainCache.clear();
  }

  function resume(): void {
    if (!engine || document.visibilityState !== 'visible') return;
    measure();
    engine.start();
  }

  $effect(() => {
    if (step !== 'live' || !canvas) return;
    // The coverage is already there when the button showed; loaded here only to be sure.
    void loadCoverage().then(async () => {
      // 3D remembered from last time: only if this device can draw it (no request before).
      if (mode === '3d' && !(await canDraw3d())) fallback(t.live.fallbackNoWebgl);
      begin();
    });
    // A new size is drawn at once (resizing empties the canvases).
    const observer = new ResizeObserver(() => {
      measure();
      engine?.refresh();
    });
    if (stage) observer.observe(stage);
    return () => observer.disconnect();
  });

  onMount(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // The notice is read from its top: focus without scrolling to the buttons at its end.
    first?.focus({ preventScroll: true });
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', stopAll);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', stopAll);
      engine?.destroy();
      engine = null;
      releaseRenderer();
      terrainCache.clear();
      liveTimeChanged();
      opener?.focus();
    };
  });

  function stopAll(): void {
    pause();
  }

  function keydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (step === 'terrain') declineTerrain();
      else onclose();
    }
  }

  let terrainFirst = $state<HTMLButtonElement>();
  $effect(() => {
    if (step === 'terrain') terrainFirst?.focus({ preventScroll: true });
  });
</script>

<svelte:window onkeydown={keydown} />

<div
  class={['live', { asking: step === 'consent' }]}
  role="dialog"
  aria-modal="true"
  aria-labelledby="live-title"
  data-testid="live-view"
  data-state={step === 'consent' ? 'consent' : engineState.kind}
  data-mode={mode}
  data-drawn={showing3d ? '3d' : '2d'}
>
  {#if step === 'consent'}
    <section class="consent card" data-testid="live-consent">
      <h2 id="live-title">{t.live.consentTitle}</h2>
      <p>{t.live.consentPrivacy}</p>
      <p>{t.live.consentProvider}</p>
      <p>{t.live.consentData}</p>
      <p>{t.live.consentNot}</p>
      <p>{t.live.consentTerrain}</p>
      <p>{t.live.consentKeep}</p>
      <p class="choices">
        <button
          bind:this={first}
          class="button"
          type="button"
          data-testid="live-allow-3d"
          onclick={() => void allow(true)}
        >
          {t.live.allow3d}
        </button>
        <button
          class="button"
          type="button"
          data-testid="live-allow-2d"
          onclick={() => void allow(false)}
        >
          {t.live.allow2d}
        </button>
        <button class="button" type="button" onclick={onclose}>{t.live.decline}</button>
      </p>
    </section>
  {:else}
    <div class={['stage', { three: showing3d }]} bind:this={stage}>
      {#key canvasGeneration}
        <canvas class={['terrain', { shown: showing3d }]} bind:this={canvas3d} aria-hidden="true"
        ></canvas>
      {/key}
      <canvas bind:this={canvas} aria-hidden="true"></canvas>
      <div
        bind:this={bird}
        class="owl"
        role="img"
        aria-label={fill(showing3d ? t.live.owlAlt3d : t.live.owlAlt, { owl })}
        data-testid="live-owl"
        data-species={species}
      >
        <svg viewBox="-40 -40 80 80" aria-hidden="true">
          <g class="wing left"><path d="M-6 -6 C -24 -10 -36 -2 -38 8 C -28 4 -18 6 -6 10 Z" /></g>
          <g class="wing right"><path d="M6 -6 C 24 -10 36 -2 38 8 C 28 4 18 6 6 10 Z" /></g>
          <ellipse class="body" cx="0" cy="4" rx="9" ry="15" />
          <path class="tail" d="M-5 17 L 0 26 L 5 17 Z" />
          <circle class="head" cx="0" cy="-12" r="8" />
          <path class="tufts" d="M-6 -17 L -4 -23 L -2 -18 M 6 -17 L 4 -23 L 2 -18" />
          <path class="beak" d="M-1.6 -19 L 0 -22.5 L 1.6 -19 Z" />
        </svg>
      </div>
      <header class="top">
        <h2 id="live-title">{fill(t.live.title, { owl })}</h2>
        <button
          bind:this={first}
          class="close"
          type="button"
          onclick={onclose}
          aria-label={t.live.close}
        >
          <span aria-hidden="true">✕</span>
        </button>
        {#if !ended}
          <!-- v3.1.0: flat or 3D, at any time (3D asks for the heights first). -->
          <button
            class="mode"
            type="button"
            onclick={toggle}
            aria-label={mode === '3d' ? t.live.switchTo2d : t.live.switchTo3d}
            data-testid="live-mode"
          >
            {mode === '3d' ? '2D' : '3D'}
          </button>
        {/if}
        {#if speed !== null && !ended}
          <p class="motion" data-testid="live-motion">
            {fill(t.live.flying, {
              owl,
              speed,
              direction: t.live.directions[compassPoint(bearing)] ?? '',
            })}
          </p>
        {/if}
        {#if leftAtStart !== null && !ended}
          <p class="allowance" data-testid="live-allowance">
            {fill(t.live.allowance, { time: duration(leftAtStart), minutes: SESSION_MINUTES })}
          </p>
        {/if}
      </header>
      {#if engineState.kind === 'loading' && !ended}
        <p class="notice-box" role="status" data-testid="live-loading">
          {engineState.slow ? t.live.loadingSlow : t.live.loading}
        </p>
      {:else if engineState.kind === 'running' && engineState.slow}
        <p class="notice-box slow" role="status" data-testid="live-slow">
          {showing3d ? t.live.slowMap : t.live.slow}
        </p>
      {/if}
      {#if fallbackNote && !ended}
        <p class="notice-box slow" role="status" data-testid="live-fallback">{fallbackNote}</p>
      {/if}
      {#if step === 'terrain'}
        <div
          class="terrain-ask card"
          role="alertdialog"
          aria-labelledby="live-terrain-title"
          data-testid="live-terrain-consent"
        >
          <h3 id="live-terrain-title">{t.live.terrainTitle}</h3>
          <p>{t.live.consentTerrain}</p>
          <p>{t.live.terrainKeep}</p>
          <p class="choices">
            <button
              bind:this={terrainFirst}
              class="button"
              type="button"
              onclick={() => void allowTerrain()}
            >
              {t.live.allowTerrain}
            </button>
            <button class="button" type="button" onclick={declineTerrain}>
              {t.live.decline}
            </button>
          </p>
        </div>
      {/if}
      {#if ended}
        <div class="ended card" role="alert" data-testid="live-ended" data-reason={ended}>
          <p>{endText}</p>
          <button class="button" type="button" onclick={onclose}>{t.live.back}</button>
        </div>
      {/if}
      <p class="credit" data-testid="live-credit">
        {fill(t.live.credit, { year })} · {t.live.creditBy}
        <a href="https://www.bkg.bund.de" target="_blank" rel="noopener noreferrer external">BKG</a>
        {#if mode === '3d'}
          <br />{t.live.creditTerrain}
          <a href={TERRAIN_SOURCES_URL} target="_blank" rel="noopener noreferrer external">
            {t.live.creditTerrainLink}
          </a>
        {/if}
      </p>
    </div>
  {/if}
</div>

<style>
  .live {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    background: rgb(20 14 8 / 94%);
    overflow: auto;
    overscroll-behavior: contain;
  }

  /* Centred with auto margins: a notice taller than the screen still scrolls from its top. */
  .live.asking {
    padding: max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right))
      max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
  }

  .consent {
    max-width: 36rem;
    margin: auto;
  }

  .stage {
    margin: auto;
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 1.25rem;
  }

  .choices .button {
    flex: 1 1 12rem;
  }

  .stage {
    position: relative;
    width: min(100vw, 100rem);
    max-width: 1600px;
    height: 100dvh;
    max-height: 1600px;
    overflow: hidden;
    background: #26332b;
  }

  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  /* v3.1.0: the WebGL picture lies below the flat canvas (which then carries only the compass). */
  canvas.terrain {
    visibility: hidden;
  }

  canvas.terrain.shown {
    visibility: visible;
  }

  /* Over the shoulder: the owl a little below the middle. */
  .three .owl {
    top: 58%;
  }

  .mode {
    position: absolute;
    top: calc(max(0.5rem, env(safe-area-inset-top)) + 3.25rem);
    right: max(0.5rem, env(safe-area-inset-right));
    width: 2.75rem;
    height: 2.75rem;
    border: 2px solid var(--paper);
    border-radius: 50%;
    color: var(--paper);
    font-weight: 700;
    background: rgb(20 14 8 / 60%);
    cursor: pointer;
  }

  .mode:focus-visible {
    outline: 3px solid var(--paper);
    outline-offset: 2px;
  }

  .terrain-ask {
    position: absolute;
    top: 50%;
    left: 50%;
    width: min(32rem, calc(100% - 2rem));
    max-height: calc(100% - 2rem);
    overflow: auto;
    transform: translate(-50%, -50%);
  }

  .owl {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 5rem;
    height: 5rem;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }

  .owl svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  /* v3.0.1: colours of the species (--owl-body, --owl-wing, --owl-line, from plumage.ts). */
  .wing path {
    fill: var(--owl-wing, #7a5232);
    stroke: var(--owl-line, #3f1f08);
    stroke-width: 1.2;
  }

  .body,
  .head {
    fill: var(--owl-body, #a0714a);
    stroke: var(--owl-line, #3f1f08);
    stroke-width: 1.2;
  }

  .tail {
    fill: var(--owl-wing, #7a5232);
    stroke: var(--owl-line, #3f1f08);
    stroke-width: 1;
  }

  .tufts {
    fill: none;
    stroke: var(--owl-line, #3f1f08);
    stroke-width: 1.4;
    stroke-linejoin: round;
  }

  .beak {
    fill: #e0b23c;
  }

  /* Wing beats: slow, like gliding with a stroke now and then. */
  .wing {
    animation: beat 1.6s ease-in-out infinite;
  }

  .wing.left {
    transform-origin: -6px 2px;
  }

  .wing.right {
    transform-origin: 6px 2px;
  }

  @keyframes beat {
    0%,
    55%,
    100% {
      transform: scaleX(1);
    }

    70% {
      transform: scaleX(0.45);
    }

    85% {
      transform: scaleX(1.05);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .wing {
      animation: none;
    }
  }

  .top {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    padding: max(0.5rem, env(safe-area-inset-top)) 3.5rem 0.5rem 4.5rem;
    color: var(--paper);
    text-align: center;
    background: linear-gradient(rgb(20 14 8 / 70%), rgb(20 14 8 / 0%));
  }

  .top h2 {
    margin: 0.25rem 0 0;
    color: var(--paper);
    font-size: 1.1rem;
  }

  .motion {
    margin: 0.25rem 0 0;
    font-size: 0.9rem;
  }

  .allowance {
    margin: 0.15rem 0 0;
    font-size: 0.8rem;
    opacity: 0.9;
  }

  .close {
    position: absolute;
    top: max(0.5rem, env(safe-area-inset-top));
    right: max(0.5rem, env(safe-area-inset-right));
    width: 2.75rem;
    height: 2.75rem;
    border: 2px solid var(--paper);
    border-radius: 50%;
    color: var(--paper);
    font-size: 1.2rem;
    background: rgb(20 14 8 / 60%);
    cursor: pointer;
  }

  .close:focus-visible {
    outline: 3px solid var(--paper);
    outline-offset: 2px;
  }

  .notice-box {
    position: absolute;
    top: 50%;
    right: 1rem;
    left: 1rem;
    max-width: 26rem;
    margin: 4rem auto 0;
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    color: var(--paper);
    text-align: center;
    background: rgb(20 14 8 / 75%);
  }

  .notice-box.slow {
    top: auto;
    bottom: 3.5rem;
    margin-top: 0;
  }

  .ended {
    position: absolute;
    top: 50%;
    left: 50%;
    width: min(26rem, calc(100% - 2rem));
    transform: translate(-50%, -50%);
    text-align: center;
  }

  .credit {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    margin: 0;
    padding: 0.35rem max(0.5rem, env(safe-area-inset-right))
      max(0.35rem, env(safe-area-inset-bottom)) max(0.5rem, env(safe-area-inset-left));
    color: var(--paper);
    font-size: 0.75rem;
    line-height: 1.3;
    text-align: center;
    background: rgb(20 14 8 / 70%);
  }

  .credit a {
    color: var(--paper);
  }
</style>
