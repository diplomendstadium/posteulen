<script lang="ts">
  /**
   * v1.4.3: the lower part of „Server der Instanz“ (SPEC 13 item 13): uptime, updates waiting for
   * Debian and PostEulen (checked every hour by posteulen-check.timer), the nightly automatic
   * updates with their switch, and the daily check of public blocklists (not on Tor-only).
   */
  import { onMount } from 'svelte';
  import { t, fill, locale } from './lib/i18n.svelte.ts';
  import { api } from './lib/api.ts';
  import { message } from './lib/messages.ts';
  import { formatDuration } from './lib/time.ts';

  type Group = 'spam_ip' | 'spam_domain' | 'ads';
  interface Result {
    list: string;
    name: string;
    group: Group;
    target: string;
    state: 'clean' | 'listed' | 'unknown';
  }
  interface Info {
    version: string;
    checkedAt: number | null;
    bootAt: number | null;
    aptUpdates: number | null;
    rebootRequired: boolean;
    latest: string | null;
    updateAvailable: boolean | null;
    autoUpdate: {
      enabled: boolean;
      lastRunAt: number | null;
      result: 'ok' | 'error' | 'off' | 'skipped' | null;
      aptUpgraded: number | null;
      posteulen: 'current' | 'updated' | 'error' | null;
      rebooted: boolean;
    };
    blocklists: { torOnly: true } | { torOnly: false; checkedAt: number | null; results: Result[] };
    /** v1.5.3: the daily check at osv.dev. */
    osv: {
      enabled: boolean;
      state: 'ok' | 'failed' | 'off' | null;
      checkedAt: number | null;
      packages: number | null;
      findings: { id: string; name: string; version: string }[];
      more: number;
    };
    /** v2.0.1: the daily check for signs of an intrusion. */
    ioc: {
      state: 'ok' | 'failed' | null;
      checkedAt: number | null;
      baselineAt: number | null;
      findings: { id: string; category: string; detail: string }[];
      more: number;
    };
  }

  let info = $state<Info | null>(null);
  let error = $state<string | null>(null);
  let busy = $state(false);
  let saved = $state(false);
  let osvSaved = $state(false);
  let now = $state(Date.now());

  const time = (ms: number): string =>
    new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(ms),
    );

  const load = (): void => {
    api<Info>('GET', '/api/server-info')
      .then((result) => {
        info = result;
        now = Date.now();
      })
      .catch((caught: unknown) => (error = message(caught)));
  };

  onMount(() => {
    load();
    // The helper checks every hour; an open panel follows it.
    const timer = setInterval(load, 60 * 60 * 1000);
    return () => clearInterval(timer);
  });

  async function toggle(input: HTMLInputElement): Promise<void> {
    busy = true;
    error = null;
    saved = false;
    try {
      info = await api<Info>('PUT', '/api/settings/auto-update', { enabled: input.checked });
      saved = true;
    } catch (caught) {
      input.checked = !input.checked;
      error = message(caught);
    } finally {
      busy = false;
    }
  }

  /** v1.5.3: the switch of the daily check at osv.dev. */
  async function toggleOsv(input: HTMLInputElement): Promise<void> {
    busy = true;
    error = null;
    osvSaved = false;
    try {
      info = await api<Info>('PUT', '/api/settings/osv', { enabled: input.checked });
      osvSaved = true;
    } catch (caught) {
      input.checked = !input.checked;
      error = message(caught);
    } finally {
      busy = false;
    }
  }

  /** v2.0.1: „Ist in Ordnung“ – the findings shown become part of the baseline. */
  let iocAccepted = $state(false);
  async function acceptIoc(): Promise<void> {
    if (!info || info.ioc.findings.length === 0 || !confirm(t.admin.iocAcceptConfirm)) return;
    busy = true;
    error = null;
    iocAccepted = false;
    try {
      info = await api<Info>('POST', '/api/server-info/ioc-accept', {
        ids: info.ioc.findings.map((finding) => finding.id),
      });
      iocAccepted = true;
    } catch (caught) {
      error = message(caught);
    } finally {
      busy = false;
    }
  }

  const uptime = $derived(
    info?.bootAt
      ? fill(t.admin.infoUptimeValue, {
          duration: formatDuration(now - info.bootAt, {
            day: t.admin.durationDay,
            days: t.admin.durationDays,
            hour: t.admin.durationHour,
            hours: t.admin.durationHours,
            minute: t.admin.durationMinute,
            minutes: t.admin.durationMinutes,
          }),
          time: time(info.bootAt),
        })
      : t.admin.infoNotYet,
  );

  const debian = $derived(
    !info || info.checkedAt === null
      ? t.admin.infoNotYet
      : info.aptUpdates === null
        ? t.admin.infoUnknown
        : info.aptUpdates === 0
          ? t.admin.infoDebianNone
          : info.aptUpdates === 1
            ? t.admin.infoDebianOne
            : fill(t.admin.infoDebianSome, { count: info.aptUpdates }),
  );

  const posteulen = $derived(
    !info
      ? ''
      : info.checkedAt === null
        ? t.admin.infoNotYet
        : info.latest === null
          ? fill(t.admin.infoPosteulenUnknown, { version: info.version })
          : info.updateAvailable
            ? fill(t.admin.infoPosteulenNew, { latest: info.latest, version: info.version })
            : fill(t.admin.infoPosteulenCurrent, { version: info.version }),
  );

  const groups: Group[] = ['spam_ip', 'spam_domain', 'ads'];
  const groupText = (group: Group): string =>
    (t.admin as Record<string, string>)[`blockGroup_${group}`] ?? group;
  const stateText = (state: Result['state']): string =>
    (t.admin as Record<string, string>)[`blockState_${state}`] ?? state;
  const resultText = (result: 'ok' | 'error' | 'off' | 'skipped'): string =>
    (t.admin as Record<string, string>)[`autoResult_${result}`] ?? result;
</script>

{#if error}<p class="error" role="alert">⚠ {error}</p>{/if}
{#if info}
  <dl data-testid="server-info">
    <dt>{t.admin.infoUptime}</dt>
    <dd>{uptime}</dd>
    <dt>{t.admin.infoDebian}</dt>
    <dd>
      {debian}
      {#if info.rebootRequired}<br /><span>⚠ {t.admin.infoReboot}</span>{/if}
    </dd>
    <dt>{t.admin.infoPosteulen}</dt>
    <dd>
      {#if info.updateAvailable}<span class="icon" aria-hidden="true">⬆</span>{/if}{posteulen}
    </dd>
  </dl>
  <p class="hint">
    {info.checkedAt === null
      ? t.admin.infoNeverChecked
      : fill(t.admin.infoChecked, { time: time(info.checkedAt) })}
  </p>

  <h3>{t.admin.autoTitle}</h3>
  <p>{t.admin.autoIntro}</p>
  <label class="switch">
    <input
      type="checkbox"
      checked={info.autoUpdate.enabled}
      disabled={busy}
      onchange={(event) => void toggle(event.currentTarget)}
    />
    {t.admin.autoSwitch}
  </label>
  {#if saved}<p role="status">
      ✔ {info.autoUpdate.enabled ? t.admin.autoSavedOn : t.admin.autoSavedOff}
    </p>{/if}
  <dl data-testid="auto-update">
    <dt>{t.admin.autoLast}</dt>
    <dd>
      {#if info.autoUpdate.lastRunAt === null || info.autoUpdate.result === null}
        {t.admin.autoNever}
      {:else}
        {time(info.autoUpdate.lastRunAt)}: {resultText(info.autoUpdate.result)}
        {#if info.autoUpdate.result === 'ok' || info.autoUpdate.result === 'error'}
          <br />
          {info.autoUpdate.posteulen === null
            ? ''
            : `${
                info.autoUpdate.aptUpgraded === null
                  ? t.admin.autoDebianError
                  : fill(t.admin.autoDebian, { count: info.autoUpdate.aptUpgraded })
              } · ${(t.admin as Record<string, string>)[`autoPe_${info.autoUpdate.posteulen}`]}`}
          {#if info.autoUpdate.rebooted}<br />{t.admin.autoRebooted}{/if}
        {/if}
      {/if}
    </dd>
  </dl>

  <h3>{t.admin.osvTitle}</h3>
  <p>{t.admin.osvIntro}</p>
  <label class="switch">
    <input
      type="checkbox"
      checked={info.osv.enabled}
      disabled={busy}
      onchange={(event) => void toggleOsv(event.currentTarget)}
    />
    {t.admin.osvSwitch}
  </label>
  {#if osvSaved}<p role="status">
      ✔ {info.osv.enabled ? t.admin.osvSavedOn : t.admin.osvSavedOff}
    </p>{/if}
  <div data-testid="osv">
    {#if !info.osv.enabled || info.osv.state === 'off'}
      <p>{t.admin.osvOff}</p>
    {:else if info.osv.state === null}
      <p class="hint">{t.admin.osvNever}</p>
    {:else if info.osv.state === 'failed'}
      <p class="alarm">{t.admin.osvFailed}</p>
    {:else if info.osv.findings.length === 0}
      <p>{fill(t.admin.osvClean, { count: info.osv.packages ?? 0 })}</p>
    {:else}
      <p class="alarm">
        {fill(t.admin.osvFound, {
          found: info.osv.findings.length + info.osv.more,
          count: info.osv.packages ?? 0,
        })}
      </p>
      <ul class="lists">
        {#each info.osv.findings as finding (`${finding.id} ${finding.name} ${finding.version}`)}
          <li class="listed">
            <span class="name">{finding.id}</span>
            <span class="target">{finding.name} {finding.version}</span>
            <span class="state">
              <a
                href={`https://osv.dev/vulnerability/${encodeURIComponent(finding.id)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                osv.dev
              </a>
            </span>
          </li>
        {/each}
      </ul>
      {#if info.osv.more > 0}<p class="hint">
          {fill(t.admin.osvMore, { count: info.osv.more })}
        </p>{/if}
    {/if}
    {#if info.osv.checkedAt !== null && info.osv.state !== 'off'}
      <p class="hint">{fill(t.admin.osvChecked, { time: time(info.osv.checkedAt) })}</p>
    {/if}
  </div>

  <h3>{t.admin.iocTitle}</h3>
  <p>{t.admin.iocIntro}</p>
  <div data-testid="ioc">
    {#if info.ioc.state === null}
      <p class="hint">{t.admin.iocNever}</p>
    {:else if info.ioc.state === 'failed'}
      <p class="alarm">{t.admin.iocFailed}</p>
    {:else if info.ioc.findings.length === 0}
      <p>
        {info.ioc.baselineAt !== null && info.ioc.baselineAt === info.ioc.checkedAt
          ? fill(t.admin.iocBaseline, { time: time(info.ioc.baselineAt) })
          : fill(t.admin.iocClean, { time: time(info.ioc.baselineAt ?? 0) })}
      </p>
    {:else}
      <p class="alarm">
        {fill(t.admin.iocFound, {
          count: info.ioc.findings.length + info.ioc.more,
          time: time(info.ioc.baselineAt ?? 0),
        })}
      </p>
      <ul class="findings">
        {#each info.ioc.findings as finding (finding.id)}
          <li>
            <span class="name">
              {(t.admin as Record<string, string>)[`ioc_${finding.category}`] ?? finding.category}
            </span>
            <span class="target">{finding.detail}</span>
          </li>
        {/each}
      </ul>
      {#if info.ioc.more > 0}<p class="hint">
          {fill(t.admin.iocMore, { count: info.ioc.more })}
        </p>{/if}
      <p class="actions">
        <button class="button" type="button" disabled={busy} onclick={() => void acceptIoc()}>
          {t.admin.iocAccept}
        </button>
      </p>
    {/if}
    {#if iocAccepted}<p role="status">✔ {t.admin.iocAccepted}</p>{/if}
    {#if info.ioc.checkedAt !== null}
      <p class="hint">{fill(t.admin.iocChecked, { time: time(info.ioc.checkedAt) })}</p>
    {/if}
  </div>

  <h3>{t.admin.blockTitle}</h3>
  {#if info.blocklists.torOnly}
    <p data-testid="blocklists-tor-only">{t.admin.blockTorOnly}</p>
  {:else}
    <p>{t.admin.blockIntro}</p>
    {#if info.blocklists.checkedAt === null}
      <p class="hint">{t.admin.blockNone}</p>
    {:else}
      {const results = $derived(info.blocklists.results)}
      {#each groups as group (group)}
        <h4>{groupText(group)}</h4>
        {const rows = $derived(results.filter((result) => result.group === group))}
        {#if rows.length === 0}
          <p class="hint">{t.admin.blockNoAddress}</p>
        {:else}
          <ul class="lists" data-testid={`blocklists-${group}`}>
            {#each rows as row (`${row.list} ${row.target}`)}
              <li class={{ listed: row.state === 'listed' }}>
                <span class="name">{row.name}</span>
                <span class="target">{row.target}</span>
                <span class="state">
                  {#if row.state === 'listed'}<span class="icon" aria-hidden="true">
                      ⚠
                    </span>{/if}{stateText(row.state)}
                </span>
              </li>
            {/each}
          </ul>
        {/if}
      {/each}
      <p class="hint">
        {fill(t.admin.blockChecked, { time: time(info.blocklists.checkedAt) })}
        {#if results.some((result) => result.state === 'unknown')}{t.admin.blockUnknownHint}{/if}
      </p>
    {/if}
  {/if}
{/if}

<style>
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 0.25rem 1rem;
    margin: 1rem 0 0.5rem;
  }

  dt {
    font-weight: bold;
  }

  dd {
    margin: 0;
    min-width: 0;
  }

  h3 {
    margin: 1.5rem 0 0.5rem;
  }

  h4 {
    margin: 1rem 0 0.25rem;
    font-size: 1rem;
  }

  .switch {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
  }

  .switch input {
    width: 1.5rem;
    height: 1.5rem;
  }

  .lists {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .lists li {
    display: grid;
    grid-template-columns: 11rem minmax(0, 1fr) 10rem;
    gap: 0.25rem 1rem;
    padding: 0.25rem 0;
    border-bottom: 1px solid var(--wood-dark);
  }

  .findings {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .findings li {
    display: grid;
    gap: 0.1rem;
    padding: 0.35rem 0;
    border-bottom: 1px solid var(--wood-dark);
  }

  .findings .name {
    font-weight: 700;
  }

  .actions {
    margin-top: 1rem;
  }

  .target {
    font-family: monospace;
    overflow-wrap: anywhere;
  }

  .state {
    text-align: right;
  }

  .icon {
    margin-right: 0.3em;
  }

  .listed .state {
    font-weight: 700;
    color: var(--seal);
  }

  .hint {
    margin: 0.5rem 0 0;
    font-size: 0.9rem;
    color: var(--ink-soft);
  }

  .error,
  .alarm {
    color: var(--seal);
    font-weight: 700;
  }

  @media (max-width: 30rem) {
    dl {
      grid-template-columns: 1fr;
    }

    .lists li {
      grid-template-columns: minmax(0, 1fr) max-content;
    }

    .target {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
</style>
