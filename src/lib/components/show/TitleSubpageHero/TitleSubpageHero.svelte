<script lang="ts">
  /**
   * The header of an anime's sub-pages (news, cast): a back link, then a
   * scaled-down version of the show page's hero -- enough to identify the
   * anime when the URL is reached from a shared link, but deliberately smaller,
   * with no actions or details, so it reads as a page ABOUT one part of the
   * show rather than the show page with a list bolted on.
   */
  import SafeImage from '$lib/components/primitives/SafeImage';
  import { firstCandidate, orderedSources } from '$lib/components/primitives/SafeImage/SafeImage.logic';
  import { PHONE_QUERY, DESKTOP_QUERY } from '$lib/stores/viewport';
  import {
    heroBannerSources,
    heroPosterSource,
    heroStudio,
    heroYear,
    type SubpageAnime,
  } from './TitleSubpageHero.logic';

  let {
    anime,
    title,
    titleJp = null,
    /** What the page is: "News", "Cast". */
    kicker,
    /** The count beside it: "8 stories", "1,313 characters". */
    count = '',
    backHref,
  }: {
    anime: SubpageAnime | null;
    title: string;
    titleJp?: string | null;
    kicker: string;
    count?: string;
    backHref: string;
  } = $props();

  const bannerSources = $derived(heroBannerSources(anime));
  const posterSource = $derived(heroPosterSource(anime));
  const studio = $derived(heroStudio(anime));
  const year = $derived(heroYear(anime));

  const bannerPreload = $derived(firstCandidate(bannerSources, 1600));
  const posterPreload = $derived(posterSource ? (orderedSources([], posterSource, '', 300)[0] ?? null) : null);
</script>

<svelte:head>
  {#if posterPreload}
    <link rel="preload" as="image" href={posterPreload} media={PHONE_QUERY} fetchpriority="high" />
  {/if}
  {#if bannerPreload}
    <link rel="preload" as="image" href={bannerPreload} media={DESKTOP_QUERY} fetchpriority="high" />
  {/if}
</svelte:head>

<a class="back" href={backHref}>
  <svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 6H3" /><path d="M5.5 3.5L3 6l2.5 2.5" />
  </svg>
  Back to {title}
</a>

<header class="hero">
  {#if bannerSources.length}
    <div class="hero-bg" aria-hidden="true">
      <SafeImage
        sources={bannerSources}
        alt=""
        priority={true}
        cdnWidth={1600}
        fallbackSrc="/assets/not found.jpg"
        className="hero-bg-img"
      />
    </div>
  {/if}

  <div class="hero-inner">
    <div class="hero-poster">
      <SafeImage
        src={posterSource}
        alt={title}
        className="hero-poster-img"
        fallbackSrc="/assets/not found.jpg"
        cdnWidth={300}
        priority={true}
      />
    </div>

    <div class="hero-meta">
      <span class="kicker">
        {kicker}
        {#if count}<span class="dot">·</span>{count}{/if}
      </span>
      <h1>{title}</h1>
      {#if titleJp}<span class="jp" lang="ja">{titleJp}</span>{/if}
      <span class="sub">
        {year}
        {#if studio}<span class="dot">·</span>{studio}{/if}
      </span>
    </div>
  </div>
</header>

<style>
  .back {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    align-self: flex-start;
    font-size: 13px;
    font-weight: 500;
    color: var(--weeb-fg-secondary);
    text-decoration: none;
    transition: color 140ms ease;
  }
  .back svg { width: 12px; height: 12px; transition: transform 140ms ease; }
  .back:hover { color: var(--weeb-fg); }
  .back:hover svg { transform: translateX(-2px); }
  .back:focus-visible {
    outline: 2px solid var(--weeb-accent-hover);
    outline-offset: 3px;
    border-radius: var(--weeb-radius-sm);
  }

  /* Same vocabulary as the show page -- banner wash behind, poster left, meta
     right -- at roughly half the height, so the list is what the page is for. */
  .hero {
    position: relative;
    overflow: hidden;
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius-lg);
    background: var(--weeb-bg-elevated);
  }
  .hero-bg { position: absolute; inset: 0; opacity: 0.28; }
  .hero-bg :global(.hero-bg-img) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    /* Blurred and dimmed so the title stays readable over any artwork. */
    filter: blur(18px) saturate(1.1);
    transform: scale(1.1);
  }
  .hero::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(
      100deg,
      color-mix(in oklch, var(--weeb-bg) 88%, transparent),
      color-mix(in oklch, var(--weeb-bg) 55%, transparent)
    );
  }

  .hero-inner {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 18px 20px;
  }

  .hero-poster {
    width: 68px;
    flex: none;
    aspect-ratio: 2 / 3;
    border-radius: var(--weeb-radius);
    overflow: hidden;
    background: var(--weeb-surface);
    box-shadow: 0 6px 18px oklch(0% 0 0 / 0.35);
  }
  .hero-poster :global(.hero-poster-img) { width: 100%; height: 100%; object-fit: cover; }

  .hero-meta { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-family: var(--weeb-font-mono);
    font-size: 10.5px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--weeb-accent-hover);
  }
  .hero-meta h1 {
    margin: 0;
    font-size: clamp(20px, 2.6vw, 26px);
    font-weight: 800;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }
  .jp { font-size: 13px; color: var(--weeb-fg-secondary); }
  .sub {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--weeb-fg-muted);
  }
  .dot { color: var(--weeb-fg-muted); opacity: 0.6; }

  @media (prefers-reduced-motion: reduce) {
    .back, .back svg { transition: none; }
  }
</style>
