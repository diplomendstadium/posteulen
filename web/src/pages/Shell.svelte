<script lang="ts">
  import Banners from '../components/Banners.svelte';
  import VacationBanner from '../components/VacationBanner.svelte';
  import ClutchNotice from '../components/ClutchNotice.svelte';
  import { t, fill, formatGold } from '../lib/i18n.svelte.ts';
  import { VERSION } from '@posteulen/shared/version.ts';
  import Link from '../components/Link.svelte';
  import LanguageFlag from '../components/LanguageFlag.svelte';
  import HelpLink from '../components/HelpLink.svelte';
  import LogoutButton from '../components/LogoutButton.svelte';
  import { route } from '../lib/router.svelte.ts';
  import { onDestroy, onMount } from 'svelte';
  import { watchBottomBar } from '../lib/bottom-bar.ts';
  import { sceneImage } from '../lib/owl-image.ts';
  import { groupScene, homeLight } from '../lib/season.ts';
  import { account, setPushHintHidden } from '../lib/auth.svelte.ts';
  import { edition } from '../lib/edition.svelte.ts';
  import { privileged } from '../lib/purse.ts';
  import { live, startLive, stopLive } from '../lib/live.svelte.ts';
  import { api } from '../lib/api.ts';
  import { dateTime } from '../lib/format.ts';
  import Settings from './Settings.svelte';
  import Letters from './Letters.svelte';
  import Chat from './Chat.svelte';
  import SystemChat from './SystemChat.svelte';
  import AddressBook from './AddressBook.svelte';
  import Owls from './Owls.svelte';
  import Menagerie from './Menagerie.svelte';
  import Bazaar from './Bazaar.svelte';
  import Post from './Post.svelte';
  import Rescue from './Rescue.svelte';
  import MapPage from './MapPage.svelte';
  import OwlOverlay from '../components/OwlOverlay.svelte';
  import { showSystemArrivals } from '../lib/live.svelte.ts';
  import Greeting from '../components/Greeting.svelte';

  onMount(() => startLive());
  /** v2.0.1: the bottom bar stays at the lower edge, also on iPadOS 16 (lib/bottom-bar.ts). */
  let bottomBar = $state<HTMLElement | undefined>();
  onMount(() => (bottomBar ? watchBottomBar(bottomBar) : undefined));
  onDestroy(() => stopLive());

  /**
   * Sections of the logged-in start page (SPEC 8.3). Icons are decorative; text is always shown.
   * v1.3: "Meine Eulen" (tile and heading; the bottom bar keeps the short "Eulen"), the rescue
   * centre with a simplified staff of Aesculapius takes the place of the help (the help is behind
   * the "?" in the top bar, in the settings and in the Explainer Bear's chat).
   */
  const sections = [
    { href: '/app/briefe', label: t.nav.letters, icon: '✉' },
    { href: '/app/eulen', label: t.nav.myOwls, icon: '🦉' },
    // v0.10: the post office takes the place of the finance page.
    { href: '/app/postamt', label: t.nav.post, icon: '📯' },
    { href: '/app/menagerie', label: t.nav.menagerie, icon: '⌂' },
    { href: '/app/adressbuch', label: t.nav.addressBook, icon: '☰' },
    { href: '/app/karte', label: t.nav.map, icon: '⌖' },
    { href: '/app/einstellungen', label: t.nav.settings, icon: '⚙' },
    { href: '/app/rettungsstation', label: t.nav.rescue, icon: '⚕' },
  ] as const;

  const bottomNav = [
    { href: '/app', label: t.nav.home, icon: '⌂' },
    sections[0],
    { ...sections[1], label: t.nav.owls },
    sections[4],
    sections[5],
  ] as const;

  const current = $derived(
    sections.find(
      (section) => section.href === route.path || route.path.startsWith(`${section.href}/`),
    ),
  );
  const chatPeer = $derived(
    route.path.startsWith('/app/briefe/') ? route.path.slice('/app/briefe/'.length) : null,
  );
  /** v2.0.0: the owl bazaar lives behind "Meine Eulen" (SPEC 9.13). */
  const bazaar = $derived(route.path === '/app/eulen/basar');
  const newsTexts = t.news as Record<string, string>;
  /** v0.7.2: an own owl back home shows itself as an overlay, not under "Neuigkeiten". */
  const shownNews = $derived(
    // v2.0.0: so does a swapped owl that landed here (its arrival picture).
    live.news.filter((item) => !['owl_home', 'owl_home_letters', 'bazaar_owl'].includes(item.type)),
  );
  /**
   * Unread letters: "Neue Post!" in the top bar (v0.2). v1.2.4: system messages only show their
   * counter in the list of conversations, not here.
   */
  const unread = $derived(live.chats.reduce((sum, chat) => sum + chat.unread, 0));
  const newPostLetters = Array.from(t.app.newPost);

  // News are shown once on the overview and then removed (SPEC 8.3, 11.5).
  $effect(() => {
    if (current === undefined && live.news.length > 0) {
      const ids = live.news.map((item) => item.id);
      void api('POST', '/api/news/seen', { ids }).catch(() => undefined); // shown again next time
      // Deliveries without a letter show their arrival image with the news (SPEC 9.2.6).
      // v0.7: also an owl back home (its picture at the window).
      const withImage = ['gold_arrived', 'owl_gift', 'chick_gift'];
      if (live.news.some((item) => withImage.includes(item.type)))
        void showSystemArrivals().catch(() => undefined);
    }
  });

  /** The whole menagerie, next to the tiles on wide screens (v0.3.2). */
  // v1.1: by day or night and in the Christmas season at home (Berlin when signed out).
  // Decided anew whenever a page is opened (the shell itself stays).
  const light = $derived.by(() => {
    void route.path;
    return homeLight();
  });
  const group = $derived(sceneImage(groupScene(light)));
  const groupAlt = $derived(
    light.christmas
      ? light.day
        ? t.start.groupAltChristmasDay
        : t.start.groupAltChristmasNight
      : light.day
        ? t.start.groupAlt
        : t.start.groupAltNight,
  );
</script>

<div class="shell">
  <header class="topbar">
    <p class="brand-line">
      <Link href="/app" class="brand">{t.app.name}</Link>
      {#if route.path === '/app'}<span class="version">
          {fill(t.app.version, { version: VERSION })}
        </span>{/if}
    </p>
    {#if unread > 0}
      <!-- Restarts with every new letter; runs about five seconds, then rests (WCAG 2.2.2). -->
      {#key unread}
        <Link href="/app/briefe" class="new-post">
          <span class="new-post-text" aria-hidden="true">
            {#each newPostLetters as letter, index (index)}<span>{letter}</span>{/each}
          </span>
          <span class="visually-hidden">
            {t.app.newPost}
            {fill(t.app.newPostCount, { count: unread })}
          </span>
        </Link>
      {/key}
    {/if}
    <div class="topbar-end">
      <!-- v1.3.2: only the amount (the coin says "gold"); ∞ with the special status (9.1.7). -->
      <p class="gold" data-testid="topbar-gold">
        <span aria-hidden="true">⛀</span>
        <span>{privileged() ? '∞' : formatGold(account.profile?.gold ?? 0)}</span><span
          class="visually-hidden"
        >
          {t.app.goldLabel}
        </span>
      </p>
      <LanguageFlag onwood />
      <HelpLink onwood />
      <LogoutButton />
    </div>
  </header>
  {#if live.pushState !== 'confirmed' && !account.pushHintHidden && !edition.torOnly}
    <p class="push-hint">
      <Link href="/app/einstellungen">{t.push.headerHint}</Link>
      <button class="hide-hint" type="button" onclick={() => setPushHintHidden(true)}>
        {t.push.headerHide}
      </button>
    </p>
  {/if}
  <!-- v1.4: holiday mode (SPEC 8.10). -->
  <VacationBanner />
  <!-- v1.5.0: a chick to give away – banner and daily notice (SPEC 8.5, 9.9). -->
  <ClutchNotice />
  <Banners />

  <div class="content">
    {#if account.notice === 'deletionCancelled'}
      <p class="notice" role="status">
        <span aria-hidden="true">ℹ</span><span>{t.start.deletionCancelled}</span>
      </p>
    {/if}
    {#if current}
      <h1 class="plate">
        {chatPeer === 'system' ? t.letters.system : bazaar ? t.bazaar.title : current.label}
      </h1>
      {#if current.href === '/app/einstellungen'}
        <Settings />
      {:else if chatPeer === 'system'}
        <SystemChat />
      {:else if chatPeer}
        {#key chatPeer}<Chat peerId={chatPeer} />{/key}
      {:else if current.href === '/app/briefe'}
        <Letters />
      {:else if current.href === '/app/adressbuch'}
        <AddressBook />
      {:else if bazaar}
        <Bazaar />
      {:else if current.href === '/app/eulen'}
        <Owls />
      {:else if current.href === '/app/menagerie'}
        <Menagerie />
      {:else if current.href === '/app/postamt'}
        <Post />
      {:else if current.href === '/app/rettungsstation'}
        <Rescue />
      {:else if current.href === '/app/karte'}
        <MapPage />
      {:else}
        <p class="notice"><span aria-hidden="true">ℹ</span><span>{t.pages.notFound}</span></p>
      {/if}
    {:else}
      <h1 class="visually-hidden">{t.nav.home}</h1>
      {#if shownNews.length > 0}
        <section class="news card" aria-labelledby="news-title">
          <h2 id="news-title">{t.news.title}</h2>
          <ul>
            {#each shownNews as item (item.id)}
              <li>
                <span class="when">{dateTime(item.createdAt)}</span>
                {newsTexts[item.type] ?? item.type}
              </li>
            {/each}
          </ul>
        </section>
      {/if}
      <!-- v0.7: a greeting by the time of day at the user's home. -->
      <Greeting />
      <div class="home-grid">
        <ul class="tiles">
          {#each sections as section (section.href)}
            <li>
              <Link href={section.href} class="tile">
                <span class="tile-icon" aria-hidden="true">{section.icon}</span>
                <span>{section.label}</span>
              </Link>
            </li>
          {/each}
        </ul>
        <!-- v0.3.2: on wide screens the whole menagerie keeps the tiles company. -->
        {#if !group.placeholder}
          <figure class="group" data-scene={groupScene(light)}>
            <img
              src={group.files['s480']}
              srcset={`${group.files['s480']} 480w, ${group.files['s960']} 960w`}
              sizes="30rem"
              width="960"
              height="960"
              alt={groupAlt}
              loading="lazy"
              decoding="async"
            />
          </figure>
        {/if}
      </div>
    {/if}
  </div>

  <OwlOverlay />

  <nav class="bottom" data-bottom-nav aria-label={t.nav.main} bind:this={bottomBar}>
    {#each bottomNav as item (item.href)}
      <Link href={item.href} class="bottom-item">
        <span class="bottom-icon" aria-hidden="true">{item.icon}</span>
        <span class="bottom-label">{item.label}</span>
      </Link>
    {/each}
  </nav>
</div>

<style>
  .shell {
    min-height: 100vh;
    padding-bottom: calc(var(--nav-height) + env(safe-area-inset-bottom));
  }

  .topbar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    background: var(--wood);
    color: var(--on-wood);
  }

  .topbar-end {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  /* v0.4: room for the language flag next to the gold on phones. */
  @media (max-width: 30rem) {
    .topbar {
      gap: 0.25rem;
      padding-inline: 0.5rem;
    }
  }

  /*
   * v0.6: on narrow phones "Neue Post!" gets a row of its own below the word mark, gold and
   * flag – otherwise a three-digit gold balance pushed the flag out of the window (320–390 px).
   */
  @media (max-width: 26rem) {
    .topbar {
      flex-wrap: wrap;
      row-gap: 0;
    }

    .topbar :global(.new-post) {
      order: 3;
      flex-basis: 100%;
      justify-content: center;
    }
  }

  .topbar :global(.brand) {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 1.25rem;
    color: var(--on-wood);
    text-decoration: none;
    min-height: 2.75rem;
    display: inline-flex;
    align-items: center;
  }

  .brand-line {
    margin: 0;
    display: flex;
    align-items: flex-start;
  }

  /* Small, top right of the word mark; not a link (v0.2). */
  .version {
    margin: 0.3rem 0 0 0.25rem;
    font-size: 0.7rem;
    white-space: nowrap;
    opacity: 0.85;
  }

  .topbar :global(.new-post) {
    color: #ffe9a8;
    font-weight: 700;
    text-decoration: none;
    min-height: 2.75rem;
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
  }

  .new-post-text span {
    display: inline-block;
    white-space: pre;
    animation: hop 1.6s ease-in-out 3;
  }

  .new-post-text span:nth-child(2) {
    animation-delay: 0.07s;
  }
  .new-post-text span:nth-child(3) {
    animation-delay: 0.14s;
  }
  .new-post-text span:nth-child(4) {
    animation-delay: 0.21s;
  }
  .new-post-text span:nth-child(5) {
    animation-delay: 0.28s;
  }
  .new-post-text span:nth-child(6) {
    animation-delay: 0.35s;
  }
  .new-post-text span:nth-child(7) {
    animation-delay: 0.42s;
  }
  .new-post-text span:nth-child(8) {
    animation-delay: 0.49s;
  }
  .new-post-text span:nth-child(9) {
    animation-delay: 0.56s;
  }
  .new-post-text span:nth-child(10) {
    animation-delay: 0.63s;
  }

  @keyframes hop {
    0%,
    45%,
    100% {
      transform: translateY(0) rotate(0);
    }
    20% {
      transform: translateY(-0.3em) rotate(-4deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .new-post-text span {
      animation: none;
    }
  }

  .gold {
    margin: 0;
    white-space: nowrap;
    display: flex;
    gap: 0.35rem;
    font-weight: 700;
  }

  .push-hint {
    margin: 0;
    padding: 0.25rem 1rem;
    background: var(--parchment-deep);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 0 1rem;
  }

  /* Hides the hint until the next login (v0.3). */
  .hide-hint {
    min-height: 2.75rem;
    padding: 0 0.5rem;
    border: none;
    background: none;
    color: var(--ink-soft);
    font: inherit;
    font-size: 0.9rem;
    text-decoration: underline;
    cursor: pointer;
  }

  .push-hint :global(a) {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
  }

  .news {
    margin-bottom: 1.5rem;
  }

  .news ul {
    margin: 0;
    padding-left: 1.25rem;
  }

  .when {
    color: var(--ink-soft);
    margin-right: 0.5rem;
  }

  .content {
    max-width: 60rem;
    margin: 0 auto;
    padding: 1.25rem 1rem;
  }

  .tiles {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    /* v1.3: minmax(0, …) – a long word („Rettungsstation“) must not widen its column. */
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }

  @media (min-width: 48rem) {
    .tiles {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  /* Group picture only on desktop width, next to the tiles (two columns of tiles there). */
  .group {
    display: none;
    margin: 0;
  }

  .group img {
    display: block;
    width: 100%;
    height: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
  }

  /*
   * v0.4: tiles and picture share the width half and half and are exactly the same height –
   * the square picture sets the height, the four rows of tiles stretch to it (and should the
   * tiles ever need more room, the picture fills it with a minimal crop).
   */
  @media (min-width: 64rem) {
    .home-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 0.75rem;
    }

    .home-grid .tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      grid-auto-rows: 1fr;
    }

    /* Slightly lower tiles, so the square picture sets the height and is not cropped. */
    .home-grid .tiles :global(.tile) {
      min-height: 6rem;
    }

    .group {
      display: block;
      height: 100%;
    }
  }

  .tiles :global(.tile) {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    min-height: 7rem;
    padding: 1rem;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    color: var(--ink);
    font-weight: 700;
    text-decoration: none;
    text-align: center;
    hyphens: auto;
    overflow-wrap: anywhere;
  }

  .tiles :global(.tile:hover) {
    border-color: var(--wood);
    background: var(--parchment-deep);
  }

  .tile-icon {
    font-size: 2rem;
    line-height: 1;
    color: var(--wood);
  }

  .bottom {
    position: fixed;
    inset: auto 0 0 0;
    display: flex;
    justify-content: space-around;
    height: calc(var(--nav-height) + env(safe-area-inset-bottom));
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--paper);
    border-top: 2px solid var(--wood);
  }

  .bottom :global(.bottom-item) {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 2.75rem;
    color: var(--ink);
    text-decoration: none;
    /* v0.6: "Briefwechsel" fits the narrowest phones (320 px: five items of 64 px). */
    font-size: clamp(0.65rem, 3.2vw, 0.8rem);
    font-weight: 700;
    text-align: center;
  }

  .bottom :global(.bottom-item[aria-current='page']) {
    color: var(--seal);
    text-decoration: underline;
    text-decoration-thickness: 3px;
  }

  .bottom-icon {
    font-size: 1.3rem;
    line-height: 1.2;
  }
</style>
