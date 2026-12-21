<script lang="ts">
  /**
   * v3.3.0: "Fehlerbericht senden" below a letter this device could not show (SPEC 8.4.2).
   * A click first tries again in the regular way; if the letter is readable again, it shows and
   * a report is still possible. Before anything is sent, a dialog explains purpose, data,
   * recipient and retention and shows every value of exactly this report. Consent holds for
   * this one report and is never stored; "Abbrechen" sends nothing.
   */
  import { diagnosisLines, SECTIONS, type DiagnosisData } from '@posteulen/shared/diagnosis.ts';
  import { t, fill } from '../lib/i18n.svelte.ts';
  import { diagnoseLetter, sendDiagnosis } from '../lib/diagnosis.ts';
  import { ApiError } from '../lib/api.ts';
  import { errorMessage } from '../lib/messages.ts';
  import { status } from '../lib/status.svelte.ts';
  import type { ShownLetter } from '../lib/letters.ts';
  import ErrorText from './ErrorText.svelte';

  let {
    peerId,
    letter,
    more,
    onstart,
    onrecovered,
  }: {
    peerId: string;
    letter: ShownLetter;
    /** How far back the chat reaches right now (read at the moment of the new attempt). */
    more: () => number;
    /** The new attempt starts: the chat keeps this report open even if the letter shows again. */
    onstart: () => void;
    /** The letter is readable again: the chat loads it anew. */
    onrecovered: () => void;
  } = $props();

  type Phase = 'idle' | 'checking' | 'recovered' | 'sent' | 'already';
  // svelte-ignore state_referenced_locally
  let phase = $state<Phase>(letter.diagnosed ? 'already' : 'idle');
  let report = $state<DiagnosisData | null>(null);
  let dialog = $state<HTMLDialogElement | null>(null);
  let asking = $state(false);
  let busy = $state(false);
  let error = $state<string | null>(null);

  const d = $derived(t.letters.diagnosis);
  const lines = $derived(report ? diagnosisLines(report) : []);

  $effect(() => {
    if (asking && dialog && !dialog.open) dialog.showModal();
  });

  async function start(): Promise<void> {
    if (phase === 'checking') return;
    error = null;
    phase = 'checking';
    onstart();
    try {
      const found = await diagnoseLetter(peerId, letter, more());
      report = found.report;
      if (found.letter) {
        phase = 'recovered';
        onrecovered();
      } else {
        phase = 'idle';
        asking = true;
      }
    } catch {
      phase = 'idle';
      error = d.broken;
    }
  }

  async function send(): Promise<void> {
    if (busy || !report) return;
    busy = true;
    error = null;
    try {
      await sendDiagnosis(letter.id, report);
      phase = 'sent';
      close();
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'diagnosis_sent') {
        phase = 'already';
        close();
      } else error = errorMessage(caught);
    } finally {
      busy = false;
    }
  }

  function close(): void {
    asking = false;
    dialog?.close();
  }

  const label = (section: string, field: string): string =>
    (d.fields as Record<string, string>)[`${section}.${field}`] ??
    (d.fields as Record<string, string>)[field] ??
    field;
  const value = (text: string): string => (d.values as Record<string, string>)[text] ?? text;
</script>

<div class="diagnosis" data-testid="letter-diagnosis">
  {#if phase === 'already'}
    <p class="note" data-testid="diagnosis-already">{d.already}</p>
  {:else if phase === 'sent'}
    <p class="note" role="status" data-testid="diagnosis-sent">✔ {d.sent}</p>
  {:else}
    {#if phase === 'recovered'}
      <p class="note" role="status" data-testid="diagnosis-recovered">{d.recovered}</p>
    {/if}
    {#if phase === 'checking'}
      <p class="note" role="status">{d.checking}</p>
    {/if}
    <ErrorText message={asking ? null : error} />
    <button
      class="button secondary small"
      type="button"
      disabled={phase === 'checking' || !status.online}
      onclick={() => (phase === 'recovered' && report ? (asking = true) : void start())}
    >
      {phase === 'recovered' ? d.sendAnyway : d.button}
    </button>
  {/if}
</div>

{#if asking && report}
  <dialog bind:this={dialog} aria-labelledby={`diagnosis-title-${letter.id}`} onclose={close}>
    <h2 id={`diagnosis-title-${letter.id}`}>{d.title}</h2>
    <p>{d.intro}</p>
    <dl class="facts">
      <dt>{d.purposeLabel}</dt>
      <dd>{d.purpose}</dd>
      <dt>{d.dataLabel}</dt>
      <dd>{d.data}</dd>
      <dt>{d.recipientLabel}</dt>
      <dd>{d.recipient}</dd>
      <dt>{d.retentionLabel}</dt>
      <dd>{d.retention}</dd>
    </dl>
    <details data-testid="diagnosis-details">
      <summary>{d.showAll}</summary>
      {#each SECTIONS as section (section)}
        <details class="section">
          <summary>{d.sections[section]}</summary>
          <dl>
            {#each lines.filter((line) => line.section === section) as line (line.field)}
              <dt>{label(section, line.field)}</dt>
              <dd><code>{value(line.value)}</code></dd>
            {/each}
          </dl>
        </details>
      {/each}
    </details>
    <ErrorText message={error} />
    <div class="buttons">
      <button
        class="button"
        type="button"
        disabled={busy || !status.online}
        onclick={() => void send()}
      >
        {error ? d.retry : d.send}
      </button>
      <button class="button secondary" type="button" onclick={close}>{d.cancel}</button>
    </div>
    <p class="small">{fill(d.version, { version: report.versions.app })}</p>
  </dialog>
{/if}

<style>
  .diagnosis {
    margin: 0.25rem 0 0.5rem;
  }

  .note {
    margin: 0 0 0.25rem;
    font-size: 0.95rem;
  }

  .small {
    font-size: 0.85rem;
    margin: 0.75rem 0 0;
  }

  dialog {
    width: min(100% - 2rem, 34rem);
    max-height: min(100dvh - 2rem, 48rem);
    overflow: auto;
    padding: 1.25rem 1.25rem 1rem;
    border: 3px solid var(--wood);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--ink);
  }

  dialog::backdrop {
    background: rgb(43 29 14 / 0.55);
  }

  h2 {
    font-size: 1.25rem;
  }

  .facts dt {
    font-weight: 700;
    margin-top: 0.5rem;
  }

  .facts dd {
    margin: 0;
  }

  details {
    margin-top: 0.75rem;
  }

  summary {
    cursor: pointer;
    font-weight: 700;
    display: list-item;
    padding: 0.65rem 0;
  }

  .section {
    margin: 0.25rem 0 0 0.75rem;
  }

  .section dl {
    display: grid;
    grid-template-columns: minmax(8rem, 1fr) minmax(6rem, 1fr);
    gap: 0.25rem 0.75rem;
    margin: 0.25rem 0 0.5rem;
  }

  .section dt,
  .section dd {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 1rem;
  }
</style>
