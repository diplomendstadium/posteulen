<script lang="ts">
  /**
   * v3.1.1: pictures of the app on the start page, between "Über PostEulen" and "Über diese
   * Instanz" (SPEC 8.1). They are taken by e2e/readme.spec.ts together with the pictures of the
   * README, in both languages, 480 pixels wide. Not in the precache of the service worker: they
   * load lazily when the visitor scrolls down.
   */
  import { i18n, t } from '../lib/i18n.svelte.ts';

  const files = import.meta.glob<string>('../../assets/screens/*.webp', {
    eager: true,
    query: '?url',
    import: 'default',
  });

  const shots = $derived(
    (
      [
        ['uebersicht', t.start.screenOverview, t.start.screenOverviewAlt],
        ['briefe', t.start.screenLetters, t.start.screenLettersAlt],
        ['karte', t.start.screenMap, t.start.screenMapAlt],
        ['liveansicht', t.start.screenLive, t.start.screenLiveAlt],
        ['menagerie', t.start.screenMenagerie, t.start.screenMenagerieAlt],
      ] as const
    ).flatMap(([name, caption, alt]) => {
      const src = files[`../../assets/screens/${name}-${i18n.lang === 'en' ? 'en' : 'de'}.webp`];
      return src ? [{ name, caption, alt, src }] : [];
    }),
  );
</script>

{#if shots.length > 0}
  <section class="screens card" aria-labelledby="screens-title" data-testid="screens">
    <h2 id="screens-title">{t.start.screens}</h2>
    <ul>
      {#each shots as shot (shot.name)}
        <li>
          <figure>
            <img
              src={shot.src}
              alt={shot.alt}
              width="480"
              height="1039"
              loading="lazy"
              decoding="async"
            />
            <figcaption>{shot.caption}</figcaption>
          </figure>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .screens {
    margin-top: 1.5rem;
  }

  /* Phones: two side by side; wider screens: all five in one row. */
  ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  @media (min-width: 48rem) {
    ul {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }

  figure {
    margin: 0;
    text-align: center;
  }

  img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 0.6rem;
    border: 1px solid var(--line);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  }

  figcaption {
    margin-top: 0.4rem;
    font-size: 0.95rem;
    color: var(--ink-soft);
  }
</style>
