<script module lang="ts">
  import type { DiagnosisData } from '@posteulen/shared/diagnosis.ts';

  export interface Report {
    role: 'sender' | 'recipient';
    receivedAt: number;
    backend: string;
    data: DiagnosisData;
    text: string;
  }
</script>

<script lang="ts">
  /**
   * v3.3.0: the voluntary error reports of one entry of the error log (SPEC 13 item 7) – topic by
   * topic, both sides of a letter side by side with differences marked, hints on possible
   * causes (never certainties), copy and JSON download per report and for the pair.
   */
  import { diagnosisHints, diagnosisLines, SECTIONS } from '@posteulen/shared/diagnosis.ts';
  import { t, fill, locale } from './lib/i18n.svelte.ts';
  import { copyText, saveJson } from './lib/clipboard.ts';

  let { caseId, reports }: { caseId: string | null; reports: Report[] } = $props();

  let note = $state<string | null>(null);

  const time = (ms: number): string =>
    new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(ms),
    );
  const side = (role: Report['role']) =>
    role === 'sender' ? t.admin.diagSender : t.admin.diagRecipient;
  const hints = $derived(diagnosisHints(reports));
  const sections = t.letters.diagnosis.sections;
  /** Fields that differ between the two sides by nature – never marked. */
  const BY_SIDE = new Set(['letter.role', 'before.contactKeys', 'after.contactKeys']);
  /** Rows of every field: one value per report, marked when the two differ. */
  const rows = $derived.by(() => {
    const perReport = reports.map((report) => diagnosisLines(report.data));
    return (perReport[0] ?? []).map((line, index) => {
      const values = perReport.map((lines) => lines[index]?.value ?? '');
      return {
        section: line.section,
        field: line.field,
        values,
        differs:
          values.length > 1 &&
          !BY_SIDE.has(`${line.section}.${line.field}`) &&
          values.some((value) => value !== values[0]),
      };
    });
  });

  const fileName = (role?: Report['role']) =>
    `fehlerbericht-${caseId ?? 'fall'}${role ? `-${role === 'sender' ? 'absender' : 'empfaenger'}` : ''}.json`;
  const json = (report: Report) => ({
    caseId,
    role: report.role,
    receivedAt: new Date(report.receivedAt).toISOString(),
    backend: report.backend,
    report: report.data,
  });

  async function copy(text: string): Promise<void> {
    note = (await copyText(text)) ? t.admin.diagCopied : t.admin.diagCopyManual;
  }
</script>

<details class="diagnosis" data-testid="diagnosis-reports">
  <summary>
    {t.admin.diagTitle} · {fill(t.admin.diagCase, { id: caseId ?? '–' })}
    ({reports.map((report) => side(report.role)).join(' + ')})
  </summary>
  {#if reports.length === 0}
    <p>{t.admin.diagExpired}</p>
  {:else}
    <p class="received">
      {#each reports as report (report.role)}
        <span>
          {side(report.role)}: {fill(t.admin.diagReceived, {
            time: time(report.receivedAt),
            backend: report.backend,
          })}
        </span>
      {/each}
    </p>
    <h3>{t.admin.diagHintsTitle}</h3>
    <ul class="hints" data-testid="diagnosis-hints">
      {#each hints as hint (hint)}<li>
          {(t.admin as Record<string, string>)[`diagHint_${hint}`] ?? hint}
        </li>{/each}
    </ul>
    {#each SECTIONS as section (section)}
      {const sectionRows = $derived(rows.filter((row) => row.section === section))}
      <details
        class="section"
        open={sectionRows.some((row) => row.differs) || section === 'error' || section === 'retry'}
      >
        <summary>{sections[section]}</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{t.admin.diagField}</th>
              {#each reports as report (report.role)}<th scope="col">{side(report.role)}</th>{/each}
            </tr>
          </thead>
          <tbody>
            {#each sectionRows as row (row.field)}
              <tr class={{ differs: row.differs }} data-differs={row.differs ? 'yes' : undefined}>
                <th scope="row">
                  {row.field}
                  {#if row.differs}<span class="mark">({t.admin.diagDiffers})</span>{/if}
                </th>
                {#each row.values as value, index (index)}<td><code>{value}</code></td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </details>
    {/each}
    <div class="buttons">
      {#each reports as report (report.role)}
        <button class="button secondary" type="button" onclick={() => void copy(report.text)}>
          {t.admin.diagCopy} ({side(report.role)})
        </button>
        <button
          class="button secondary"
          type="button"
          onclick={() => saveJson(fileName(report.role), json(report))}
        >
          {t.admin.diagDownload} ({side(report.role)})
        </button>
      {/each}
      {#if reports.length > 1}
        <button
          class="button secondary"
          type="button"
          onclick={() => void copy(reports.map((report) => report.text).join('\n\n'))}
        >
          {t.admin.diagCopyPair}
        </button>
        <button
          class="button secondary"
          type="button"
          onclick={() => saveJson(fileName(), { reports: reports.map(json) })}
        >
          {t.admin.diagDownloadPair}
        </button>
      {/if}
    </div>
    {#if note}<p role="status">{note}</p>{/if}
  {/if}
</details>

<style>
  .diagnosis {
    margin: 0.5rem 0;
    border: 1px solid var(--line);
    border-radius: 0.5rem;
    padding: 0.25rem 0.75rem 0.5rem;
  }

  summary {
    cursor: pointer;
    font-weight: 700;
    display: list-item;
    padding: 0.65rem 0;
  }

  .received {
    display: flex;
    flex-direction: column;
    font-size: 0.9em;
  }

  h3 {
    font-family: inherit;
    font-size: 1rem;
    text-transform: none;
    letter-spacing: normal;
    margin: 0.75rem 0 0.25rem;
  }

  .hints {
    margin: 0 0 0.5rem;
    padding-left: 1.25rem;
  }

  .section {
    margin: 0.25rem 0;
  }

  table {
    border-collapse: collapse;
    width: 100%;
    font-size: 0.9em;
    table-layout: fixed;
  }

  thead th:first-child {
    width: 34%;
  }

  th,
  td {
    text-align: left;
    padding: 0.2rem 0.5rem;
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
    vertical-align: top;
  }

  tbody th {
    font-weight: 400;
  }

  tr.differs {
    background: rgb(200 120 40 / 0.18);
  }

  tr.differs th,
  tr.differs td {
    font-weight: 700;
  }

  .mark {
    font-size: 0.85em;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }
</style>
