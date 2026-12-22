<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { t, fill, speciesName, goldText } from '../lib/i18n.svelte.ts';
  import Compose from '../components/Compose.svelte';
  import PictureViewer from '../components/PictureViewer.svelte';
  import LetterText from '../components/LetterText.svelte';
  import Link from '../components/Link.svelte';
  import { api } from '../lib/api.ts';
  import { date, dateTime, time } from '../lib/format.ts';
  import {
    loadConversation,
    noteFailure,
    reportableFailures,
    type ShownLetter,
  } from '../lib/letters.ts';
  import LetterDiagnosis from '../components/LetterDiagnosis.svelte';
  import { currentContext, isCurrent } from '../lib/context.ts';
  import { live, markChatRead, refreshTopics } from '../lib/live.svelte.ts';
  import { account } from '../lib/auth.svelte.ts';
  import { navigate } from '../lib/router.svelte.ts';
  import { vault } from '../lib/vault.svelte.ts';
  import { showSceneImage } from '../lib/overlay.svelte.ts';
  import { deckleClass } from '../lib/deckle.ts';
  import { bagItem } from '../lib/purse.ts';
  import { scrollToLatest, scrollToLetter } from '../lib/scroll.ts';
  import { clearReplyWith, clearWriteWith, replyWith, writeWith } from '../lib/reply.svelte.ts';

  let { peerId }: { peerId: string } = $props();

  let letters = $state<ShownLetter[]>([]);
  /**
   * v3.3.0: the keys of the chat were still loading at the last load – letters wait and offer no
   * error report yet (SPEC 8.4.2).
   */
  let keysPending = $state(true);
  /**
   * v3.3.0: letters whose error report was started – the report stays below them, also once the
   * letter is readable again (a report is still possible).
   */
  let recovered = $state<Record<string, true>>({});
  /** v1.1: the Christmas parchment pair of this chat (1–4), the same for both sides. */
  let christmasPaper = $state(1);
  /** v0.8.5: a bot picture shown full screen. */
  let enlarged = $state<{ src: string; alt: string } | null>(null);
  let loading = $state(true);
  let list = $state<HTMLOListElement>();
  /**
   * v1.3.2: a long conversation shows its latest letters first; v3.0: every tap on "Ältere
   * Briefe im Keller suchen" reaches 30 letters further back, until the chat is reopened (8.4).
   */
  let more = 0;
  /** v3.0: until the first answer, a notice says that the owls are still sorting (8.4). */
  let sorting = $state(true);
  let older = $state(0);
  let digging = $state(false);
  /** The first load jumps to the latest letter, a sent letter scrolls to it (v0.4). */
  let jump: 'instant' | 'smooth' | null = 'instant';

  const chat = $derived(live.chats.find((c) => c.peerId === peerId));
  const contact = $derived(live.contacts.find((c) => c.userId === peerId));
  const bot = $derived(live.bots.find((b) => b.userId === peerId));
  const name = $derived(contact?.name ?? bot?.name ?? chat?.name ?? t.letters.unknown);
  const writableFrom = $derived(
    bot?.writableFrom !== null && bot?.writableFrom !== undefined && bot.writableFrom > Date.now()
      ? bot.writableFrom
      : null,
  );
  /** Letters in handwriting unless the user prefers the plain font (settings, v0.2). */
  const print = $derived(account.profile?.lettersPrint ?? false);
  const retention = $derived(
    fill(t.letters.retentionHint, {
      period:
        (account.profile?.letterRetentionDays ?? 365) >= 365
          ? t.letters.retentionYear
          : fill(t.letters.retentionDays, { days: account.profile?.letterRetentionDays ?? 365 }),
    }),
  );

  /**
   * Every load gets a number; only the latest one may change the page or report anything – an
   * earlier, slower answer is dropped. Loads are bound to the account context they started in
   * (SPEC 5.5).
   */
  let latestLoad = 0;

  async function load(): Promise<void> {
    const ticket = ++latestLoad;
    const context = currentContext();
    if (!context) return;
    try {
      const conversation = await loadConversation(peerId, context, more);
      if (ticket !== latestLoad || !isCurrent(context)) return;
      letters = conversation.letters;
      keysPending = conversation.keysPending;
      // v3.3.0: when this device first could not show a letter (for an error report).
      for (const letter of conversation.letters)
        if (letter.text === null && letter.failure !== 'keys_pending')
          noteFailure(context.accountId, letter.id);
      older = conversation.older;
      christmasPaper = conversation.christmasPaper;
      loading = false;
      sorting = false;
      if (jump !== null && letters.length > 0) {
        const smooth = jump === 'smooth';
        jump = null;
        await tick();
        // v0.7: opening a chat starts at the oldest unread letter; without one at the latest.
        const firstUnread = smooth
          ? undefined
          : letters.find((l) => l.role === 'recipient' && l.status === 'delivered' && !l.read);
        if (firstUnread) await scrollToLetter(list, firstUnread.id);
        else await scrollToLatest(list, smooth);
      }
      // A letter counts as read once it is shown in the visible conversation (SPEC 8.4). One
      // that could not be verified – with the complete keys of this account – is reported as
      // unreadable instead; while keys are still loading, nothing is reported.
      const unread = letters.filter(
        (l) => l.role === 'recipient' && l.status === 'delivered' && !l.read,
      );
      if (unread.length > 0 && document.visibilityState === 'visible') {
        const valid = unread.filter((l) => l.text !== null).map((l) => l.id);
        if (valid.length > 0) {
          if (ticket !== latestLoad || !isCurrent(context)) return;
          await api('POST', '/api/letters/read', { ids: valid }, { context });
        }
        // v0.8.2: with the technical reason for the admin's error log (one report per reason).
        for (const [reason, ids] of reportableFailures(conversation)) {
          if (ticket !== latestLoad || !isCurrent(context)) return;
          await api('POST', '/api/letters/unreadable', { ids, reason }, { context });
        }
        if (ticket === latestLoad && isCurrent(context) && !conversation.keysPending) {
          markChatRead(peerId);
        }
      }
      // v1.1: the arrival images no longer wait for the chat – the app shows them at the first
      // opportunity (live.svelte.ts, showArrivals).
    } catch {
      // Offline, outdated or navigated away: the next update (SSE or return to the app) loads
      // again.
      if (ticket === latestLoad) sorting = false;
    }
  }

  onMount(() => {
    void load();
  });

  $effect(() => {
    void live.chatVersion;
    // Loaded again once the contact's keys are there (SPEC 5.7: checked again after waiting).
    void vault.synced;
    void load();
  });

  /** v1.3.2: loads the older letters and keeps the letter that was at the top in view. */
  async function digOlder(): Promise<void> {
    if (digging) return;
    const first = letters[0]?.id;
    more += 1;
    digging = true;
    try {
      await load();
      await tick();
      if (first) await scrollToLetter(list, first);
    } finally {
      digging = false;
    }
  }

  /**
   * v1.5.2: what came with the letter, one plate for every kind (SPEC 8.4): gold, an owl, a
   * chick, an owl from a bot (by species) and owl biscuits, treats or mealworms from a bot.
   */
  function enclosure(letter: ShownLetter): { icon: string; text: string } | null {
    const item = letter.enclosure;
    if (!item) return null;
    if ('gold' in item)
      return { icon: '🪙', text: fill(t.letters.withGold, { amount: goldText(item.gold) }) };
    if ('owl' in item) return { icon: '🦉', text: fill(t.letters.withOwl, { owl: item.owl }) };
    if ('species' in item) {
      // v3.3.0: as a chick and with its name, if the bot's event gave it one.
      const text = item.chick
        ? item.name
          ? t.letters.withSpeciesChickNamed
          : t.letters.withSpeciesChick
        : item.name
          ? t.letters.withSpeciesNamed
          : t.letters.withSpecies;
      return {
        icon: item.chick ? '🐣' : '🦉',
        text: fill(text, { species: speciesName(item.species), owl: item.name ?? '' }),
      };
    }
    if ('chick' in item)
      return { icon: '🐣', text: fill(t.letters.withChick, { owl: item.chick }) };
    const icons = { biscuits: '🍪', treats: '🍬', mealworms: '🪱' } as const;
    return {
      icon: icons[item.bag],
      text: fill(t.letters.withItems, { items: bagItem(item.bag, item.count) }),
    };
  }

  /**
   * v0.8.3: short letters lie slightly tilted on the table; from this height they stand straight
   * and without the drop shadow – a tilted very long sheet ran out of the window sideways (the
   * page then scrolled sideways and the bars went out of sight), and a filter on a huge layer is
   * expensive.
   */
  const STRAIGHT_FROM_PX = 1200;
  function tilt(sheet: HTMLElement) {
    const update = (): void => {
      sheet.parentElement?.classList.toggle('straight', sheet.offsetHeight > STRAIGHT_FROM_PX);
    };
    const observer = new ResizeObserver(update);
    observer.observe(sheet);
    update();
    return () => observer.disconnect();
  }

  /**
   * v1.1: the parchment of a letter – Christmas parchment of this chat's pair for letters
   * written in the Christmas season (A own, B the other side's), otherwise as before.
   */
  function paperClass(letter: ShownLetter): string {
    const own = letter.role === 'sender';
    if (letter.christmas) return `christmas-${christmasPaper}${own ? 'A' : 'B'}`;
    return own ? 'parchment-own' : 'parchment-other';
  }

  function statusText(letter: ShownLetter): string {
    if (letter.status === 'returned') return t.letters.returned;
    if (letter.status === 'in_flight')
      return fill(t.letters.inFlight, { time: dateTime(letter.arrivesAt) });
    // v0.8.2: no read receipts – only "delivered"; a letter the recipient could not read was
    // "lost" by the owl.
    if (letter.unreadable) return t.letters.unreadable;
    return t.letters.delivered;
  }

  /**
   * v0.7.2: bots are not in the address book any more – a single bot is removed in its chat
   * (for good: chat, memory, planned letters and gold go).
   */
  async function removeThisBot(): Promise<void> {
    if (!confirm(fill(t.bots.removeConfirm, { name }))) return;
    await api('DELETE', `/api/contacts/${peerId}`);
    void refreshTopics('contacts', 'chats', 'map');
    navigate('/app/briefe');
  }

  /** v0.7: "Burn all letters" – confirmed first, then the letters go up in the fireplace. */
  async function burnLetters(): Promise<void> {
    if (!confirm(t.letters.deleteConfirm)) return;
    await api('DELETE', `/api/chats/${peerId}`);
    showSceneImage('burn', t.letters.burnCaption, t.letters.burnAlt);
    navigate('/app/briefe');
  }

  /** "Brought by Waldi (tawny owl)", for loan owls and visiting owls with a note (v0.7). */
  function carrierText(letter: ShownLetter): string {
    const species = speciesName(letter.owl.species);
    let what = species;
    if (letter.owl.carrier === 'loan') what = fill(t.letters.carrierLoan, { species });
    else if (letter.owl.carrier === 'own' && letter.role === 'recipient')
      what = fill(t.letters.carrierYours, { species });
    else if (letter.owl.carrier === 'foreign' && letter.role === 'sender')
      what = fill(t.letters.carrierOf, {
        species,
        name: letter.owl.holderName ?? t.letters.unknown,
      });
    return fill(letter.status === 'in_flight' ? t.letters.carriedBy : t.letters.from, {
      owl: letter.owl.name,
      species: what,
    });
  }
  /**
   * v0.10.1: "Empfangen am … um …" with the arrival for letters to me, "Abgeschickt am … um …"
   * with the sending time for my own (SPEC 8.4). When the other side wrote a letter is not shown.
   */
  function stamp(letter: ShownLetter): string {
    const at = letter.role === 'recipient' ? letter.arrivesAt : letter.sentAt;
    return fill(letter.role === 'recipient' ? t.letters.receivedAt : t.letters.sentOffAt, {
      date: date(at),
      time: time(at),
    });
  }
</script>

<p class="partner plate">
  <span class="name">{name}</span>
  {#if bot}<span class="bot-label"><span aria-hidden="true">🤖</span> {t.bots.label}</span>{/if}
</p>
{#if bot}
  <p class="notice bot-notice" data-testid="bot-notice">
    <span aria-hidden="true">🔓</span><span>{t.bots.notice}</span>
  </p>
  <p class="hint crisis plate">{t.bots.crisis}</p>
{/if}
{#if contact?.keyWarning}
  <p class="warning" role="alert">
    <span aria-hidden="true">⚠</span><span>{fill(t.contacts.keyWarningLong, { name })}</span>
  </p>
{/if}
{#if !contact && !bot && !loading}<p class="notice">
    <span aria-hidden="true">ℹ</span><span>{t.letters.notContact}</span>
  </p>{/if}

<p class="hint retention plate">{retention}</p>

{#if sorting && letters.length === 0}
  <p class="notice sorting" role="status" data-testid="letters-sorting">
    <span aria-hidden="true">🦉</span><span>{t.letters.sorting}</span>
  </p>
{/if}

{#if older > 0}
  <p class="older">
    <button
      class="button secondary"
      type="button"
      disabled={digging}
      data-testid="older-letters"
      onclick={() => void digOlder()}
    >
      {digging ? t.letters.olderLoading : t.letters.older}
    </button>
  </p>
{/if}

<ol class={['letters', { print }]} aria-live="polite" bind:this={list}>
  {#each letters as letter (letter.id)}
    <li class={['letter', { mine: letter.role === 'sender' }]} data-letter-id={letter.id}>
      <article
        class={`sheet ${deckleClass(letter.id)} ${paperClass(letter)}`}
        data-christmas={letter.christmas ? christmasPaper : undefined}
        {@attach tilt}
      >
        {#if enclosure(letter)}
          {const plate = $derived(enclosure(letter))}
          <p class="enclosure" data-testid="enclosure">
            <span aria-hidden="true">{plate?.icon}</span><span>{plate?.text}</span>
          </p>
        {/if}
        {#if letter.text !== null}
          <LetterText text={letter.text} mono={letter.style === 'mono'} />
          {#if letter.media && letter.media.length > 0 && letter.role === 'recipient'}
            <!-- v0.8: pictures of a control-centre bot, below the letter, without file names. -->
            <div class="pictures">
              {#each letter.media as id, index (id)}
                {const alt = $derived(fill(t.bots.pictureAlt, { n: index + 1, name }))}
                <!-- v0.8.5: a tap shows the picture full screen. -->
                <button
                  type="button"
                  class="picture"
                  aria-label={`${alt} – ${t.bots.pictureOpen}`}
                  onclick={() => (enlarged = { src: `/api/bot-media/${id}`, alt })}
                >
                  <img src={`/api/bot-media/${id}`} {alt} loading="lazy" />
                </button>
              {/each}
            </div>
          {/if}
        {:else}
          <!-- v0.8.2: technical failures in the language of the game (the admin gets the reason). -->
          {#if letter.failure === 'keys_pending'}
            <!-- The contact's keys are still loading: no verdict yet, checked again soon. -->
            <p class="pending" role="status">
              <span aria-hidden="true">🔏</span>
              {t.letters.keysLoading}
            </p>
          {:else}
            <p class="invalid">
              <span aria-hidden="true">💧</span>
              {letter.role === 'sender' ? t.letters.unreadable : t.letters.invalid}
            </p>
          {/if}
        {/if}
      </article>
      <!-- v3.3.0: only for a failure on this device, once the regular sync and checks are done
           (not for the sender's notice that the other side could not read it). -->
      {#if (letter.text === null && letter.failure !== 'keys_pending' && !keysPending) || recovered[letter.id]}
        <LetterDiagnosis
          {peerId}
          {letter}
          more={() => more}
          onstart={() => (recovered[letter.id] = true)}
          onrecovered={() => {
            recovered[letter.id] = true;
            void load();
          }}
        />
      {/if}
      <!-- v1.2: time, parchment, carrier and status below the sheet, on a small plate; the
           parchment holds only the letter. -->
      <div class="under">
        <p class="meta">
          <!-- v0.10.1: received letters say when they arrived, never when they were written. -->
          {stamp(letter)} · {letter.parchment === 'large' ? t.letters.large : t.letters.small}
          {#if letter.status !== 'returned'}
            · {carrierText(letter)}{/if}
        </p>
        {#if letter.role === 'sender'}
          <p class="status">
            <span aria-hidden="true">
              {letter.status === 'returned'
                ? '↩'
                : letter.status === 'in_flight'
                  ? '🦉'
                  : letter.unreadable
                    ? '🪶'
                    : '✔'}
            </span>
            {statusText(letter)}
          </p>
        {/if}
      </div>
    </li>
  {/each}
</ol>

{#if contact && contact.active && !contact.keyWarning}
  <Compose
    {peerId}
    {christmasPaper}
    guestOwl={replyWith.peerId === peerId ? replyWith.owlId : null}
    presetOwl={writeWith.peerId === peerId ? writeWith.owlId : null}
    presetRecipients={writeWith.peerId === peerId ? writeWith.recipients : null}
    onsent={() => {
      clearReplyWith();
      clearWriteWith();
      jump = 'smooth';
      void load();
    }}
  />
{:else if bot}
  {#if bot.type === 'explainer'}
    <!-- v1.3: the help between the Explainer Bear's last letter and the editor (SPEC 8.4, 8.11). -->
    <p class="help-link" data-testid="explainer-help">
      <span aria-hidden="true">?</span>
      <span>{t.bots.helpHint}</span>
      <Link href="/hilfe">{t.bots.helpLink}</Link>
    </p>
  {/if}
  {#if writableFrom !== null}
    <p class="notice">
      <span aria-hidden="true">⏳</span><span>
        {fill(t.bots.writableFrom, { time: dateTime(writableFrom) })}
      </span>
    </p>
  {:else}
    {#if bot.type === 'central' && !bot.playerOwls}
      <p class="notice"><span aria-hidden="true">🦉</span><span>{t.bots.botOwlOnly}</span></p>
    {/if}
    <Compose
      {peerId}
      {christmasPaper}
      bot
      guestOnly={bot.type === 'central' && !bot.playerOwls}
      guestOwl={replyWith.peerId === peerId ? replyWith.owlId : null}
      presetOwl={writeWith.peerId === peerId ? writeWith.owlId : null}
      onsent={() => {
        clearReplyWith();
        clearWriteWith();
        jump = 'smooth';
        void load();
        void refreshTopics('contacts');
      }}
    />
  {/if}
{/if}

{#if enlarged}
  <PictureViewer src={enlarged.src} alt={enlarged.alt} onclose={() => (enlarged = null)} />
{/if}

<p class="danger">
  <button class="button secondary" type="button" onclick={() => void burnLetters()}>
    {t.letters.burnAll}
  </button>
  {#if bot}
    <button class="button secondary" type="button" onclick={() => void removeThisBot()}>
      {fill(t.bots.remove, { name })}
    </button>
  {/if}
</p>

<style>
  /* v1.3.2: "Ältere Briefe im Keller suchen" above the oldest letter shown (SPEC 8.4). */
  .older {
    margin: 0 0 1.5rem;
    text-align: center;
  }

  .pictures {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .pictures .picture {
    padding: 0;
    border: none;
    background: none;
    cursor: zoom-in;
    max-width: 100%;
  }

  .pictures img {
    display: block;
    max-width: 100%;
    max-height: 20rem;
    border-radius: 0.25rem;
  }

  .help-link {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.5rem;
    margin: 0 0 1rem;
    padding: 0.75rem 1rem;
    border: 1px dashed var(--line);
    border-radius: var(--radius);
    background: var(--paper);
  }

  .bot-label {
    display: inline-flex;
    gap: 0.25rem;
    margin-left: 0.5rem;
    padding: 0 0.5rem;
    border: 2px solid var(--wood);
    border-radius: 999px;
    font-weight: 700;
  }

  .crisis {
    color: var(--ink-soft);
    font-size: 0.9rem;
  }

  .partner {
    font-size: 1.2rem;
  }

  .retention {
    font-size: 0.9rem;
    color: var(--ink-soft);
  }

  /* Letters as parchment sheets with a deckle edge (v0.3; v0.3.2: real parchment textures,
     light for letters to the user, dark for their own, no seal). Text stays dark enough on the
     darkest spots of the texture (WCAG AA). */
  .letters {
    list-style: none;
    padding: 0.75rem 0.25rem 0;
    display: grid;
    gap: 2.5rem;
    /* v0.8.3: nothing of a sheet may widen the page. */
    overflow-x: clip;
  }

  .letter {
    position: relative;
    width: min(100%, 36rem);
    filter: drop-shadow(0 2px 3px rgb(43 29 14 / 0.3));
    /* v1.1: the Christmas parchment places its continuation by the sheet width (cqw). */
    container-type: inline-size;
  }

  .letter.mine {
    margin-left: auto;
  }

  /* Parchment and ink: global classes in base.css (also used by the writing field, v1.1). */
  .sheet {
    padding: 1.5rem clamp(1rem, 4vw, 2rem) 2.1rem;
    font-family: var(--font-hand-other);
    font-size: 1rem;
    line-height: 2;
    transform: rotate(-0.4deg);
  }

  .mine .sheet {
    font-family: var(--font-hand-own);
    font-size: 1.5rem;
    line-height: 1.4;
    transform: rotate(0.4deg);
  }

  /* v0.8.3: long letters stand straight, without the expensive shadow filter. */
  .letter:global(.straight) {
    filter: none;
  }

  .letter:global(.straight) .sheet {
    transform: none;
  }

  /* v1.1: on Christmas parchment the note of what came with the letter takes its ink. */
  .sheet[data-christmas] .enclosure {
    color: inherit;
    border-color: currentColor;
  }

  /* v1.2: the small print below the sheet, on a plate (no text directly on the page). */
  .under {
    width: fit-content;
    max-width: 100%;
    margin-top: 0.6rem;
    padding: 0.35rem 0.8rem;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
  }

  .mine .under {
    margin-left: auto;
  }

  .print .sheet,
  .print .mine .sheet {
    font-family: var(--font-body);
    font-size: 1rem;
    line-height: 1.5;
  }

  .meta,
  .status,
  .enclosure,
  .invalid,
  .pending {
    font-family: var(--font-body);
  }

  .pending {
    color: var(--ink-soft);
    font-style: italic;
  }

  @media (prefers-reduced-motion: reduce) {
    .sheet,
    .mine .sheet {
      transform: none;
    }
  }

  /*
   * v3.1.0: screens of low pixel density (typically large monitors): the sheets stand straight.
   * A turned sheet inside the shadow filter is drawn as a layer without subpixel smoothing and
   * hinting, and its glyphs fall obliquely on the pixel grid – the hairlines of the school script
   * (about one pixel wide) then looked blurred. There, without the filter, the text keeps the
   * sharp smoothing of the system (the deckle edge stays). On dense screens nobody sees that.
   */
  @media (max-resolution: 1.5dppx) {
    .sheet,
    .mine .sheet {
      transform: none;
    }

    .letter {
      filter: none;
    }
  }

  /* v1.5.2: what came with the letter – one clearly visible plate for every kind (SPEC 8.4). */
  .enclosure {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    width: fit-content;
    max-width: 100%;
    margin: 0 0 0.75rem;
    padding: 0.3rem 0.7rem;
    border: 2px dashed var(--wood-dark);
    border-radius: var(--radius);
    font-weight: 700;
    color: var(--wood-dark);
  }

  .meta,
  .status {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.4;
    color: var(--ink-soft);
  }

  .status {
    margin-top: 0.25rem;
  }

  .invalid,
  .warning {
    color: var(--seal);
  }

  .warning {
    display: flex;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    background: var(--paper);
    border: 2px solid var(--seal);
    border-radius: 0.5rem;
    font-weight: 700;
  }

  /* v0.8.5: space between "Alle Briefe verbrennen" and "[Bot] entfernen", also when wrapped. */
  .danger {
    margin-top: 2rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }
</style>
