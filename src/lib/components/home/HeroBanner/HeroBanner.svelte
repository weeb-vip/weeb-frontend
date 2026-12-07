<script lang="ts">
  import { titlePieceStyle, titleTransitionNames } from '$lib/utils/view-transition-names';
  import SafeImage from '$lib/components/primitives/SafeImage';
  import TitleSummary from '$lib/components/show/TitleSummary';
  import { GetImageFromAnime } from '$lib/services/utils';
  import AnimeActions from '$lib/components/tracking/AnimeActions';
  import Button from '$lib/components/primitives/Button';
  import KeyArtStage from '$lib/components/show/KeyArtStage';
  import StreamingPlatforms from '$lib/components/show/StreamingPlatforms';
  import { animeHref } from '$lib/services/utils';
  import type { EpisodeTiming } from '$lib/services/airTimeUtils';
  import { HeroBannerBloc } from './HeroBanner.bloc.svelte';

  let {
    anime,
    timing = null,
    serverSignedOut = undefined,
    bloc: injected
  }: {
    anime: any;
    /**
     * The episode timing resolved once in HomepageSSR.processCurrentlyAiring.
     * Null on the fallback banner (top-rated), which has no schedule at all.
     */
    timing?: EpisodeTiming | null;
    /** The server's view of the visitor; see HeroBannerInputs.serverSignedOut. */
    serverSignedOut?: boolean;
    bloc?: HeroBannerBloc;
  } = $props();

  const names = $derived(titleTransitionNames(anime?.id));

  const ownBloc = new HeroBannerBloc({
    get anime() {
      return anime;
    },
    get timing() {
      return timing;
    },
    get serverSignedOut() {
      return serverSignedOut;
    }
  });
  const bloc = $derived(injected ?? ownBloc);


  // Config, the WebP probe and the phone breakpoint. All three were onMounts;
  // the media listener is the one with a teardown, and it now has one.
  $effect(() => bloc.init());
</script>

<!-- The backdrop is KeyArtStage, the same one the show and series pages stand
     on. What this hero owns is what sits on it, below.

     Only the nav band keeps a scrim (`textScrim={false}`); it is what makes a
     transparent bar safe over key art of unknown colour. Everything below sits
     in a container. The page's `.hero-wrapper` owns the fade band and the pull
     up under the nav, because the skeleton and the airing rail offset by the
     same value -- hence `fade` as that variable, and `underNav={false}`. No
     clipping: at narrow widths the panel's shadow spills past the stage edge. -->
<KeyArtStage
  class="hero"
  sources={bloc.imageSources}
  phoneSources={bloc.phoneImageSources}
  cdnWidth={bloc.heroCdnWidth}
  phoneCdnWidth={bloc.phoneCdnWidth}
  loaded={bloc.bgLoaded}
  fadeMs={500}
  fade="var(--hero-fade, 0px)"
  scrimTopMobile="120px"
  focus="center 20%"
  textScrim={false}
  underNav={false}
  clip={false}
  stage={false}
  transitionName={names?.art}
  onChosen={() => bloc.imageChosen()}
>
  <!-- The panel is the title page's hero in small: cover, badge, title, when
       it airs, a short synopsis, the action and Watch on. Score and genres are
       left to the title page; on a rotating banner they read as too much. Each piece the
       title page also shows is named by the show's id, so following View
       Details moves it to its place there rather than redrawing the page. -->
  <!-- Named with the title page's invisible frame around the same content
       (TitleHero's .th-frame), so it is a layer both pages have: drawn above
       the art and below the moving pieces, morphing around them. A layer only
       this page had would be drawn above everything and hide them. -->
  <div class="hero-content weeb-panel" style={titlePieceStyle(names, 'panel')}>
    <a class="hero-cover" href={animeHref(bloc.anime)} tabindex="-1" aria-hidden="true" style={titlePieceStyle(names, 'cover')}>
      <SafeImage
        src={GetImageFromAnime(bloc.anime)}
        alt=""
        className="hero-cover-img"
        fallbackSrc="/assets/not found.jpg"
        cdnWidth={300}
      />
    </a>

    <TitleSummary
      {names}
      headingLevel={2}
      headingClass="t-{bloc.titleTier}"
      badge={bloc.hasSchedule ? badge : undefined}
      title={bloc.title}
      extra={bloc.episodeNumber || bloc.timing || bloc.anime?.broadcast ? schedule : undefined}
      synopsis={bloc.description || null}
      {action}
      {secondary}
      {platforms}
    />

    <div class="hero-foot">
      <!-- Nowhere on the homepage did it say what an account is for, so "Add to
           List" read as a wall rather than an offer. One line, only while signed
           out, and only once auth has resolved so it does not flash at returning
           visitors. Claims nothing the product does not already do. -->
      {#if bloc.showSignUpLine}
        <p class="hero-value">Free account &mdash; track every episode and get notified the moment one airs.</p>
      {/if}
    </div>
  </div>
</KeyArtStage>

{#snippet badge()}
  <!-- h2's eyebrow: the airing state, where the title page says "Season 1". -->
  {#if bloc.liveNow}
    <div class="hero-badge hero-badge--progress" style="--progress-factor: {bloc.progress !== undefined ? bloc.progress : 0};">
      <span class="badge-track"></span>
      <span class="badge-label"><span class="dot"></span> Currently Airing</span>
      {#if bloc.badgeCountdown}
        <span class="badge-countdown">{bloc.badgeCountdown}</span>
      {/if}
    </div>
  {:else if !bloc.airedAlready}
    <div class="hero-badge">
      <span class="badge-label"><span class="dot"></span> {bloc.upcomingLabel}</span>
      {#if bloc.showUpcomingCountdown}
        <span class="badge-countdown">{bloc.badgeCountdown}</span>
      {/if}
    </div>
  {:else}
    <div class="hero-badge" style="background: var(--weeb-green);">
      <span class="badge-label"><span class="dot" style="background: white;"></span> Recently Aired</span>
    </div>
  {/if}
{/snippet}

{#snippet schedule()}
  <div class="hero-meta">
    {#if bloc.episodeNumber}
      <span>Episode {bloc.episodeNumber}</span>
    {/if}
    {#if bloc.timing}
      <span class="air-time"
        >Airs {bloc.timing.localTime}{#if bloc.timing.localZone}&nbsp;<span class="air-time-zone"
          >{bloc.timing.localZone}</span
        >{/if}</span
      >
      {#if bloc.timing.broadcastSlot}
        <button
          type="button"
          class="tz-toggle"
          aria-expanded={bloc.showJstPopover}
          aria-controls="hero-broadcast-slot"
          onclick={() => bloc.toggleJstPopover()}>Broadcast time</button
        >
      {/if}
    {:else if bloc.anime.broadcast}
      <span class="air-time">{bloc.anime.broadcast}</span>
    {/if}
    {#if bloc.showJstPopover && bloc.timing?.broadcastSlot}
      <p class="tz-popover" id="hero-broadcast-slot">
        Broadcast slot: {bloc.timing.broadcastSlot}. Times above are in your local timezone.
      </p>
    {/if}
  </div>
{/snippet}

{#snippet action()}
  <AnimeActions anime={bloc.anime} variant="primary" />
{/snippet}

{#snippet secondary()}
  <!-- Preload on hover or touch: the title page's data is usually in before
       the click lands, so the transition starts straight away. -->
  <span data-sveltekit-preload-data="hover">
    <Button size="hero" color="transparent" href={animeHref(bloc.anime)}>View Details</Button>
  </span>
{/snippet}

{#snippet platforms()}
  <!-- Two logos and the "+N" fit beside the buttons in the 720px panel, even
       beside a signed-in status button, which is wider than Add to List. -->
  <StreamingPlatforms platforms={bloc.anime.streamingPlatforms} inline limit={2} />
{/snippet}

<style>
  /* Ground, blur, border, radius and shadow are `.weeb-panel` -- the same
     elevated panel the show page's identity panel is, drawn once in
     design-tokens.css. What is left here is where this one sits and how much
     room it takes. */
  /* Cover | name over pitch: the title page's grid, in a panel. Bottom-aligned
     like the title page, with spare height above the name, so every piece sits
     where it will sit there and a page transition only moves it. */
  .hero-content {
    position: relative;
    z-index: 3;
    margin: 0 0 calc(32px + var(--hero-fade, 0px)) 32px;
    padding: 20px;
    display: grid;
    grid-template-columns: 180px minmax(0, 1fr);
    grid-template-areas:
      'cover name'
      'cover pitch'
      '.     foot';
    grid-template-rows: 1fr auto auto;
    column-gap: 28px;
    row-gap: 14px;
    align-items: end;
  }
  .hero-content > :global(.th-name) {
    grid-area: name;
  }
  .hero-content > :global(.th-pitch) {
    grid-area: pitch;
  }
  .hero-foot {
    grid-area: foot;
  }
  .hero-foot:empty {
    display: none;
  }
  .hero-cover {
    grid-area: cover;
    align-self: end;
    display: block;
    width: 100%;
    aspect-ratio: 2 / 3;
    border-radius: var(--weeb-radius);
    overflow: hidden;
    background: var(--weeb-surface);
    box-shadow: var(--weeb-shadow-card);
  }
  .hero-cover :global(.hero-cover-img),
  .hero-cover :global(.hero-cover-img img) {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
  }
  /* The homepage is the short version of the title page: the native title
     and the facts line are left to the title page, and the synopsis is three
     lines, so the text runs about the cover's height instead of towering over
     it. Those pieces rise in on the title page instead of moving. */
  .hero-content :global(.th-synopsis-text) {
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }
  .hero-content :global(.th-badge) {
    margin-bottom: 8px;
  }
  /* A long title has already spent the panel's height: one size down. */
  .hero-content :global(.th-title.t-mid) { font-size: clamp(26px, 3vw, 38px); }
  .hero-content :global(.th-title.t-long) { font-size: clamp(24px, 2.6vw, 30px); }

  .hero-badge {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border-radius: 20px;
    background: var(--weeb-accent);
    color: white;
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    margin-bottom: 16px;
    overflow: hidden;
    /* One line, always: beside the cover on a phone the column is ~240px, and
       a wrapped "Currently / Airing" pill split from its countdown. */
    white-space: nowrap;
    max-width: 100%;
  }
  .hero-badge--progress {
    background: var(--weeb-surface-hover);
    padding: 6px 14px;
  }
  .badge-track {
    position: absolute;
    inset: 0;
    width: 100%;
    transform: scaleX(var(--progress-factor, 0));
    transform-origin: left center;
    background: var(--weeb-accent);
    border-radius: 20px;
    transition: transform 1s ease-out;
  }
  .badge-label {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--weeb-green);
    animation: pulse 2s infinite;
  }
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
  }
  @media (prefers-reduced-motion: reduce) {
    .dot { animation: none; }
    .badge-track { transition: none; }
  }
  .badge-countdown {
    position: relative;
    z-index: 1;
    margin-left: 4px;
    padding: 1px 6px;
    border-radius: var(--weeb-radius-sm);
    background: color-mix(in oklch, var(--weeb-bg) 45%, transparent);
    font-family: var(--weeb-font-mono);
    font-size: 12px;
    letter-spacing: 0.02em;
  }
  .hero-meta {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
    font-family: var(--weeb-font-mono);
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.02em;
    color: var(--weeb-fg);
  }
  /* The zone abbreviation is a measured value, so it stays in the mono column
     the rest of .hero-meta already sets; only the colour steps back. */
  .air-time-zone {
    color: var(--weeb-fg-secondary);
  }
  .tz-toggle {
    position: relative;
    font: inherit;
    color: var(--weeb-fg-secondary);
    background: none;
    border: 0;
    border-bottom: 1px dashed var(--weeb-border);
    padding: 0 0 1px;
    cursor: pointer;
    transition: color 0.15s ease, border-color 0.15s ease;
  }
  .tz-toggle::after {
    content: '';
    position: absolute;
    inset: -13px -8px;
  }
  .tz-toggle:hover {
    color: var(--weeb-fg);
    border-bottom-color: var(--weeb-fg-secondary);
  }
  .tz-toggle:focus-visible {
    outline: 2px solid var(--weeb-accent-text);
    outline-offset: 3px;
    border-radius: var(--weeb-radius-sm);
  }
  .tz-popover {
    flex-basis: 100%;
    margin: 0;
    color: var(--weeb-fg-secondary);
    background: var(--weeb-surface);
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius);
    box-shadow: var(--weeb-shadow-dropdown);
    padding: 8px 12px;
  }
  .hero-value {
    margin: 10px 0 0;
    font-size: 12px;
    line-height: 1.5;
    /* fg-secondary, not fg-muted: muted measures 4.1:1 on this ground and this
       is the one line asking for the account. */
    color: var(--weeb-fg-secondary);
  }
  @media (min-width: 1025px) {
    /* 720px leaves the panel half of a 1440 banner, down from 60%, so more of
     the art shows; the 3-line synopsis just cuts off sooner. The logos keep
     the buttons' row only without the "Watch on" word (each logo is labelled
     "Watch on <name>"): with it the row wrapped and the panel grew a line.
     The subtraction keeps the text column clear of the rail. Desktop only: below this width
       the rail is a tray under the panel, and the subtraction would go negative. */
    .hero-content { max-width: min(720px, calc(100vw - 470px)); }
    .hero-content :global(.th-platforms .label) { display: none; }
  }

  @media (max-width: 1024px) {
    /* The airing tray sits across the base of the banner below this container. */
    .hero-content {
      margin: 0 12px calc(168px + var(--hero-fade, 0px));
      /* Flex item in a row container: it shrinks to its content and stops short
         of its own right margin, which reads as a broken box on a phone. flex
         grows it along the main axis; align-self would only stretch height. */
      flex: 1 1 auto;
    }
  }

  @media (max-width: 768px) {
    /* Watch on stays on a phone, on its own line under the two buttons, which
       share a row at equal width -- TitleSummary stacks them for the title
       page, where the second slot is the progress control. The synopsis goes:
       beside a cover and a long title it made the card most of the screen,
       and View Details is one tap away. */
    .hero-content :global(.th-synopsis) {
      display: none;
    }
    /* The shorter nav scrim at this width is the stage's `scrimTopMobile`. */
    .hero-content :global(.th-actions) {
      flex-direction: row;
      flex-wrap: wrap;
    }
    .hero-content :global(.th-action),
    .hero-content :global(.th-secondary) {
      flex: 1 1 0;
      min-width: 0;
    }
    .hero-content :global(.th-secondary > span),
    .hero-content :global(.th-secondary .btn) {
      display: flex;
      width: 100%;
      justify-content: center;
    }
    .hero-content :global(.th-platforms) {
      flex-basis: 100%;
    }
  }

  /* Phone: the cover beside the title, everything else under both -- the
     title page's phone arrangement. */
  @media (max-width: 768px) {
    /* The title page's phone arrangement: cover beside the name. */
    .hero-content {
      grid-template-columns: 104px minmax(0, 1fr);
      grid-template-areas:
        'cover name'
        'pitch pitch'
        'foot  foot';
      grid-template-rows: auto auto auto;
      column-gap: 14px;
      row-gap: 12px;
    }
    /* Badge and title start level with the top of the cover; the panel's
       bottom alignment is for the desktop column, which has spare height. */
    .hero-content > :global(.th-name) {
      align-self: start;
    }
  }

  @media (max-width: 480px) {
    .hero-content { padding: 16px; }
    .hero-badge {
      padding: 5px 10px;
      font-size: 11px;
      letter-spacing: 0.04em;
    }
    .badge-countdown { font-size: 11px; }
  }
</style>
