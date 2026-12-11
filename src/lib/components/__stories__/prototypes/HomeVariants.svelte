<script lang="ts">
  /**
   * Homepage layout prototypes. Nothing here is a new component: every piece is
   * the one the homepage already renders (HeroBanner, HeroAiringRail,
   * SectionHeader, ChipGroup, PosterGrid, PosterCard). Only the arrangement and
   * the banner's height change between variants.
   */
  import { readable, writable } from 'svelte/store';
  import HeroBanner from '$lib/components/home/HeroBanner';
  import { HeroBannerBloc } from '$lib/components/home/HeroBanner/HeroBanner.bloc.svelte';
  import HeroAiringRail from '$lib/components/home/HeroAiringRail';
  import SectionHeader from '$lib/components/primitives/SectionHeader';
  import ChipGroup from '$lib/components/primitives/ChipGroup';
  import PosterGrid from '$lib/components/primitives/PosterGrid';
  import PosterCard from '$lib/components/cards/PosterCard';
  import { englishTitles, noCardTracking } from '$lib/components/cards/Card.bloc.svelte';
  import type { EpisodeTiming } from '$lib/services/airTimeUtils';
  import { SHOWS, type ProtoShow } from './home-fixtures';

  let { variant = 'C', cdn = 'http://127.0.0.1:8099' }: { variant?: 'C' | 'D' | 'E' | 'F'; cdn?: string } = $props();

  const AIRING = ['nia', 'sato', 'chojo', 'laidoff', 'redriver', 'detective', 'sasaki', 'sword'];
  const COUNTDOWN: Record<string, string> = { nia: '17h', sato: '18h', chojo: '19h', laidoff: '20h', redriver: '21h', detective: '1d', sasaki: '1d', sword: '2d' };
  const SEASON = ['blackclover', 'apothecary', 'ramparts', 'ranma', 'lastboss', 'sword', 'overgeared', 'tougen', 'romelia', 'laidoff', 'detective', 'nia', 'sasaki', 'chojo'];
  /** Two full rows of five beside the rail. */
  const SEASON_SIDE = SEASON.slice(0, 10);
  const TOP = ['blackclover', 'apothecary', 'ramparts', 'ranma', 'overgeared', 'sword', 'romelia', 'lastboss', 'nia', 'laidoff', 'tougen', 'detective', 'sasaki', 'sato'];
  const SEASONS = ['fall-2026', 'summer-2026', 'spring-2026', 'winter-2026'];
  let season = $state('fall-2026');
  const seasonLabel = (s: string) => s.replace(/^(\w)(\w+)-(\d+)$/, (_m, a, b, y) => a.toUpperCase() + b + ' ' + y);

  const show = (k: string): ProtoShow => SHOWS[k];

  const railEntries = AIRING.map((k) => {
    const s = show(k);
    const [ep, when] = s.next.split(' · ');
    return {
      anime: { id: s.id, titleEn: s.titleEn, slug: s.slug, imageUrl: '' },
      airingInfo: {
        timing: { isLive: false, hasAired: false, countdown: COUNTDOWN[k], localTime: when },
        nextEpisode: { episodeNumber: Number(ep.replace('EP ', '')) },
      },
    };
  });

  /** The banner's show: the season's lead, or the next to air. */
  const lead = (k: string) => {
    const s = show(k);
    const [ep, when] = s.next.split(' · ');
    const timing: EpisodeTiming = {
      airDateTime: new Date(Date.now() + 26 * 3600 * 1000),
      isLive: false,
      hasAired: false,
      countdown: '1d',
      label: 'Next episode',
      localTime: when,
      variant: 'countdown',
      localZone: 'EST',
      broadcastSlot: null,
      exact: true,
    } as EpisodeTiming;
    const anime = { id: s.id, slug: s.slug, titleEn: s.titleEn, description: s.description, streamingPlatforms: s.sites, episodeNumber: ep };
    const bloc = new HeroBannerBloc(
      { anime, timing },
      {
        config: { init: async () => null },
        notifications: readable({ timingData: {}, countdowns: {} }),
        preferences: writable({ titleLanguage: 'english' as const }),
        auth: writable({ isLoggedIn: false, isAuthInitialized: true }),
        imageUrl: (id: string, path?: string) => `${cdn}/${path ? path + '/' : ''}${id}`,
        webPProbe: async () => true,
        mediaQuery: { matches: () => false, onChange: () => () => {} },
      }
    );
    return { anime, timing, bloc };
  };
  const apothecary = lead('apothecary');
  const nia = lead('nia');
</script>

{#snippet shelf(title: string, keys: string[], opts: { tabs?: boolean; airing?: boolean; link?: string } = {})}
  <section class="section">
    <div class="section-header-with-tabs">
      <SectionHeader title={title} href="#" linkText={opts.link ?? 'See all →'} />
      {#if opts.tabs}
        <div class="season-tabs">
          <ChipGroup
            items={SEASONS.map((value) => ({ value, label: seasonLabel(value) }))}
            value={season}
            onSelect={(value) => (season = value)}
            mode="toggle"
            size="touch"
            nowrap
            ariaLabel="Season"
          />
        </div>
      {/if}
    </div>
    <PosterGrid shelf={true}>
      {#each keys as k (k)}
        {@const s = show(k)}
        <PosterCard
          id={s.id}
          slug={s.slug}
          title={s.titleEn}
          image={s.id}
          score={s.rating}
          status={s.status}
          genres={s.tags}
          description={s.description}
          episodeCount={s.episodeCount}
          sub={opts.airing ? `${s.next.split(' · ')[0]} · in ${COUNTDOWN[k]}` : s.studio}
          track={noCardTracking}
        />
      {/each}
    </PosterGrid>
  </section>
{/snippet}

{#snippet rail()}
  <HeroAiringRail entries={railEntries} activeId={null} onSelect={() => {}} titleLanguage={englishTitles} track={noCardTracking} />
{/snippet}

<div class="proto proto--{variant}">
  {#if variant === 'C'}
    <!-- C: the banner and rail as they are, at about half the height, so the
         season shelf starts on the first screen. -->
    <div class="hero-wrapper short">
      <HeroBanner anime={nia.anime} timing={nia.timing} bloc={nia.bloc} />
      {@render rail()}
    </div>
    {@render shelf(`${seasonLabel(season)} Highlights`, SEASON, { tabs: true, link: 'Full season →' })}
    {@render shelf('Top Rated', TOP)}
  {:else if variant === 'D'}
    <!-- D: no banner. The season grid leads; the airing rail is a side column. -->
    <div class="split">
      <div class="split-main">
        {@render shelf(`${seasonLabel(season)} Highlights`, SEASON_SIDE, { tabs: true, link: 'Full season →' })}
      </div>
      <aside class="split-side">{@render rail()}</aside>
    </div>
    {@render shelf('Top Rated', TOP)}
  {:else if variant === 'E'}
    <!-- E: all shelves. "Airing next" becomes a PosterCard shelf with the
         countdown as its sub-line, then the season, then Top Rated. -->
    {@render shelf('Airing Next', AIRING.slice(0, 7), { airing: true, link: 'Full schedule →' })}
    {@render shelf(`${seasonLabel(season)} Highlights`, SEASON, { tabs: true, link: 'Full season →' })}
    {@render shelf('Top Rated', TOP)}
  {:else}
    <!-- F: a short banner for the season's lead show (not the next to air),
         then the season grid with the airing rail beside it. -->
    <div class="hero-wrapper short">
      <HeroBanner anime={apothecary.anime} timing={apothecary.timing} bloc={apothecary.bloc} />
    </div>
    <div class="split">
      <div class="split-main">
        {@render shelf(`${seasonLabel(season)} Highlights`, SEASON_SIDE, { tabs: true, link: 'Full season →' })}
      </div>
      <aside class="split-side">{@render rail()}</aside>
    </div>
    {@render shelf('Top Rated', TOP)}
  {/if}
</div>

<style>
  .proto {
    background: var(--weeb-bg);
    color: var(--weeb-fg);
    min-height: 100vh;
  }
  /* The homepage's own wrapper and section rules, copied from +page.svelte. */
  .hero-wrapper {
    --hero-fade: 100px;
    width: 100%;
    position: relative;
  }
  .section {
    padding: 48px var(--weeb-section-px, 48px);
  }
  .section-header-with-tabs {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 20px;
  }
  .section-header-with-tabs :global(.section-header) {
    margin-bottom: 0;
  }
  .season-tabs {
    display: flex;
    min-width: 0;
  }
  /* The one knob C and F turn: the stage's height. KeyArtStage takes it as a
     prop; HeroBanner does not pass one through yet, so the prototype sets it. */
  .short :global(.hero) {
    min-height: calc(520px + var(--hero-fade)) !important;
  }
  /* D and F: the rail out of the banner, as a column beside the grid. It is
     the same component; only its absolute placement is undone. */
  .split {
    display: flex;
    gap: 0;
    align-items: flex-start;
  }
  .split-main {
    flex: 1 1 auto;
    min-width: 0;
  }
  .split-side {
    flex: 0 0 372px;
    padding: 48px var(--weeb-section-px, 48px) 0 0;
    position: sticky;
    top: 0;
  }
  .split-side :global(.rail) {
    position: static !important;
    width: auto !important;
  }
  /* The rail's desktop cap of six rows still applies. */
  .split .split-main :global(.poster-grid) {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  }
</style>
