<script lang="ts">
  import type { Snippet } from 'svelte';
  import SafeImage from '$lib/components/primitives/SafeImage';
  import KeyArtStage from '$lib/components/show/KeyArtStage';
  import type { ChosenDetail } from '$lib/components/primitives/SafeImage/SafeImage.logic';
  import TitleSummary from '$lib/components/show/TitleSummary';
  import type { TitleLink } from './TitleHero.logic';
  import { titlePieceStyle, titleTransitionNames } from '$lib/utils/view-transition-names';

  /**
   * The top of every title page, anime and manga alike.
   *
   * A band of key art behind the top of the page rather than a full viewport of
   * it: the art says which show this is, and the fold is spent on what a first
   * visit needs -- the cover, the name, one line of facts, the score, a few
   * genres, three lines of synopsis, the one action and where to watch or read.
   * Everything else (credits, dates, studios, alt titles) is below the fold.
   *
   * One component for both pages, so the anime and the manga page cannot drift
   * apart again. Where they genuinely differ -- the action, the platforms, the
   * context card -- the page hands a snippet in.
   *
   * Presentational -- no bloc. Every string is resolved by the page's bloc.
   */
  let {
    /** Names the region, e.g. "Frieren overview". */
    ariaLabel,
    /** Ordered banner candidates. */
    art = [],
    /**
     * The art is a 2:3 cover standing in for a banner: shown blurred, so it
     * reads as colour and light rather than a stretched poster.
     */
    artIsCover = false,
    onArtChosen = undefined,
    /** A single cover URL, or an ordered list of candidates. */
    cover = [],
    /** "Season 1", "Manga" -- what kind of entry this is. */
    eyebrow = '',
    /** Where the eyebrow points, when it is the way into a series page. */
    eyebrowHref = '',
    title,
    /** The native title, when it says something the main one does not. */
    nativeTitle = null,
    /** The series line: sequels, the source, the adaptations. One line at most. */
    links = [],
    /** "9.3" -- shown with a star. */
    score = null,
    /** MyAnimeList's rank; shown only in the top 100 (TitleHero.logic). */
    rank = null,
    /** What the rank counts among: anime, manga. */
    rankNoun = 'anime',
    /** Airing / Finished, as its own chip. */
    status = null,
    /** Type · year · length · studio, already resolved. */
    facts = [],
    genres = [],
    synopsis = null,
    /** The in-page anchor for the full synopsis. */
    synopsisHref = '',
    /** Add to List, or the status menu once tracked. */
    action,
    /** Beside the action: the viewer's progress, once the title is on their list. */
    secondary = undefined,
    /** Watch on / Read on, beside the action. */
    platforms = undefined,
    /** The context card: what to do next, which depends on the title's state. */
    aside = undefined,
    /**
     * The id the homepage hero names its art and title by, so a click from it
     * morphs into this page. Omit where nothing transitions in.
     */
    transitionId = null,
  }: {
    ariaLabel: string;
    art?: string[];
    artIsCover?: boolean;
    onArtChosen?: (detail: ChosenDetail) => void;
    cover?: string | string[];
    eyebrow?: string;
    eyebrowHref?: string;
    title: string;
    nativeTitle?: string | null;
    links?: TitleLink[];
    score?: string | number | null;
    rank?: number | null;
    rankNoun?: string;
    status?: { label: string; airing: boolean } | null;
    facts?: (string | null | undefined | false)[];
    genres?: string[] | null;
    synopsis?: string | null;
    synopsisHref?: string;
    action: Snippet;
    secondary?: Snippet;
    platforms?: Snippet;
    aside?: Snippet;
    transitionId?: string | null;
  } = $props();

  const names = $derived(titleTransitionNames(transitionId));

  /** A piece the homepage hero does not have: it rises in rather than moving. */
  const enter = (name: string) => `view-transition-name: ${name}; view-transition-class: title-enter;`;

  const coverSources = $derived(Array.isArray(cover) ? cover : cover ? [cover] : []);
</script>

<section class="title-hero" aria-label={ariaLabel}>
  <div class="th-grid" class:th-grid--aside={Boolean(aside)}>
    <!-- The art: a band behind the title block only, from the top of the page
         to just under the name, then a fade into the page. The small text
         (facts, synopsis, actions) sits on the page ground below it, so the
         scrim only has to carry large type and can stay light. Placed in the
         name's grid row so it ends wherever the name ends, however many lines
         the title takes. -->
    {#if art.length > 0}
      <div class="th-band" class:th-band--cover={artIsCover} aria-hidden="true">
        <div class="th-band-art" style={titlePieceStyle(names, 'art')}>
        <KeyArtStage
          sources={art}
          cdnWidth={1600}
          minHeight="100%"
          fade="0px"
          focus="center 35%"
          scrimTopMobile="120px"
          textScrim={false}
          underNav={false}
          stage={false}
          onChosen={onArtChosen}
        />
        <!-- The scrim, tuned for the worst case: strong enough that the text
           passes contrast over a pure white image, so it passes over every
           banner, whatever it turns out to be. Only where the text is. -->
        <div class="th-scrim"></div>
        </div>
      </div>
    {/if}

    <!-- The homepage panel's counterpart: an invisible frame around the cover
         and the text, so in a page transition the panel morphs to and from
         it. Drawn after the art and before the content, which is the order
         the transition layers take. -->
    {#if names}
      <div class="th-frame" aria-hidden="true" style={titlePieceStyle(names, 'panel')}></div>
    {/if}

    <!-- Page transitions (view-transitions.css): every piece the homepage hero
         also shows -- cover, title, score, genres, synopsis, the action, Watch
         on -- is named by the show's id on both pages and moves from there to
         here. The pieces only this page has rise in, staggered behind them. -->
    <div class="th-cover" style={names ? titlePieceStyle(names, 'cover') : enter('title-cover-in')}>
      <!-- On a phone the cover, not the band, is the largest paint: eager and
           high priority, and the page preloads the same URL. -->
      <SafeImage
        sources={coverSources}
        alt=""
        className="th-cover-img"
        fallbackSrc="/assets/not found.jpg"
        cdnWidth={300}
        priority={true}
      />
    </div>

    <TitleSummary
      {names}
      {eyebrow}
      {eyebrowHref}
      {title}
      {nativeTitle}
      {links}
      {score}
      {rank}
      {rankNoun}
      {status}
      {facts}
      {genres}
      {synopsis}
      {synopsisHref}
      {action}
      {secondary}
      {platforms}
    />

    {#if aside}
      <div class="th-aside" style={enter('title-aside')}>
        {@render aside()}
      </div>
    {/if}
  </div>
</section>

<style>
  .title-hero {
    position: relative;
    margin-top: calc(-1 * var(--weeb-nav-height, 60px));
    /* A long, eased dissolve into the page. A short one reads as a shadow
       under the art; this one starts behind the title and finishes under the
       facts line, so the picture fades rather than stops. */
    --th-fade: 200px;
    --th-pad-top: calc(var(--weeb-nav-height, 60px) + 160px);
    --th-gutter: var(--weeb-section-px, 32px);
    /* How far the art runs past the bottom of the name. */
    --th-below-name: 96px;
    /* Where the scrim starts and where it reaches full strength: just under
       the nav, and by the eyebrow over the title. */
    --th-scrim-top: calc(var(--weeb-nav-height, 60px) + 10px);
    /* Full strength before the eyebrow, not partway down the title. */
    --th-scrim-full: calc(var(--th-pad-top) - 20px);
    padding: var(--th-pad-top) var(--th-gutter) 32px;
  }

  /* A grid item in the name's row, holding nothing in flow, so it never
     sizes the row. The art hangs off it: up to the top of the page, out to
     both edges, and a little past the name before fading. */
  .th-band {
    grid-row: 1;
    grid-column: 1 / -1;
    /* Stretched, not end-aligned like the rest of the grid: an empty item
       aligned to the end collapses to a line at the bottom of the row, and the
       art then started halfway down the page instead of under the nav. */
    align-self: stretch;
    position: relative;
    z-index: 0;
    pointer-events: none;
  }
  /* The fade is a mask on the art, not a gradient laid over it: the picture
     (and its scrim) turn transparent and the page shows through, so there is
     no edge where an overlay ends and the image runs a pixel further, and no
     second shade of ground under a fade that only nearly matches the page. */
  .th-band-art {
    position: absolute;
    inset: calc(-1 * var(--th-pad-top)) calc(-1 * var(--th-gutter))
      calc(-1 * var(--th-below-name)) calc(-1 * var(--th-gutter));
    mask-image: linear-gradient(
      to bottom,
      black 0,
      rgb(0 0 0 / 1) calc(100% - var(--th-fade) * 1),
      rgb(0 0 0 / 0.94) calc(100% - var(--th-fade) * 0.85),
      rgb(0 0 0 / 0.78) calc(100% - var(--th-fade) * 0.7),
      rgb(0 0 0 / 0.57) calc(100% - var(--th-fade) * 0.55),
      rgb(0 0 0 / 0.35) calc(100% - var(--th-fade) * 0.4),
      rgb(0 0 0 / 0.16) calc(100% - var(--th-fade) * 0.25),
      rgb(0 0 0 / 0.03) calc(100% - var(--th-fade) * 0.1),
      rgb(0 0 0 / 0) calc(100% - var(--th-fade) * 0)
    );
    -webkit-mask-image: linear-gradient(
      to bottom,
      black 0,
      rgb(0 0 0 / 1) calc(100% - var(--th-fade) * 1),
      rgb(0 0 0 / 0.94) calc(100% - var(--th-fade) * 0.85),
      rgb(0 0 0 / 0.78) calc(100% - var(--th-fade) * 0.7),
      rgb(0 0 0 / 0.57) calc(100% - var(--th-fade) * 0.55),
      rgb(0 0 0 / 0.35) calc(100% - var(--th-fade) * 0.4),
      rgb(0 0 0 / 0.16) calc(100% - var(--th-fade) * 0.25),
      rgb(0 0 0 / 0.03) calc(100% - var(--th-fade) * 0.1),
      rgb(0 0 0 / 0) calc(100% - var(--th-fade) * 0)
    );
  }
  /* Covers the cover, name and pitch; nothing visible. */
  .th-frame {
    grid-row: 1 / 3;
    grid-column: 1 / 3;
    align-self: stretch;
    position: relative;
    z-index: 0;
    margin: -20px;
    pointer-events: none;
  }
  @media (max-width: 768px) {
    .th-frame {
      grid-row: 1 / 3;
      grid-column: 1 / -1;
      margin: -12px;
    }
  }

  /* Everything else stands on the art. */
  .th-cover,
  .th-aside {
    position: relative;
    z-index: 1;
  }

  /* Strongest at the left edge and at the foot, where the text is, and gone
     by the middle of the art. The foot uses the shared smoothstep fade
     (`weeb-scrim-fade` on KeyArtStage), so the art dissolves into the tabs
     rather than ending on a band of shadow. */
  /* Tuned against a white image, the worst case. Only the title block stands
     on the art now -- the title is large text (3:1), and 66% of the page ground
     also carries the smaller native title and series line over pure white.
     Held across the text column, then eased out on Larsen's scrim curve rather than linearly -- a
     linear fade shows a band where it starts. The mask clears it above the
     title so the top of the art is untouched. */
  .th-scrim {
    position: absolute;
    inset: 0;
    z-index: 2;
    background: linear-gradient(
      to right,
      color-mix(in oklch, var(--weeb-bg) 66%, transparent) 0%,
      color-mix(in oklch, var(--weeb-bg) 66%, transparent) 55.0%,
      color-mix(in oklch, var(--weeb-bg) 48.8%, transparent) 60.7%,
      color-mix(in oklch, var(--weeb-bg) 35.8%, transparent) 65.2%,
      color-mix(in oklch, var(--weeb-bg) 25.1%, transparent) 69.1%,
      color-mix(in oklch, var(--weeb-bg) 18.4%, transparent) 72.0%,
      color-mix(in oklch, var(--weeb-bg) 12.8%, transparent) 74.5%,
      color-mix(in oklch, var(--weeb-bg) 8.3%, transparent) 76.9%,
      color-mix(in oklch, var(--weeb-bg) 4.9%, transparent) 79.1%,
      color-mix(in oklch, var(--weeb-bg) 2.8%, transparent) 80.8%,
      color-mix(in oklch, var(--weeb-bg) 1.4%, transparent) 82.3%,
      color-mix(in oklch, var(--weeb-bg) 0.5%, transparent) 83.6%,
      color-mix(in oklch, var(--weeb-bg) 0.1%, transparent) 84.5%,
      color-mix(in oklch, var(--weeb-bg) 0%, transparent) 85.0%
    );
    mask-image: linear-gradient(
      to bottom,
      rgb(0 0 0 / 0.000) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0),
      rgb(0 0 0 / 0.262) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.19),
      rgb(0 0 0 / 0.459) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.34),
      rgb(0 0 0 / 0.618) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.47),
      rgb(0 0 0 / 0.722) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.565),
      rgb(0 0 0 / 0.806) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.65),
      rgb(0 0 0 / 0.874) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.73),
      rgb(0 0 0 / 0.925) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.802),
      rgb(0 0 0 / 0.958) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.861),
      rgb(0 0 0 / 0.979) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.91),
      rgb(0 0 0 / 0.992) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.952),
      rgb(0 0 0 / 0.998) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.982),
      rgb(0 0 0 / 1.000) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 1)
    );
    -webkit-mask-image: linear-gradient(
      to bottom,
      rgb(0 0 0 / 0.000) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0),
      rgb(0 0 0 / 0.262) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.19),
      rgb(0 0 0 / 0.459) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.34),
      rgb(0 0 0 / 0.618) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.47),
      rgb(0 0 0 / 0.722) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.565),
      rgb(0 0 0 / 0.806) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.65),
      rgb(0 0 0 / 0.874) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.73),
      rgb(0 0 0 / 0.925) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.802),
      rgb(0 0 0 / 0.958) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.861),
      rgb(0 0 0 / 0.979) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.91),
      rgb(0 0 0 / 0.992) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.952),
      rgb(0 0 0 / 0.998) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 0.982),
      rgb(0 0 0 / 1.000) calc(var(--th-scrim-top) + (var(--th-scrim-full) - var(--th-scrim-top)) * 1)
    );
  }

  /* A cover doing a banner's job: blurred and dimmed so it carries colour, not
     a smeared portrait. */
  .th-band--cover :global(.key-art__bg-img) {
    transform: scale(1.2);
    filter: blur(36px) saturate(1.1);
    opacity: 0.5;
  }

  /* Cover | name and pitch | context card. The name and the pitch share the
     middle column; they are split so a phone can put the name beside the cover
     and the pitch underneath both. */
  .th-grid {
    position: relative;
    /* Full width with the section gutter, like the rest of the page: a
       centred column left the hero looking unrelated to the sections under
       it on a wide screen. Only the synopsis keeps a measure. */
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
    grid-template-areas:
      'cover name'
      'cover pitch';
    /* Spare height (a cover taller than the text) goes ABOVE the name, so the
       name always sits directly on the facts line instead of floating. */
    grid-template-rows: 1fr auto;
    column-gap: 36px;
    row-gap: 14px;
    align-items: end;
  }

  /* A context card takes a third column; without one the title and the pitch
     have the width to themselves rather than an empty 340px beside them. */
  .th-grid--aside {
    grid-template-columns: 220px minmax(0, 1fr) 340px;
    grid-template-areas:
      'cover name  aside'
      'cover pitch aside';
  }

  .th-cover {
    grid-area: cover;
    align-self: end;
    width: 100%;
    aspect-ratio: 220 / 312;
    border-radius: var(--weeb-radius-lg);
    overflow: hidden;
    background: var(--weeb-surface);
    border: 1px solid color-mix(in oklch, white 8%, transparent);
    box-shadow: 0 20px 50px color-mix(in oklch, black 55%, transparent);
  }
  .th-cover :global(.th-cover-img),
  .th-cover :global(.th-cover-img img) {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
  }

  /* TitleSummary's two blocks, placed in this grid. */
  .th-grid > :global(.th-name) {
    grid-area: name;
    position: relative;
    z-index: 1;
  }
  .th-grid > :global(.th-pitch) {
    grid-area: pitch;
    position: relative;
    z-index: 1;
  }

  .th-aside {
    grid-area: aside;
    align-self: end;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }

  /* Tablet: the context card drops under the pitch rather than squeezing the
     middle column. */
  @media (max-width: 1100px) {
    .th-grid,
    .th-grid--aside {
      grid-template-columns: 200px minmax(0, 1fr);
      grid-template-areas:
        'cover name'
        'cover pitch'
        'aside aside';
      column-gap: 28px;
    }
    .th-aside {
      margin-top: 10px;
    }
  }

  /* Phone: a short band, the cover beside the name, and everything else in one
     column -- Add to List included, in the same place as on desktop rather than
     in a bar of its own. */
  @media (max-width: 768px) {
    .title-hero {
      --th-fade: 110px;
      --th-pad-top: calc(var(--weeb-nav-height, 56px) + 88px);
      --th-gutter: 16px;
      --th-below-name: 56px;
      --th-scrim-top: calc(var(--weeb-nav-height, 56px) + 8px);
      --th-scrim-full: calc(var(--th-pad-top) - 16px);
      padding: var(--th-pad-top) var(--th-gutter) 24px;
    }
    /* On a phone the text runs the full width, so the scrim does too: the
       same strength, shaped only by the fade in from the top. */
    .th-scrim {
      background: color-mix(in oklch, var(--weeb-bg) 66%, transparent);
    }
    .th-grid,
    .th-grid--aside {
      grid-template-columns: 104px minmax(0, 1fr);
      grid-template-areas:
        'cover name'
        'pitch pitch'
        'aside aside';
      grid-template-rows: auto auto auto;
      column-gap: 14px;
      row-gap: 12px;
    }
    .th-cover {
      border-radius: var(--weeb-radius);
      box-shadow: 0 12px 30px color-mix(in oklch, black 55%, transparent);
    }
    .th-aside {
      margin-top: 0;
    }
  }
</style>
