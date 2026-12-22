<script lang="ts">
  /**
   * v0.8: planning an event (SPEC 10.8): time, move, letter in four versions (first contact and
   * follow-up, German and English) with up to two pictures, gift, context for the AI. Before
   * saving: preview as the players will see it, and a test of the AI personalisation.
   * v1.5.2: an event that ran keeps time, move, gift, parchment and owl; only its texts, pictures
   * and context change (only letters nobody has read yet, SPEC 10.8).
   * v1.5.3: saving such a change needs the password of the control centre once more (and the
   * code of the second factor, if it is on) – it may cost many AI calls.
   * v3.3.0: an owl gift of several species (each player gets one at random), as chicks, with
   * automatic names and – for 2 or 3 species – letter texts of their own per species.
   */
  import { onMount } from 'svelte';
  import { CENTRAL_BOTS, LETTER, TIME } from '@posteulen/shared/constants.ts';
  import { SPECIES } from '@posteulen/shared/species.ts';
  import { api, apiRaw } from '../../admin/src/lib/api.ts';
  import { confirmEventEdit, twoFactorState } from '../../admin/src/lib/auth.ts';
  import { message } from '../../admin/src/lib/messages.ts';
  import { fill, speciesName, t } from '../../admin/src/lib/i18n.svelte.ts';
  import BotMap from './BotMap.svelte';
  import LetterPreview from './LetterPreview.svelte';
  import { deviceTimeZone, fromLocalInput, toLocalInput } from './lib/format.ts';
  import { owlGiftSummary } from './lib/gift.ts';
  import type { BotView, EventLetter, EventView, LetterSet, OwlGift } from './lib/types.ts';

  let {
    bot,
    event = null,
    ondone,
  }: { bot: BotView; event?: EventView | null; ondone: (note?: string) => void } = $props();

  const species = SPECIES.filter((item) => !item.mythical || item.forBots);

  // The form starts from the event being edited (or empty) and is then edited freely.
  const start = (() => event)();
  const started = start !== null && start.state !== 'planned';
  /** v1.5.3: the fresh login for an event that ran (SPEC 10.8). */
  let password = $state('');
  let code = $state('');
  let withCode = $state(false);
  onMount(() => {
    if (!started) return;
    void twoFactorState()
      .then((state) => (withCode = state.active))
      .catch(() => undefined);
  });
  let due = $state(toLocalInput(start?.dueAt ?? Date.now() + TIME.DAY));
  let withMove = $state(start?.move !== null && start?.move !== undefined);
  let moveLat = $state<number | null>(start?.move?.lat ?? null);
  let moveLon = $state<number | null>(start?.move?.lon ?? null);
  let withLetter = $state(start ? start.letter !== null : true);
  let letter = $state<EventLetter>(
    structuredClone(
      $state.snapshot(start?.letter) ?? {
        parchment: 'small',
        owlMode: 'default',
        texts: { de: { first: '', follow: '' }, en: { first: '', follow: '' } },
        media: [],
      },
    ) as EventLetter,
  );
  let giftKind = $state<'none' | 'gold' | 'owl' | 'biscuits' | 'treats' | 'mealworms'>(
    !start?.gift
      ? 'none'
      : 'gold' in start.gift
        ? 'gold'
        : 'species' in start.gift
          ? 'owl'
          : 'biscuits' in start.gift
            ? 'biscuits'
            : 'treats' in start.gift
              ? 'treats'
              : 'mealworms',
  );
  // v1.3.1: owl biscuits or treats (v1.5.1 mealworms) for the pouch of every player (1–10,
  // with a letter).
  let giftCount = $state(
    start?.gift && 'biscuits' in start.gift
      ? start.gift.biscuits
      : start?.gift && 'treats' in start.gift
        ? start.gift.treats
        : start?.gift && 'mealworms' in start.gift
          ? start.gift.mealworms
          : 5,
  );
  let giftGold = $state(start?.gift && 'gold' in start.gift ? start.gift.gold / 10 : 1);
  const startOwl: OwlGift | null = start?.gift && 'species' in start.gift ? start.gift : null;
  // v3.3.0: one or several species, chick, naming (SPEC 10.8).
  let giftSpecies = $state<string[]>(
    startOwl
      ? Array.isArray(startOwl.species)
        ? [...startOwl.species]
        : [startOwl.species as unknown as string]
      : ['waldkauz'],
  );
  let giftChick = $state(startOwl?.chick ?? false);
  let naming = $state<OwlGift['naming']>(startOwl?.naming ?? 'recipient');
  let namesMale = $state(startOwl?.names?.m.join('\n') ?? '');
  let namesFemale = $state(startOwl?.names?.f.join('\n') ?? '');
  const emptySet = (): LetterSet => ({
    de: { first: '', follow: '' },
    en: { first: '', follow: '' },
  });
  /** Texts per species – kept for every species once typed, also while it is not chosen. */
  let speciesTexts = $state<Record<string, LetterSet>>(
    structuredClone($state.snapshot(start?.letter?.speciesTexts) ?? {}) as Record<
      string,
      LetterSet
    >,
  );
  let bySpecies = $state(start?.letter?.speciesTexts !== undefined);
  const textsPossible = $derived(
    giftKind === 'owl' &&
      giftSpecies.length >= CENTRAL_BOTS.SPECIES_TEXTS_MIN &&
      giftSpecies.length <= CENTRAL_BOTS.SPECIES_TEXTS_MAX,
  );
  const perSpecies = $derived(textsPossible && bySpecies);
  $effect.pre(() => {
    if (!perSpecies) return;
    for (const id of giftSpecies) if (!speciesTexts[id]) speciesTexts[id] = emptySet();
  });
  let previewSpecies = $state(startOwl ? String(startOwl.species[0] ?? '') : 'waldkauz');
  const shownSpecies = $derived(
    giftSpecies.includes(previewSpecies) ? previewSpecies : (giftSpecies[0] ?? ''),
  );
  /** The texts the preview and the AI test use: of the chosen species, or the common ones. */
  const shownSet = $derived(
    perSpecies ? (speciesTexts[shownSpecies] ?? letter.texts) : letter.texts,
  );

  function toggleSpecies(id: string, on: boolean): void {
    giftSpecies = on
      ? SPECIES.filter((item) => item.id === id || giftSpecies.includes(item.id)).map(
          (item) => item.id,
        )
      : giftSpecies.filter((other) => other !== id);
  }

  function nameLines(text: string): string[] {
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '');
  }

  /** The texts per species of the chosen species, if the event has them. */
  function chosenSets(): Record<string, LetterSet> | undefined {
    if (!perSpecies) return undefined;
    const sets: Record<string, LetterSet> = {};
    for (const id of giftSpecies) sets[id] = $state.snapshot(speciesTexts[id] ?? emptySet());
    return sets;
  }
  let context = $state(start?.context ?? '');

  let previewLanguage = $state<'de' | 'en'>('de');
  let previewVariant = $state<'first' | 'follow'>('first');
  let showPreview = $state(false);
  let aiLetter = $state('');
  let aiResult = $state<string | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);

  const max = $derived(
    letter.parchment === 'large' ? LETTER.LARGE_MAX_CHARS : LETTER.SMALL_MAX_CHARS,
  );
  const dueMs = $derived(fromLocalInput(due));
  const giftText = $derived(
    giftKind === 'gold'
      ? fill(t.centre.summaryGold, { amount: String(giftGold) })
      : giftKind === 'owl'
        ? owlGiftSummary({ species: [shownSpecies], chick: giftChick })
        : giftKind === 'biscuits'
          ? fill(t.centre.summaryBiscuits, { count: giftCount })
          : giftKind === 'treats'
            ? fill(t.centre.summaryTreats, { count: giftCount })
            : giftKind === 'mealworms'
              ? fill(t.centre.summaryMealworms, { count: giftCount })
              : null,
  );

  function letterBody(): EventLetter {
    const plain = $state.snapshot(letter) as EventLetter;
    delete plain.speciesTexts;
    const sets = chosenSets();
    return sets ? { ...plain, speciesTexts: sets } : plain;
  }

  function body() {
    return {
      dueAt: dueMs,
      move:
        withMove && moveLat !== null && moveLon !== null
          ? { lat: Number(moveLat), lon: Number(moveLon) }
          : null,
      letter: withLetter ? letterBody() : null,
      gift:
        giftKind === 'gold'
          ? { gold: Math.round(Number(giftGold) * 10) }
          : giftKind === 'owl'
            ? {
                species: [...giftSpecies],
                chick: giftChick,
                naming,
                names:
                  naming === 'event'
                    ? { m: nameLines(namesMale), f: nameLines(namesFemale) }
                    : null,
              }
            : giftKind === 'biscuits'
              ? { biscuits: Math.round(Number(giftCount)) }
              : giftKind === 'treats'
                ? { treats: Math.round(Number(giftCount)) }
                : giftKind === 'mealworms'
                  ? { mealworms: Math.round(Number(giftCount)) }
                  : null,
      context,
    };
  }

  async function run(work: () => Promise<void>): Promise<void> {
    if (busy) return;
    busy = true;
    error = null;
    try {
      await work();
    } catch (caught) {
      error = message(caught);
    } finally {
      busy = false;
    }
  }

  /**
   * v3.1.0: only one of the four versions filled in – after a question, it is used for all four
   * fields: copied to the other variant, and translated into the other language by the AI if a
   * working key is stored (otherwise copied as well). Returns false if the operator declined, and
   * a note if the translation did not work.
   */
  async function completeTexts(): Promise<false | string | undefined> {
    if (!withLetter) return undefined;
    // v3.3.0: every set of texts on its own (the common one or one per species).
    const sets = perSpecies
      ? giftSpecies.map((id) => speciesTexts[id]).filter((set) => set !== undefined)
      : [letter.texts];
    const single = sets
      .map((set) => ({
        set,
        filled: fields.filter(([language, variant]) => set[language][variant].trim()),
      }))
      .filter((item) => item.filled.length === 1);
    if (single.length === 0) return undefined;
    if (!confirm(t.centre.oneTextConfirm)) return false;
    let note: string | undefined;
    for (const { set, filled } of single) {
      const only = filled[0];
      if (!only) continue;
      const [language, variant] = only;
      const text = set[language][variant];
      const other = language === 'de' ? 'en' : 'de';
      set[language] = { first: text, follow: text };
      let translated = text;
      try {
        const result = await api<{ text?: string; problem?: string }>(
          'POST',
          `/api/bots/${bot.id}/translate`,
          { to: other, text },
        );
        if (result.text) translated = result.text;
        else if (result.problem !== 'no_key') note = t.centre.oneTextUntranslated;
      } catch {
        note = t.centre.oneTextUntranslated;
      }
      set[other] = { first: translated, follow: translated };
    }
    return note;
  }

  const save = (submit: SubmitEvent) => {
    submit.preventDefault();
    return run(async () => {
      const note = await completeTexts();
      if (note === false) return;
      if (event && started) {
        const checked = await confirmEventEdit(password, withCode ? code : undefined);
        if (checked === 'wrong') {
          error = t.admin.wrong;
          return;
        }
        if (checked === 'code') {
          error = t.twoFactor.wrong;
          return;
        }
        if ('wait' in checked) {
          error = fill(t.start.wait, { seconds: checked.wait });
          return;
        }
        const result = await api<{ changed: number; rewriting: number }>(
          'PUT',
          `/api/bots/${bot.id}/events/${event.id}/content`,
          {
            letter: withLetter
              ? {
                  texts: $state.snapshot(letter.texts),
                  media: $state.snapshot(letter.media),
                  ...(chosenSets() ? { speciesTexts: chosenSets() } : {}),
                }
              : null,
            context,
            token: checked.token,
          },
        );
        const edited = fill(t.centre.pastEdited, { ...result });
        ondone(note ? `${edited} ${note}` : edited);
        return;
      }
      if (event) await api('PUT', `/api/bots/${bot.id}/events/${event.id}`, body());
      else await api('POST', `/api/bots/${bot.id}/events`, body());
      ondone(note);
    });
  };

  const upload = (input: HTMLInputElement) =>
    run(async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      const result = await apiRaw<{ id: string }>(
        `/api/bots/${bot.id}/media`,
        file.type || 'application/octet-stream',
        file,
      );
      if (!letter.media.includes(result.id)) letter.media = [...letter.media, result.id];
    });

  const testAi = () =>
    run(async () => {
      aiResult = null;
      const result = await api<{ text?: string; problem?: string }>(
        'POST',
        `/api/bots/${bot.id}/ai-test`,
        {
          // v0.8.3: a player who writes to the bot knows it – the AI adapts the follow-up letter
          // (in the other language if this one is empty, as when sending).
          language: previewLanguage,
          variant: 'follow',
          planned:
            shownSet[previewLanguage].follow.trim() !== ''
              ? shownSet[previewLanguage].follow
              : shownSet[previewLanguage === 'de' ? 'en' : 'de'].follow,
          context,
          playerLetter: aiLetter,
          ...(Number.isFinite(dueMs) ? { dueAt: dueMs } : {}),
          ...(event ? { eventId: event.id } : {}),
        },
      );
      aiResult =
        result.text ??
        (t.centre as Record<string, string>)[`aiProblem_${result.problem ?? 'error'}`] ??
        t.centre.aiProblem_error;
    });

  const fields = [
    ['de', 'first', 'textFirstDe'],
    ['de', 'follow', 'textFollowDe'],
    ['en', 'first', 'textFirstEn'],
    ['en', 'follow', 'textFollowEn'],
  ] as const;
</script>

<form class="card" onsubmit={(submit) => void save(submit)} data-testid="event-form">
  <h2>{event ? t.centre.eventEdit : t.centre.eventNew}</h2>
  {#if started}
    <p class="hint" role="note">{t.centre.pastEditIntro}</p>
  {:else}
    <label for="event-due">{t.centre.dueAt}</label>
    <input id="event-due" type="datetime-local" bind:value={due} required />
    <p class="hint">{fill(t.admin.timeZoneNote, { zone: deviceTimeZone() })}</p>

    <label class="choice">
      <input type="checkbox" bind:checked={withMove} />
      {t.centre.withMove}
    </label>
  {/if}
  {#if withMove && !started}
    <fieldset>
      <legend>{t.centre.moveTo}</legend>
      <div class="coords">
        <label>
          {t.centre.lat}
          <input type="number" min="-90" max="90" step="0.01" bind:value={moveLat} />
        </label>
        <label>
          {t.centre.lon}
          <input type="number" min="-180" max="180" step="0.01" bind:value={moveLon} />
        </label>
      </div>
      <BotMap
        marker={moveLat !== null && moveLon !== null
          ? { lat: Number(moveLat), lon: Number(moveLon) }
          : null}
        onpick={(place) => {
          moveLat = place.lat;
          moveLon = place.lon;
        }}
      />
    </fieldset>
  {/if}

  {#if !started}
    <label class="choice">
      <input type="checkbox" bind:checked={withLetter} />
      {t.centre.withLetter}
    </label>
  {/if}
  {#if withLetter}
    <fieldset>
      <legend>{t.centre.withLetter}</legend>
      {#if !started}
        <label for="event-parchment">{t.centre.parchment}</label>
        <select id="event-parchment" bind:value={letter.parchment}>
          <option value="small">{t.centre.parchmentSmall}</option>
          <option value="large">{t.centre.parchmentLarge}</option>
        </select>
        <label for="event-owl">{t.centre.eventOwl}</label>
        <select id="event-owl" bind:value={letter.owlMode}>
          <option value="default">{t.centre.owlDefault}</option>
          <option value="own">{t.centre.owlOwn}</option>
          <option value="loan">{t.centre.owlLoan}</option>
        </select>
      {/if}
      {#if textsPossible && !started}
        <label class="choice">
          <input type="checkbox" bind:checked={bySpecies} data-testid="species-texts" />
          {t.centre.speciesTexts}
        </label>
      {/if}
      {#if perSpecies}
        <p class="hint">{t.centre.speciesTextsHint}</p>
        {#each giftSpecies as id (id)}
          {#if speciesTexts[id]}
            {const set = $derived(speciesTexts[id])}
            <fieldset class="species-texts" data-testid={`species-texts-${id}`}>
              <legend>{speciesName(id)}</legend>
              {#each fields as [language, variant, label] (label)}
                <label for={`text-${id}-${language}-${variant}`}>
                  {fill(t.centre.speciesTextLabel, {
                    species: speciesName(id),
                    field: t.centre[label],
                  })}
                </label>
                <textarea
                  id={`text-${id}-${language}-${variant}`}
                  rows="4"
                  maxlength={max}
                  bind:value={set[language][variant]}></textarea>
                <p class="hint">{Array.from(set[language][variant]).length} / {max}</p>
              {/each}
            </fieldset>
          {/if}
        {/each}
      {:else}
        {#each fields as [language, variant, label] (label)}
          <label for={`text-${language}-${variant}`}>{t.centre[label]}</label>
          <textarea
            id={`text-${language}-${variant}`}
            rows="5"
            maxlength={max}
            bind:value={letter.texts[language][variant]}></textarea>
          <p class="hint">{Array.from(letter.texts[language][variant]).length} / {max}</p>
        {/each}
      {/if}
      <p>{t.centre.pictures}</p>
      <ul class="pictures">
        {#each letter.media as id (id)}
          <li>
            <img src={`/api/media/${id}`} alt="" />
            <button
              class="button secondary"
              type="button"
              onclick={() => (letter.media = letter.media.filter((other) => other !== id))}
            >
              {t.centre.removePicture}
            </button>
          </li>
        {/each}
      </ul>
      {#if letter.media.length < CENTRAL_BOTS.MEDIA_PER_LETTER}
        <label for="event-picture">{t.centre.addPicture}</label>
        <input
          id="event-picture"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onchange={(change) => void upload(change.currentTarget)}
        />
      {/if}
    </fieldset>
  {/if}

  {#if !started}
    <fieldset>
      <legend>{t.centre.gift}</legend>
      <label class="choice">
        <input type="radio" value="none" bind:group={giftKind} />
        {t.centre.giftNone}
      </label>
      <label class="choice">
        <input type="radio" value="gold" bind:group={giftKind} />
        {t.centre.giftGold}
      </label>
      <label class="choice">
        <input type="radio" value="owl" bind:group={giftKind} />
        {t.centre.giftOwl}
      </label>
      <label class="choice">
        <input type="radio" value="biscuits" bind:group={giftKind} />
        {t.centre.giftBiscuits}
      </label>
      <label class="choice">
        <input type="radio" value="treats" bind:group={giftKind} />
        {t.centre.giftTreats}
      </label>
      <label class="choice">
        <input type="radio" value="mealworms" bind:group={giftKind} />
        {t.centre.giftMealworms}
      </label>
      {#if giftKind === 'gold'}
        <label for="gift-gold">{t.centre.giftAmount}</label>
        <input id="gift-gold" type="number" min="0.1" max="100" step="0.1" bind:value={giftGold} />
      {:else if giftKind === 'owl'}
        <fieldset class="species-list" data-testid="gift-species">
          <legend>{t.centre.giftSpecies}</legend>
          {#each species as item (item.id)}
            <label class="choice">
              <input
                type="checkbox"
                value={item.id}
                checked={giftSpecies.includes(item.id)}
                onchange={(change) => toggleSpecies(item.id, change.currentTarget.checked)}
              />
              {speciesName(item.id)}
            </label>
          {/each}
        </fieldset>
        <label class="choice">
          <input type="checkbox" bind:checked={giftChick} data-testid="gift-chick" />
          {t.centre.giftChick}
        </label>
        {#if giftChick}<p class="hint">{t.centre.giftChickHint}</p>{/if}
        <p class="hint">{t.centre.giftOwlLimit}</p>
        <fieldset data-testid="gift-naming">
          <legend>{t.centre.naming}</legend>
          <label class="choice">
            <input type="radio" value="recipient" bind:group={naming} />
            {t.centre.namingRecipient}
          </label>
          <label class="choice">
            <input type="radio" value="standard" bind:group={naming} />
            {t.centre.namingStandard}
          </label>
          <label class="choice">
            <input type="radio" value="event" bind:group={naming} />
            {t.centre.namingEvent}
          </label>
          {#if naming === 'event'}
            <p class="hint">{t.centre.namesHint}</p>
            <label for="names-male">{t.centre.namesMale}</label>
            <textarea id="names-male" rows="5" bind:value={namesMale}></textarea>
            <label for="names-female">{t.centre.namesFemale}</label>
            <textarea id="names-female" rows="5" bind:value={namesFemale}></textarea>
          {/if}
        </fieldset>
        {#if !withLetter}<p class="hint" role="note">{t.centre.giftOwlNeedsLetter}</p>{/if}
      {:else if giftKind === 'biscuits' || giftKind === 'treats' || giftKind === 'mealworms'}
        <label for="gift-count">{t.centre.giftCount}</label>
        <input
          id="gift-count"
          type="number"
          min="1"
          max={CENTRAL_BOTS.GIFT_BAG_MAX}
          step="1"
          bind:value={giftCount}
        />
        {#if !withLetter}<p class="hint" role="note">{t.centre.giftNeedsLetter}</p>{/if}
      {/if}
    </fieldset>
  {/if}

  <label for="event-context">{t.centre.context}</label>
  <textarea
    id="event-context"
    rows="3"
    maxlength={CENTRAL_BOTS.CONTEXT_MAX_CHARS}
    bind:value={context}></textarea>

  {#if withLetter}
    <fieldset>
      <legend>{t.centre.preview}</legend>
      <div class="coords">
        <label>
          {t.centre.previewLanguage}
          <select bind:value={previewLanguage}>
            <option value="de">Deutsch</option>
            <option value="en">English</option>
          </select>
        </label>
        <label>
          {t.centre.previewVariant}
          <select bind:value={previewVariant}>
            <option value="first">{t.centre.variantFirst}</option>
            <option value="follow">{t.centre.variantFollow}</option>
          </select>
        </label>
        {#if giftKind === 'owl' && giftSpecies.length > 1}
          <label>
            {t.centre.previewSpecies}
            <select bind:value={previewSpecies} data-testid="preview-species">
              {#each giftSpecies as id (id)}<option value={id}>{speciesName(id)}</option>{/each}
            </select>
          </label>
        {/if}
      </div>
      <button class="button secondary" type="button" onclick={() => (showPreview = !showPreview)}>
        {t.centre.preview}
      </button>
      {#if showPreview}
        <LetterPreview
          name={bot.name}
          text={shownSet[previewLanguage][previewVariant]}
          parchment={letter.parchment}
          media={letter.media}
          gift={giftText}
          language={previewLanguage}
        />
      {/if}
      <h3>{t.centre.aiTest}</h3>
      <p class="hint">{t.centre.aiTestIntro}</p>
      <label for="ai-letter">{t.centre.aiLetter}</label>
      <textarea id="ai-letter" rows="3" bind:value={aiLetter}></textarea>
      <button
        class="button secondary"
        type="button"
        disabled={busy || aiLetter.trim() === ''}
        onclick={() => void testAi()}
      >
        {t.centre.aiRun}
      </button>
      {#if aiResult !== null}
        <p><strong>{t.centre.aiResult}</strong></p>
        <p class="ai" data-testid="ai-result">{aiResult}</p>
      {/if}
    </fieldset>
  {/if}

  {#if started}
    <fieldset data-testid="event-edit-reauth">
      <legend>{t.centre.pastDeletePassword}</legend>
      <p class="hint" role="note">{t.centre.pastEditPasswordHint}</p>
      <label for="edit-password">{t.admin.password}</label>
      <input
        id="edit-password"
        type="password"
        autocomplete="current-password"
        bind:value={password}
      />
      {#if withCode}
        <label for="edit-code">{t.twoFactor.code}</label>
        <input
          id="edit-code"
          type="text"
          autocomplete="one-time-code"
          maxlength="32"
          bind:value={code}
        />
        <p class="hint">{t.twoFactor.codeHint}</p>
      {/if}
    </fieldset>
  {/if}

  {#if error}<p class="error" role="alert">⚠ {error}</p>{/if}
  <p class="actions">
    <button
      class="button"
      type="submit"
      disabled={busy || (started && (password === '' || (withCode && code.trim() === '')))}
    >
      {t.centre.saveEvent}
    </button>
    <button class="button secondary" type="button" onclick={() => ondone()}>
      {t.centre.cancel}
    </button>
  </p>
</form>

<style>
  input:not([type='radio'], [type='checkbox'], [type='file']),
  select,
  textarea {
    display: block;
    width: 100%;
    max-width: 40rem;
    min-height: 2.75rem;
    font: inherit;
    padding: 0.5rem 0.75rem;
    margin-bottom: 0.5rem;
  }

  fieldset {
    border: 1px solid var(--wood-dark);
    border-radius: 0.5rem;
    margin: 1rem 0;
    padding: 0.75rem;
  }

  .coords,
  .actions {
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .choice {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    min-height: 2.75rem;
  }

  .species-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
    gap: 0 1rem;
  }

  .species-list legend {
    grid-column: 1 / -1;
  }

  .pictures {
    list-style: none;
    padding: 0;
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .pictures img {
    display: block;
    max-width: 12rem;
    max-height: 8rem;
    margin-bottom: 0.25rem;
  }

  .ai {
    white-space: pre-wrap;
  }

  .error {
    color: var(--seal);
    font-weight: 700;
  }
</style>
