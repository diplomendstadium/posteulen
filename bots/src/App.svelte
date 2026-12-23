<script lang="ts">
  /**
   * v0.8: the bots control centre (SPEC 10.12) – own login (OPAQUE, like the admin panel but
   * with its own password, cookie and sessions), 12 hours idle expiry, German or English.
   */
  import { onMount } from 'svelte';
  import { ACCOUNT, TIME } from '@posteulen/shared/constants.ts';
  import {
    api,
    MAINTENANCE_EVENT,
    SESSION_ENDED_EVENT,
    setIdleTime,
    touchSession,
  } from '../../admin/src/lib/api.ts';
  import { message } from '../../admin/src/lib/messages.ts';
  import { fill, locale, panel, t } from '../../admin/src/lib/i18n.svelte.ts';
  import LanguageSwitch from '../../admin/src/LanguageSwitch.svelte';
  import UpdateBanner from '../../admin/src/UpdateBanner.svelte';
  import PasswordForm from '../../admin/src/PasswordForm.svelte';
  import PanelLogin from '../../admin/src/PanelLogin.svelte';
  import Overview from './Overview.svelte';
  import BotPage from './BotPage.svelte';
  import { deviceTimeZone } from '../../admin/src/lib/time.ts';

  setIdleTime(ACCOUNT.BOTS_SESSION_IDLE_HOURS * TIME.HOUR);

  let view = $state<'loading' | 'login' | 'change' | 'ready'>('loading');
  let error = $state<string | null>(null);
  let initial = $state('');
  /** The open bot (null: overview). */
  let botId = $state<string | null>(null);

  /**
   * v2.0.2: the maintenance mode (SPEC 13 item 17) – a banner from the announcement on, the
   * notice instead of everything while it runs. One timer looks again at the start or end.
   */
  let maintenance = $state<{
    phase: 'none' | 'announced' | 'active';
    startsAt: number | null;
    endsAt: number | null;
  }>({ phase: 'none', startsAt: null, endsAt: null });
  let maintenanceTimer: ReturnType<typeof setTimeout> | undefined;
  const when = (ms: number): string =>
    new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(ms),
    );

  function armMaintenance(): void {
    if (maintenanceTimer) clearTimeout(maintenanceTimer);
    maintenanceTimer = undefined;
    const at =
      maintenance.phase === 'announced'
        ? maintenance.startsAt
        : maintenance.phase === 'active'
          ? maintenance.endsAt
          : null;
    if (at === null) return;
    const delay = Math.min(24 * TIME.HOUR, Math.max(1000, at - Date.now() + 5000));
    maintenanceTimer = setTimeout(() => void checkMaintenance(), delay);
  }

  async function checkMaintenance(): Promise<void> {
    const wasActive = maintenance.phase === 'active';
    try {
      maintenance = await api<typeof maintenance>('GET', '/api/maintenance');
    } catch {
      return;
    }
    armMaintenance();
    if (wasActive && maintenance.phase !== 'active') location.reload();
  }

  async function check(): Promise<void> {
    try {
      const session = await api<{ state: 'none' | 'active'; mustChangePassword?: boolean }>(
        'GET',
        '/api/session',
      );
      view = session.state !== 'active' ? 'login' : session.mustChangePassword ? 'change' : 'ready';
      touchSession(view === 'login');
    } catch (caught) {
      view = 'login';
      error = message(caught);
    }
  }

  onMount(() => {
    void checkMaintenance();
    void check();
    const closed = (event: Event): void => {
      const endsAt = (event as CustomEvent<number | null>).detail;
      maintenance = { phase: 'active', startsAt: maintenance.startsAt, endsAt };
      armMaintenance();
    };
    window.addEventListener(MAINTENANCE_EVENT, closed);
    const ended = (): void => {
      if (view === 'login' || view === 'loading') return;
      view = 'login';
      initial = '';
      botId = null;
      error = t.centre.sessionExpired;
    };
    window.addEventListener(SESSION_ENDED_EVENT, ended);
    return () => {
      window.removeEventListener(SESSION_ENDED_EVENT, ended);
      window.removeEventListener(MAINTENANCE_EVENT, closed);
      if (maintenanceTimer) clearTimeout(maintenanceTimer);
    };
  });

  async function logout(): Promise<void> {
    await api('POST', '/api/logout', {}).catch(() => undefined);
    touchSession(true);
    botId = null;
    view = 'login';
  }
</script>

<header class="topbar">
  <span class="brand">{t.centre.title}</span>
  <span class="tools">
    <LanguageSwitch />
    {#if view === 'ready' || view === 'change'}
      <button class="button secondary" type="button" onclick={() => void logout()}>
        {t.admin.logout}
      </button>
    {/if}
  </span>
</header>
<UpdateBanner />
{#key panel.lang}
  {#if maintenance.phase === 'announced' && maintenance.startsAt !== null && maintenance.endsAt !== null}
    <p class="maintenance-banner" role="status" data-testid="maintenance-banner">
      {fill(t.centre.maintenanceBanner, {
        start: when(maintenance.startsAt),
        end: when(maintenance.endsAt),
      })}
    </p>
  {/if}
  <main id="main" class="page">
    {#if maintenance.phase === 'active'}
      <section class="card" aria-labelledby="centre-maintenance" data-testid="maintenance">
        <h1 id="centre-maintenance">{t.centre.maintenanceTitle}</h1>
        <p>
          {maintenance.endsAt !== null
            ? fill(t.centre.maintenanceText, { end: when(maintenance.endsAt) })
            : t.centre.maintenanceTextNoEnd}
        </p>
        <button class="button" type="button" onclick={() => void checkMaintenance()}>
          {t.centre.maintenanceAgain}
        </button>
      </section>
    {:else if view === 'login'}
      <PanelLogin
        id="centre"
        heading={t.centre.loginHeading}
        bind:error
        ondone={(password) => {
          initial = password;
          void check();
        }}
      />
    {:else if view === 'change'}
      <section class="card" aria-labelledby="centre-change">
        <h1 id="centre-change">{t.admin.changeTitle}</h1>
        <p>{t.admin.changeIntro}</p>
        <PasswordForm current={initial} ondone={() => void check()} />
      </section>
    {:else if view === 'ready'}
      {#if botId === null}
        <Overview onopen={(id) => (botId = id)} />
      {:else}
        <BotPage id={botId} onback={() => (botId = null)} />
      {/if}
      <p class="zone">{fill(t.admin.timeZoneNote, { zone: deviceTimeZone() })}</p>
    {/if}
  </main>
{/key}

<style>
  .maintenance-banner {
    margin: 0;
    padding: 0.75rem 1rem;
    background: var(--parchment-deep);
    border-bottom: 2px solid var(--wood);
    text-align: center;
    font-weight: 700;
  }

  .zone {
    margin: 1.5rem 0 0;
    text-align: center;
    font-size: 0.9rem;
  }

  .topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    padding: 0.5rem 1rem;
    background: var(--wood-dark);
    color: var(--on-wood);
    font-family: var(--font-display);
    font-weight: 700;
  }

  .topbar :global(.button) {
    background: var(--paper);
  }

  .tools {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .page {
    max-width: 64rem;
    margin: 2rem auto;
    padding: 0 1rem;
  }
</style>
