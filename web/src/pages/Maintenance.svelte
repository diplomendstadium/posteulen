<script lang="ts">
  /**
   * v2.0.2: the notice during a maintenance (SPEC 13 item 17) – instead of the app, the start
   * page and the sign-in. Help, privacy policy and legal notice stay available.
   */
  import { fill, t } from '../lib/i18n.svelte.ts';
  import { dayAndTime } from '../lib/format.ts';
  import { checkMaintenance, maintenance } from '../lib/maintenance.svelte.ts';
  import Link from '../components/Link.svelte';

  let busy = $state(false);

  async function again(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      await checkMaintenance();
    } finally {
      busy = false;
    }
  }
</script>

<section class="card maintenance" aria-labelledby="maintenance-title" data-testid="maintenance">
  <p class="sign" aria-hidden="true">🦉🛠</p>
  <h1 id="maintenance-title">{t.maintenance.title}</h1>
  <p>
    {maintenance.endsAt !== null
      ? fill(t.maintenance.text, { end: dayAndTime(maintenance.endsAt) })
      : t.maintenance.textNoEnd}
  </p>
  <p>{t.maintenance.calm}</p>
  <button class="button" type="button" disabled={busy} onclick={() => void again()}>
    {t.maintenance.again}
  </button>
  <nav aria-label={t.maintenance.pages}>
    <Link href="/hilfe">{t.pages.helpTitle}</Link>
    <Link href="/datenschutz">{t.pages.privacyTitle}</Link>
    <Link href="/impressum">{t.pages.imprintTitle}</Link>
  </nav>
</section>

<style>
  .maintenance {
    max-width: 36rem;
    margin: 2rem auto;
    text-align: center;
  }

  .sign {
    font-size: 3rem;
    margin: 0;
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 1rem;
    margin-top: 1.5rem;
  }
</style>
