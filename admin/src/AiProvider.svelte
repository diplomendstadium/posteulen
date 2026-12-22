<script module lang="ts">
  export type Provider = 'openai' | 'openrouter';
</script>

<script lang="ts">
  /**
   * v3.3.0: one provider of the AI settings (SPEC 13 item 5) – its write-only key, its model
   * (chosen from the list it offers, searchable, or typed by hand) and the connection test.
   * OpenRouter marks each model with or without an endpoint free of data retention.
   */
  import { onMount } from 'svelte';
  import { t, fill, locale } from './lib/i18n.svelte.ts';
  import { api } from './lib/api.ts';
  import { message } from './lib/messages.ts';

  interface Model {
    id: string;
    zdr: boolean | null;
  }

  let {
    provider,
    name,
    active,
    keySince,
    model = $bindable(),
    zdr,
    onchanged,
  }: {
    provider: Provider;
    name: string;
    active: boolean;
    keySince: number | null;
    model: string;
    /** OpenRouter: Zero Data Retention on (models with data retention are marked). */
    zdr: boolean;
    onchanged: () => Promise<void>;
  } = $props();

  let key = $state('');
  let models = $state<Model[] | null>(null);
  let loading = $state(false);
  let search = $state('');
  let result = $state<string | null>(null);
  let error = $state<string | null>(null);
  let busy = $state(false);

  const errorTexts = t.errors as Record<string, string>;
  const date = (ms: number): string =>
    new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(ms),
    );

  const shown = $derived.by(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (models ?? []).filter((item) =>
      words.every((word) => item.id.toLowerCase().includes(word)),
    );
  });
  /** The chosen model as the list knows it (OpenRouter: with or without data retention). */
  const chosen = $derived(models?.find((item) => item.id === model.trim()) ?? null);

  async function loadModels(): Promise<void> {
    if (keySince === null || loading) return;
    loading = true;
    error = null;
    try {
      const answer = await api<{ models: Model[] | null; code?: string }>(
        'GET',
        `/api/ai/${provider}/models`,
      );
      models = answer.models;
      if (!answer.models) error = errorTexts[answer.code ?? ''] ?? t.errors.internal;
    } catch (caught) {
      models = null;
      error = message(caught);
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    void loadModels();
  });

  async function run(work: () => Promise<void>): Promise<void> {
    if (busy) return;
    busy = true;
    error = result = null;
    try {
      await work();
    } catch (caught) {
      error = message(caught);
    } finally {
      busy = false;
    }
  }

  const saveKey = (event: SubmitEvent) => {
    event.preventDefault();
    return run(async () => {
      await api('PUT', `/api/ai/${provider}/key`, { key: key.trim() });
      key = '';
      await onchanged();
      result = t.admin.modeSaved;
      models = null;
      busy = false;
      await loadModels();
    });
  };

  const deleteKey = () =>
    run(async () => {
      if (!confirm(fill(t.admin.aiDeleteConfirm, { provider: name }))) return;
      await api('DELETE', `/api/ai/${provider}/key`);
      models = null;
      await onchanged();
    });

  const test = () =>
    run(async () => {
      const outcome = await api<{ ok: boolean; code?: string }>(
        'POST',
        `/api/ai/${provider}/test`,
        {},
      );
      result = outcome.ok
        ? fill(t.admin.aiTestOk, { provider: name })
        : (errorTexts[outcome.code ?? ''] ?? t.errors.internal);
    });

  function mark(item: Model): string {
    if (provider !== 'openrouter' || item.zdr === null) return '';
    return ` – ${item.zdr ? t.admin.aiModelZdr : t.admin.aiModelNoZdr}`;
  }
</script>

<fieldset class={['provider', { active }]} data-testid={`ai-${provider}`}>
  <legend>
    {name}
    {#if active}<span class="badge">{t.admin.aiActiveBadge}</span>{/if}
  </legend>
  {#if error}<p class="error" role="alert">⚠ {error}</p>{/if}
  {#if result}<p role="status" data-testid={`ai-${provider}-result`}>{result}</p>{/if}
  <p>
    {keySince === null ? t.admin.aiNoKey : fill(t.admin.aiKeySince, { date: date(keySince) })}
  </p>
  <form onsubmit={(event) => void saveKey(event)}>
    <label for={`ai-${provider}-key`}>{fill(t.admin.aiKey, { provider: name })}</label>
    <input id={`ai-${provider}-key`} type="password" autocomplete="off" bind:value={key} required />
    <button class="button" type="submit" disabled={busy}>{t.admin.aiSaveKey}</button>
    {#if keySince !== null}
      <button
        class="button secondary"
        type="button"
        disabled={busy}
        onclick={() => void deleteKey()}
      >
        {t.admin.aiDeleteKey}
      </button>
    {/if}
  </form>

  <label for={`ai-${provider}-model`}>{fill(t.admin.aiModel, { provider: name })}</label>
  <input
    id={`ai-${provider}-model`}
    type="text"
    autocomplete="off"
    spellcheck="false"
    bind:value={model}
    aria-describedby={`ai-${provider}-model-hint`}
  />
  <p class="hint" id={`ai-${provider}-model-hint`}>{t.admin.aiModelHint}</p>
  {#if provider === 'openrouter' && zdr && chosen?.zdr === false}
    <p class="warning" role="alert" data-testid="ai-zdr-warning">
      ⚠ {fill(t.admin.aiZdrWarning, { model: chosen.id })}
    </p>
  {/if}
  {#if keySince !== null}
    <label for={`ai-${provider}-search`}>{fill(t.admin.aiModelSearch, { provider: name })}</label>
    <input
      id={`ai-${provider}-search`}
      type="search"
      autocomplete="off"
      bind:value={search}
      disabled={models === null}
    />
    {#if loading}
      <p role="status">{t.admin.aiModelsLoading}</p>
    {:else if models !== null}
      {#if shown.length === 0}
        <p>{t.admin.aiModelsNone}</p>
      {:else}
        <select
          size="8"
          aria-label={fill(t.admin.aiModelList, { provider: name })}
          data-testid={`ai-${provider}-models`}
          value={chosen ? chosen.id : undefined}
          onchange={(event) => (model = (event.currentTarget as HTMLSelectElement).value)}
        >
          {#each shown as item (item.id)}
            <option
              value={item.id}
              class={{ retains: provider === 'openrouter' && item.zdr === false }}
            >
              {item.id}{mark(item)}
            </option>
          {/each}
        </select>
      {/if}
      <p class="hint">{fill(t.admin.aiModelsCount, { count: shown.length })}</p>
    {/if}
    <p class="actions">
      <button
        class="button secondary"
        type="button"
        disabled={loading}
        onclick={() => void loadModels()}
      >
        {t.admin.aiModelsReload}
      </button>
      <button class="button secondary" type="button" disabled={busy} onclick={() => void test()}>
        {fill(t.admin.aiTest, { provider: name })}
      </button>
    </p>
  {/if}
</fieldset>

<style>
  .provider {
    border: 1px solid var(--line, #b9a27a);
    border-radius: 0.5rem;
    padding: 0.75rem 1rem;
    margin: 0 0 1rem;
  }

  .provider.active {
    border-width: 2px;
  }

  legend {
    font-weight: 700;
    padding: 0 0.25rem;
  }

  .badge {
    font-size: 0.8em;
    font-weight: 400;
    margin-left: 0.5rem;
    padding: 0.1rem 0.5rem;
    border-radius: 1rem;
    border: 1px solid currentColor;
  }

  form {
    margin-bottom: 1rem;
  }

  input,
  select {
    display: block;
    width: 100%;
    max-width: 36rem;
    min-height: 2.75rem;
    font: inherit;
    padding: 0.5rem 0.75rem;
    margin-bottom: 0.5rem;
  }

  select option.retains {
    color: #8b1e1e;
  }

  .hint {
    font-size: 0.9em;
    margin-top: 0;
  }

  .warning {
    color: #8b1e1e;
    font-weight: 600;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
</style>
