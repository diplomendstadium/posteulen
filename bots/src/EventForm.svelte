<script lang="ts">
  /**
   * v0.8: planning an event (SPEC 10.8): time, move, letter in four versions (first contact and
   * follow-up, German and English) with up to two pictures, gift, context for the AI. Before
   * saving: preview as the players will see it, and a test of the AI personalisation.
   * v1.5.2: an event that ran keeps time, move, gift, parchment and owl; only its texts, pictures
   * and context change (only letters nobody has read yet, SPEC 10.8).
   * v1.5.3: saving such a change needs the password of the control centre once more (and the
   * code of the second factor, if it is on) – it may cost many AI calls.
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
  import type { BotView, EventLetter, EventView } from './lib/types.ts';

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
  let giftSpecies = $state(
    start?.gift && 'species' in start.gift ? start.gift.species : 'waldkauz',
  );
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
        ? fill(t.centre.summaryOwl, { species: speciesName(giftSpecies) })
        : giftKind === 'biscuits'
          ? fill(t.centre.summaryBiscuits, { count: giftCount })
          : giftKind === 'treats'
            ? fill(t.centre.summaryTreats, { count: giftCount })
            : giftKind === 'mealworms'
              ? fill(t.centre.summaryMealworms, { count: giftCount })
              : null,
  );

  function body() {
    return {
      dueAt: dueMs,
      move:
        withMove && moveLat !== null && moveLon !== null
          ? { lat: Number(moveLat), lon: Number(moveLon) }
          : null,
      letter: withLetter ? $state.snapshot(letter) : null,
      gift:
        giftKind === 'gold'
          ? { gold: Math.round(Number(giftGold) * 10) }
          : giftKind === 'owl'
            ? { species: giftSpecies }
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
    const filled = fields.filter(([language, variant]) => letter.texts[language][variant].trim());
    const only = filled.length === 1 ? filled[0] : undefined;
    if (!only) return undefined;
    if (!confirm(t.centre.oneTextConfirm)) return false;
    const [language, variant] = only;
    const text = letter.texts[language][variant];
    const other = language === 'de' ? 'en' : 'de';
    letter.texts[language] = { first: text, follow: text };
    let translated = text;
    let note: string | undefined;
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
    letter.texts[other] = { first: translated, follow: translated };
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
              ? { texts: $state.snapshot(letter.texts), media: $state.snapshot(letter.media) }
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
            letter.texts[previewLanguage].follow.trim() !== ''
              ? letter.texts[previewLanguage].follow
              : letter.texts[previewLanguage === 'de' ? 'en' : 'de'].follow,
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
      {#each fields as [language, variant, label] (label)}
        <label for={`text-${language}-${variant}`}>{t.centre[label]}</label>
        <textarea
          id={`text-${language}-${variant}`}
          rows="5"
          maxlength={max}
          bind:value={letter.texts[language][variant]}></textarea>
        <p class="hint">{Array.from(letter.texts[language][variant]).length} / {max}</p>
      {/each}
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
        <label for="gift-species">{t.centre.giftSpecies}</label>
        <select id="gift-species" bind:value={giftSpecies}>
          {#each species as item (item.id)}<option value={item.id}>
              {speciesName(item.id)}
            </option>{/each}
        </select>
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
      </div>
      <button class="button secondary" type="button" onclick={() => (showPreview = !showPreview)}>
        {t.centre.preview}
      </button>
      {#if showPreview}
        <LetterPreview
          name={bot.name}
          text={letter.texts[previewLanguage][previewVariant]}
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
