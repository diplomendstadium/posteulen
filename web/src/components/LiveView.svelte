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
  import { consentUntil, grantConsent } from '../lib/live/consent.ts';
  import { LiveEngine, type EngineState, type Frame } from '../lib/live/engine.ts';
  import { fetchPicture } from '../lib/live/fetch-picture.ts';
  import { spendWatchTime, watchTimeLeft } from '../lib/live/watch-time.ts';

  let {
    owl,
    species,
    track,
    onclose,
  }: { owl: string; species: string; track: LiveTrack; onclose: () => void } = $props();

  const accountId = currentContext()?.accountId ?? null;
  let step = $state<'consent' | 'live'>(
    accountId !== null && consentUntil(accountId) !== null ? 'live' : 'consent',
  );
  let engineState = $state<EngineState>({ kind: 'loading', slow: false });
  let speed = $state<number | null>(null);
  /** Watching time left today when the view began (shown once, not counted down). */
  let leftAtStart = $state<number | null>(null);
  let bearing = $state(0);
  let stage = $state<HTMLDivElement>();
  let canvas = $state<HTMLCanvasElement>();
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
  /** Native pixels of 10 m drawn as 2.5 CSS pixels (4 m each). */
  const SCALE = LIVE.NATIVE_METRES_PER_PX / LIVE.METRES_PER_CSS_PX;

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

  function allow(): void {
    // Remembered for 28 days; if the browser refuses to store it, it holds for this view only.
    if (accountId !== null) grantConsent(accountId);
    step = 'live';
  }

  function measure(): void {
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    size = { width: rect.width, height: rect.height, ratio };
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
  }

  function draw(frame: Frame): void {
    const g = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !g) return;
    const { ratio } = size;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#26332b';
    g.fillRect(0, 0, canvas.width, canvas.height);
    if (frame.picture && frame.tile) {
      const s = SCALE * ratio;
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
    });
    if (document.visibilityState === 'visible') engine.start();
  }

  function visibility(): void {
    if (!engine) return;
    if (document.visibilityState === 'visible') {
      measure();
      engine.start();
    } else engine.stop();
  }

  $effect(() => {
    if (step !== 'live' || !canvas) return;
    // The coverage is already there when the button showed; loaded here only to be sure.
    void loadCoverage().then(begin);
    const observer = new ResizeObserver(measure);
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
      liveTimeChanged();
      opener?.focus();
    };
  });

  function stopAll(): void {
    engine?.stop();
  }

  function keydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      onclose();
    }
  }
</script>

<svelte:window onkeydown={keydown} />

<div
  class="live"
  class:asking={step === 'consent'}
  role="dialog"
  aria-modal="true"
  aria-labelledby="live-title"
  data-testid="live-view"
  data-state={step === 'consent' ? 'consent' : engineState.kind}
>
  {#if step === 'consent'}
    <section class="consent card" data-testid="live-consent">
      <h2 id="live-title">{t.live.consentTitle}</h2>
      <p>{t.live.consentPrivacy}</p>
      <p>{t.live.consentProvider}</p>
      <p>{t.live.consentData}</p>
      <p>{t.live.consentNot}</p>
      <p>{t.live.consentKeep}</p>
      <p class="choices">
        <button bind:this={first} class="button" type="button" onclick={allow}>
          {t.live.allow}
        </button>
        <button class="button" type="button" onclick={onclose}>{t.live.decline}</button>
      </p>
    </section>
  {:else}
    <div class="stage" bind:this={stage}>
      <canvas bind:this={canvas} aria-hidden="true"></canvas>
      <div
        bind:this={bird}
        class="owl"
        role="img"
        aria-label={fill(t.live.owlAlt, { owl })}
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
        <p class="notice-box slow" role="status" data-testid="live-slow">{t.live.slow}</p>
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
