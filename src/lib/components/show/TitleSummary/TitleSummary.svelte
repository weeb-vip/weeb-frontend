<script lang="ts">
  import type { Snippet } from 'svelte';
  import Chip from '$lib/components/primitives/Chip';
  import {
    GENRE_LIMIT,
    rankBadge,
    visibleGenres,
    type TitleLink
  } from '$lib/components/show/TitleHero/TitleHero.logic';
  import {
    titlePieceStyle,
    type TitleTransitionNames
  } from '$lib/utils/view-transition-names';

  /**
   * What a title says about itself: the eyebrow, the name, the native title
   * and series line, then the facts, genres, synopsis and the actions.
   *
   * One component for every place a title introduces itself -- the title
   * page's hero and the homepage's featured panel -- so each piece has the same
   * form in both and a page transition only has to move it, never redraw it.
   * Renders two blocks, `.th-name` and `.th-pitch`, and leaves where they sit to
   * the container: beside a cover, under it, in a grid.
   *
   * With `names`, every piece carries its view-transition name (see
   * view-transitions.css). Without, the pieces rise in when the page arrives.
   *
   * Presentational -- no bloc.
   */
  let {
    names = null,
    /** The title page owns the page heading; the homepage's panel does not. */
    headingLevel = 1,
    /** Extra classes for the heading, e.g. the homepage's length tiers. */
    headingClass = '',
    /** "Season 1", "Manga". */
    eyebrow = '',
    eyebrowHref = '',
    /** Drawn in place of the eyebrow text: the homepage's airing badge. */
    badge = undefined,
    title,
    nativeTitle = null,
    links = [],
    score = null,
    rank = null,
    /** What the rank counts among: "#42 of all anime". */
    rankNoun = 'anime',
    /** Airing / Finished: a chip of its own, not one more word in the facts. */
    status = null,
    facts = [],
    /** A line under the facts: the homepage's episode and air time. */
    extra = undefined,
    genres = [],
    /** How many genre chips before "+N". */
    genreLimit = GENRE_LIMIT,
    synopsis = null,
    synopsisHref = '',
    /** Add to List, or the status menu once tracked. */
    action,
    /** A second button beside the action -- the homepage's View Details. */
    secondary = undefined,
    /** Watch on / Read on. */
    platforms = undefined,
  }: {
    names?: TitleTransitionNames | null;
    headingLevel?: 1 | 2;
    headingClass?: string;
    eyebrow?: string;
    eyebrowHref?: string;
    badge?: Snippet;
    title: string;
    nativeTitle?: string | null;
    links?: TitleLink[];
    score?: string | number | null;
    rank?: number | null;
    rankNoun?: string;
    status?: { label: string; airing: boolean } | null;
    facts?: (string | null | undefined | false)[];
    extra?: Snippet;
    genres?: string[] | null;
    genreLimit?: number;
    synopsis?: string | null;
    synopsisHref?: string;
    action: Snippet;
    secondary?: Snippet;
    platforms?: Snippet;
  } = $props();

  /** A piece's transition name: moving with names, rising in without. */
  const piece = (key: keyof TitleTransitionNames) =>
    names
      ? titlePieceStyle(names, key)
      : `view-transition-name: title-${key}-in; view-transition-class: title-enter;`;

  const factLine = $derived(facts.filter(Boolean) as string[]);
  const rankLabel = $derived(rankBadge(rank, rankNoun));
  const genreRow = $derived(visibleGenres(genres ?? [], genreLimit));
</script>

<div class="th-name">
  {#if badge}
    <div class="th-badge" style={piece('eyebrow')}>{@render badge()}</div>
  {:else if eyebrow}
    {#if eyebrowHref}
      <a class="th-eyebrow th-eyebrow--link" href={eyebrowHref} style={piece('eyebrow')}>{eyebrow}</a>
    {:else}
      <p class="th-eyebrow" style={piece('eyebrow')}>{eyebrow}</p>
    {/if}
  {/if}
  <svelte:element this={headingLevel === 1 ? 'h1' : 'h2'} class="th-title {headingClass}" style={piece('name')}>
    {title}
  </svelte:element>
  {#if nativeTitle || links.length > 0}
    <div style={piece('sub')}>
      {#if nativeTitle}
        <!-- lang="ja": tells search engines and screen readers which language. -->
        <p class="th-native" lang="ja">{nativeTitle}</p>
      {/if}
      {#if links.length > 0}
        <nav class="th-links" aria-label="{title} series">
          {#each links as link (link.href)}
            <a href={link.href}>{link.label}</a>
          {/each}
        </nav>
      {/if}
    </div>
  {/if}
</div>

<div class="th-pitch">
  {#if score || rankLabel || status || factLine.length > 0}
    <div class="th-meta" style={piece('facts')}>
      {#if score || rankLabel || status}
        <div class="th-rating">
          {#if score}
            <span class="th-score" style={piece('score')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"
                ><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.5L12 17.3 6.1 20.5l1.3-6.5L2.5 9.4l6.6-.8z" /></svg
              >
              <span class="num">{score}</span>
              <span class="out-of" aria-hidden="true">/10</span>
              <span class="sr-only">out of 10</span>
            </span>
          {/if}
          {#if rankLabel}
            <Chip tone="amber" label={rankLabel} />
          {/if}
          {#if status}
            <Chip tone={status.airing ? 'green' : 'neutral'} dot={status.airing} label={status.label} />
          {/if}
        </div>
      {/if}
      {#if factLine.length > 0}
        <p class="th-facts">
          {#each factLine as fact, i (i)}<span>{fact}</span>{/each}
        </p>
      {/if}
    </div>
  {/if}

  {#if extra}
    <div class="th-extra" style={piece('extra')}>{@render extra()}</div>
  {/if}

  {#if genreRow.shown.length > 0}
    <ul class="th-genres" aria-label="Genres" style={piece('genres')}>
      {#each genreRow.shown as genre (genre)}
        <li><Chip label={genre} /></li>
      {/each}
      {#if genreRow.more > 0}
        <li><Chip label="+{genreRow.more}" /></li>
      {/if}
    </ul>
  {/if}

  {#if synopsis}
    <p class="th-synopsis" style={piece('synopsis')}>
      <span class="th-synopsis-text">{synopsis}</span>
      {#if synopsisHref}
        <a class="th-more" href={synopsisHref}>Read more</a>
      {/if}
    </p>
  {/if}

  <div class="th-actions">
    <div class="th-action" style={piece('action')}>{@render action()}</div>
    {#if secondary}
      <div class="th-secondary" style={piece('secondary')}>{@render secondary()}</div>
    {/if}
    {#if platforms}
      <div class="th-platforms" style={piece('platforms')}>{@render platforms()}</div>
    {/if}
  </div>
</div>

<style>
  /* Type on art: a soft shadow holds each line off a bright patch without
     dimming the picture to get there. */
  .th-name,
  .th-rating,
  .th-synopsis,
  .th-platforms :global(.label) {
    text-shadow: 0 1px 2px color-mix(in oklch, black 60%, transparent),
      0 0 16px color-mix(in oklch, black 50%, transparent);
  }

  .th-badge {
    margin-bottom: 10px;
  }
  .th-extra {
    margin-top: -4px;
  }

  .th-name {
    min-width: 0;
  }
  .th-eyebrow {
    display: inline-block;
    margin: 0 0 10px;
    font-family: var(--weeb-font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    /* A lighter tint of the accent: the plain accent text is tuned for the
       dark page and loses its edge on a saturated picture. */
    color: color-mix(in oklch, var(--weeb-accent-text) 70%, white);
  }
  /* The eyebrow doubles as the way into the series page; colour cannot be the
     signal, because it is accent either way. */
  .th-eyebrow--link {
    text-decoration: underline;
    text-decoration-color: color-mix(in oklch, var(--weeb-accent-text) 40%, transparent);
    text-underline-offset: 4px;
  }
  .th-eyebrow--link:hover,
  .th-eyebrow--link:focus-visible {
    text-decoration-color: currentColor;
  }
  .th-title {
    margin: 0;
    font-family: var(--weeb-font);
    font-size: clamp(30px, 3.4vw, 46px);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.02em;
    color: var(--weeb-fg);
    text-wrap: balance;
  }
  /* On the art, so a step brighter than the page's muted grey, which is
     tuned for a flat dark ground and sinks into a picture. */
  .th-native {
    margin: 6px 0 0;
    font-size: 16px;
    color: var(--weeb-fg-secondary);
  }
  .th-links {
    margin-top: 10px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    font-size: 14px;
  }
  .th-links a {
    color: var(--weeb-accent-text);
    font-weight: 600;
    text-decoration: none;
  }
  .th-links a:hover,
  .th-links a:focus-visible {
    text-decoration: underline;
  }
  .th-links a + a::before {
    content: '\00b7';
    display: inline-block;
    margin: 0 10px;
    color: var(--weeb-fg-muted);
  }

  .th-pitch {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .th-meta {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .th-rating {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .th-score {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 18px;
    font-weight: 700;
    color: var(--weeb-fg);
  }
  .th-score svg {
    width: 18px;
    height: 18px;
    fill: var(--weeb-amber);
  }
  .th-score .out-of {
    font-size: 13px;
    font-weight: 500;
    color: var(--weeb-fg-muted);
  }
  /* Sentence case in the body face: these are words to read, not codes. */
  .th-facts {
    margin: 0;
    font-size: 14px;
    color: var(--weeb-fg-muted);
    text-shadow: 0 1px 2px color-mix(in oklch, black 60%, transparent),
      0 0 16px color-mix(in oklch, black 50%, transparent);
    display: flex;
    flex-wrap: wrap;
    row-gap: 2px;
    /* Every fact carries its "·" in front, and the line is pulled left by one
       separator and clipped there: the dot that starts each line (the first,
       and any after a wrap) is cut off, so a wrapped line never opens with a
       stray "·". The negative insets keep the text-shadow. */
    margin-left: -1.3em;
    clip-path: inset(-1em -1em -1em 0.95em);
  }
  .th-facts span {
    white-space: nowrap;
  }
  .th-facts span::before {
    content: '\00b7';
    display: inline-block;
    width: 1.3em;
    text-align: center;
  }

  .th-genres {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .th-synopsis {
    margin: 2px 0 0;
    max-width: 680px;
    font-size: 15px;
    line-height: 1.6;
    color: var(--weeb-fg-secondary);
  }
  .th-synopsis-text {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }
  .th-more {
    font-weight: 600;
    color: var(--weeb-accent-text);
  }

  .th-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 20px;
    margin-top: 4px;
  }
  /* The divider is drawn on the platforms side so a title with no listings
     does not leave a stray rule after its button. */
  .th-platforms {
    padding-left: 20px;
    border-left: 1px solid var(--weeb-border);
  }


  @media (max-width: 768px) {
    .th-eyebrow {
      font-size: 10px;
      margin-bottom: 4px;
    }
    .th-title {
      font-size: 22px;
      line-height: 1.15;
      letter-spacing: -0.01em;
    }
    .th-native {
      font-size: 13px;
      margin-top: 4px;
    }
    .th-links {
      margin-top: 6px;
      font-size: 13px;
    }
    .th-links a + a::before {
      margin: 0 6px;
    }
    .th-pitch {
      gap: 12px;
    }
    .th-score {
      font-size: 16px;
    }
    .th-facts {
      font-size: 13px;
    }
    /* One row of genres; the +N chip says how many more. */
    .th-genres {
      flex-wrap: nowrap;
      overflow: hidden;
    }
    .th-synopsis {
      font-size: 14px;
      line-height: 1.55;
    }
    .th-actions {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }
    .th-action :global(.btn),
    .th-action :global(.asd-wrap),
    .th-action :global(.asd-btn) {
      width: 100%;
      justify-content: center;
    }
    .th-platforms {
      padding-left: 0;
      border-left: 0;
    }
  }
</style>
