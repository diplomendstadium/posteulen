<script lang="ts">
  /**
   * v3.3.0 "KI-Einstellungen" (SPEC 13 item 5), formerly "OpenAI": the keys of OpenAI and
   * OpenRouter (write-only, each on its own), one model per provider, the active provider, the
   * optional fallback, Zero Data Retention for OpenRouter and the daily limits of both together.
   */
  import { onMount } from 'svelte';
  import { t, fill } from './lib/i18n.svelte.ts';
  import { api } from './lib/api.ts';
  import { message } from './lib/messages.ts';
  import AiProvider, { type Provider } from './AiProvider.svelte';

  interface ProviderInfo {
    keySince: number | null;
    model: string | null;
  }
  interface Info {
    active: Provider;
    fallback: boolean;
    zdr: boolean;
    providers: Record<Provider, ProviderInfo>;
    dailyLimit: number;
    usedToday: number;
    botsDailyLimit: number;
    botsUsedToday: number;
  }

  const NAMES: Record<Provider, string> = { openai: 'OpenAI', openrouter: 'OpenRouter' };
  const PROVIDERS: Provider[] = ['openai', 'openrouter'];

  let info = $state<Info | null>(null);
  let active = $state<Provider>('openai');
  let models = $state<Record<Provider, string>>({ openai: '', openrouter: '' });
  let fallback = $state(false);
  let zdr = $state(true);
  let limit = $state(200);
  let botsLimit = $state(500);
  let result = $state<string | null>(null);
  let warning = $state<string | null>(null);
  let error = $state<string | null>(null);
  let busy = $state(false);

  /** Reload after a key changed – the form fields the admin is editing stay as they are. */
  async function refresh(): Promise<void> {
    try {
      info = await api<Info>('GET', '/api/ai');
    } catch (caught) {
      error = message(caught);
    }
  }

  async function load(): Promise<void> {
    await refresh();
    if (!info) return;
    active = info.active;
    models = {
      openai: info.providers.openai.model ?? '',
      openrouter: info.providers.openrouter.model ?? '',
    };
    fallback = info.fallback;
    zdr = info.zdr;
    limit = info.dailyLimit;
    botsLimit = info.botsDailyLimit;
  }

  onMount(() => {
    void load();
  });

  const saveSettings = async (event: SubmitEvent) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    error = result = warning = null;
    try {
      const model = (provider: Provider): string | null => models[provider].trim() || null;
      const outcome = await api<{ ok: boolean; warnings: string[] }>('PUT', '/api/ai/settings', {
        active,
        openaiModel: model('openai'),
        openrouterModel: model('openrouter'),
        fallback,
        zdr,
        dailyLimit: limit,
        botsDailyLimit: botsLimit,
      });
      await refresh();
      result = t.admin.modeSaved;
      if (outcome.warnings.includes('ai_model_no_zdr'))
        warning = fill(t.admin.aiZdrWarning, { model: models.openrouter.trim() });
    } catch (caught) {
      error = message(caught);
    } finally {
      busy = false;
    }
  };
</script>

<section class="card" aria-labelledby="ai-title" data-testid="ai-settings">
  <h2 id="ai-title">{t.admin.aiTitle}</h2>
  <p>{t.admin.aiIntro}</p>
  {#if error}<p class="error" role="alert">⚠ {error}</p>{/if}
  {#if info}
    {#each PROVIDERS as provider (provider)}
      <AiProvider
        {provider}
        name={NAMES[provider]}
        active={info.active === provider}
        keySince={info.providers[provider].keySince}
        bind:model={models[provider]}
        {zdr}
        onchanged={refresh}
      />
    {/each}

    <form onsubmit={(event) => void saveSettings(event)}>
      <fieldset class="choice">
        <legend>{t.admin.aiActive}</legend>
        {#each PROVIDERS as provider (provider)}
          <label class="option">
            <input type="radio" name="ai-active" value={provider} bind:group={active} />
            {NAMES[provider]}
          </label>
        {/each}
        <p class="hint">{t.admin.aiActiveHint}</p>
      </fieldset>

      <label class="option">
        <input type="checkbox" bind:checked={zdr} data-testid="ai-zdr" />
        {t.admin.aiZdr}
      </label>
      <p class="hint">{t.admin.aiZdrHint}</p>

      <label class="option">
        <input type="checkbox" bind:checked={fallback} data-testid="ai-fallback" />
        {t.admin.aiFallback}
      </label>
      <p class="hint">{t.admin.aiFallbackHint}</p>

      <p class="hint">{t.admin.aiLimitsHint}</p>
      <label for="ai-limit">{t.admin.aiLimitExplainer}</label>
      <input
        id="ai-limit"
        class="number"
        type="number"
        min="0"
        max="100000"
        bind:value={limit}
        required
      />
      <p>{fill(t.admin.aiUsed, { used: info.usedToday, limit: info.dailyLimit })}</p>
      <label for="ai-bots-limit">{t.admin.aiBotsLimit}</label>
      <input
        id="ai-bots-limit"
        class="number"
        type="number"
        min="0"
        max="100000"
        bind:value={botsLimit}
        required
      />
      <p>{fill(t.admin.aiBotsUsed, { used: info.botsUsedToday, limit: info.botsDailyLimit })}</p>
      {#if warning}<p class="warning" role="alert" data-testid="ai-save-warning">
          ⚠ {warning}
        </p>{/if}
      {#if result}<p role="status" data-testid="ai-result">{result}</p>{/if}
      <button class="button" type="submit" disabled={busy}>{t.admin.aiSave}</button>
    </form>
  {/if}
</section>

<style>
  /* v3.3.1: every card keeps its distance to the next one itself (PROMPT „Abstände“). */
  section {
    margin-bottom: 1.5rem;
  }

  .choice {
    border: none;
    padding: 0;
    margin: 0 0 1rem;
  }

  legend {
    font-weight: 700;
    margin-bottom: 0.25rem;
  }

  .option {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    min-height: 2.75rem;
    padding: 0.5rem 0;
  }

  .option input {
    width: 1.25rem;
    height: 1.25rem;
    margin-top: 0.15rem;
    flex: none;
  }

  .number {
    display: block;
    min-height: 2.75rem;
    font: inherit;
    padding: 0.5rem 0.75rem;
  }

  .hint {
    font-size: 0.9em;
    margin-top: 0;
  }

  .warning {
    color: #8b1e1e;
    font-weight: 600;
  }
</style>
