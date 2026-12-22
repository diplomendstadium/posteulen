<script lang="ts">
  import { t, fill, i18n } from '../lib/i18n.svelte.ts';
  import { drawPassphrase } from '@posteulen/shared/security/passphrase.ts';
  import { checkPassword } from '@posteulen/shared/names.ts';
  import { weakError } from '../lib/password-check.ts';
  import ErrorText from '../components/ErrorText.svelte';
  import PasswordInput from '../components/PasswordInput.svelte';
  import PushSettings from '../components/PushSettings.svelte';
  import { edition } from '../lib/edition.svelte.ts';
  import AccountSettings from '../components/AccountSettings.svelte';
  import LetterSettings from '../components/LetterSettings.svelte';
  import OwlOrderSettings from '../components/OwlOrderSettings.svelte';
  import LanguageSettings from '../components/LanguageSettings.svelte';
  import VoucherRedeem from '../components/VoucherRedeem.svelte';
  import FeedbackForm from '../components/FeedbackForm.svelte';
  import BotSettings from '../components/BotSettings.svelte';
  import FinanceSettings from '../components/FinanceSettings.svelte';
  import StatsSettings from '../components/StatsSettings.svelte';
  import VacationSettings from '../components/VacationSettings.svelte';
  import LiveSettings from '../components/LiveSettings.svelte';
  import { liveSupported } from '../lib/live/availability.svelte.ts';
  import TwoFactorInput from '../components/TwoFactorInput.svelte';
  import TwoFactorSettings from '../components/TwoFactorSettings.svelte';
  import Link from '../components/Link.svelte';
  import { account, changePassword, logout } from '../lib/auth.svelte.ts';
  import { errorMessage } from '../lib/messages.ts';
  import { navigate, scrollToHash } from '../lib/router.svelte.ts';
  import { onMount } from 'svelte';
  import { status } from '../lib/status.svelte.ts';

  // v1.5.0: "/app/einstellungen#feedback" from the milestone message opens the message form.
  onMount(() => {
    scrollToHash();
    // v2.0.1: a passphrase suggestion as at registration (SPEC 7.2, 8.10).
    void drawPassphrase(i18n.lang).then((phrase) => (suggestion = phrase));
  });
  let suggestion = $state<string | null>(null);

  let oldPassword = $state('');
  let newPassword = $state('');
  let repeat = $state('');
  let code = $state('');
  const twoFactor = $derived(account.profile?.twoFactor?.active === true);
  let busy = $state<string | null>(null);
  let error = $state<string | null>(null);
  let done = $state(false);

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (busy || !status.online) return;
    done = false;
    const lengthError = checkPassword(newPassword);
    error =
      lengthError === 'too_short'
        ? t.register.tooShort
        : lengthError === 'too_long'
          ? t.register.tooLong
          : newPassword !== repeat
            ? t.register.mismatch
            : await weakError(newPassword, account.profile?.name ?? '');
    if (error) return;
    busy = t.settings.stepOld;
    try {
      const outcome = await changePassword(
        oldPassword,
        newPassword,
        (step) => {
          busy = step === 'old' ? t.settings.stepOld : t.settings.stepNew;
        },
        twoFactor ? code : undefined,
      );
      if (outcome === 'ok') {
        done = true;
        oldPassword = newPassword = repeat = code = '';
      } else if (outcome === 'wrong') error = t.settings.wrongOld;
      else if (outcome === 'code') error = t.twoFactor.wrong;
      else error = fill(t.start.wait, { seconds: outcome.wait });
    } catch (caught) {
      error = errorMessage(caught);
    } finally {
      busy = null;
    }
  }

  /** v3.0: asks once, like the power button (SPEC 8.10) – nothing more to explain. */
  async function signOut(): Promise<void> {
    if (!confirm(t.app.logoutConfirm)) return;
    await logout();
    navigate('/', true);
  }
</script>

<!-- v0.10: signing out at the very top. -->
<section class="card" aria-labelledby="logout-title">
  <h2 id="logout-title">{t.settings.logoutTitle}</h2>
  <button class="button secondary" type="button" onclick={() => void signOut()}>
    {t.settings.logout}
  </button>
</section>

<!-- v1.2.4: notifications right below signing out, above everything else (v1.4.2: none on a
     Tor-only instance, SPEC 16.6). -->
{#if !edition.torOnly}<PushSettings />{/if}
<!-- v1.4: holiday mode right below the notifications (SPEC 8.10). -->
<VacationSettings />

<!-- v1.3: statistics of the account between notifications and gold (SPEC 8.10). -->
<StatsSettings />

<!-- v0.10: gold, daily gold and bookings (before: the page "Finanzen"). -->
<FinanceSettings />

<LetterSettings />

<!-- v3.3.1: the order of one's own owls, right below the letters (SPEC 8.10). -->
<OwlOrderSettings />

<LanguageSettings />

<!-- v3.0: the consent to the live view in this browser (SPEC 8.14); never through Tor. -->
{#if !edition.torOnly && liveSupported()}<LiveSettings />{/if}

<VoucherRedeem />

<section class="card" aria-labelledby="pw-title">
  <h2 id="pw-title">{t.settings.passwordTitle}</h2>
  <form onsubmit={submit} novalidate>
    <PasswordInput
      id="old-password"
      label={t.settings.oldPassword}
      autocomplete="current-password"
      bind:value={oldPassword}
    />
    <PasswordInput
      id="new-password"
      label={t.settings.newPassword}
      autocomplete="new-password"
      hint={t.register.passwordHint}
      suggestion={suggestion === null
        ? null
        : { intro: t.register.passwordSuggestion, phrase: suggestion }}
      bind:value={newPassword}
    />
    <PasswordInput
      id="new-repeat"
      label={t.settings.newPasswordRepeat}
      autocomplete="new-password"
      bind:value={repeat}
    />
    <!-- v1.4.3: with two-factor sign-in also a code (SPEC 5.11). -->
    {#if twoFactor}<TwoFactorInput id="password-code" bind:value={code} />{/if}
    <ErrorText message={error} />
    {#if done}<p class="notice" role="status">
        <span aria-hidden="true">✔</span><span>{t.settings.changed}</span>
      </p>{/if}
    <button class="button" type="submit" disabled={busy !== null || !status.online}>
      {t.settings.change}
    </button>
    {#if busy}<p class="notice" role="status">
        <span aria-hidden="true">⏳</span><span>{busy}</span>
      </p>{/if}
  </form>
</section>

<!-- v1.4.3: two-factor sign-in right below the password (SPEC 5.11). -->
<TwoFactorSettings />

<!-- v0.7.2: remove all bots. -->
<BotSettings />

<AccountSettings />

<!-- v0.7.1: a short message to the admin. -->
<FeedbackForm />

<!-- v1.3: the help at the very bottom (it left the overview, SPEC 8.10, 8.11). -->
<section class="card" aria-labelledby="help-title">
  <h2 id="help-title">{t.nav.help}</h2>
  <p>{t.settings.helpHint}</p>
  <Link href="/hilfe" class="button secondary">{t.settings.helpLink}</Link>
</section>

<style>
  section {
    margin-bottom: 1.5rem;
  }
</style>
