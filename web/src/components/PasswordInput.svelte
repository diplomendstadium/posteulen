<script lang="ts">
  let {
    id,
    label,
    value = $bindable(''),
    autocomplete,
    hint,
    suggestion = null,
  }: {
    id: string;
    label: string;
    value?: string;
    autocomplete: 'current-password' | 'new-password';
    hint?: string;
    /** v1.5.3: a suggested passphrase after the hint (registration, SPEC 8.2). */
    suggestion?: { intro: string; phrase: string } | null;
  } = $props();
</script>

<div class="field">
  <label for={id}>{label}</label>
  <input
    {id}
    type="password"
    bind:value
    {autocomplete}
    maxlength="1024"
    aria-describedby={hint ? `${id}-hint` : undefined}
  />
  {#if hint}<p class="hint" id={`${id}-hint`}>
      {hint}
      {#if suggestion}{suggestion.intro}
        <span class="suggestion" data-testid="password-suggestion">{suggestion.phrase}</span>{/if}
    </p>{/if}
</div>

<style>
  .field {
    margin-bottom: 1rem;
  }

  .hint {
    margin: 0.25rem 0 0;
    color: var(--ink-soft);
    font-size: 0.95rem;
  }

  /* v1.5.3: easy to select and copy as a whole; long phrases may wrap. */
  .suggestion {
    font-weight: 700;
    color: var(--ink);
    user-select: all;
    overflow-wrap: anywhere;
  }
</style>
