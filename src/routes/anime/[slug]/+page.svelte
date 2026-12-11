<script lang="ts">
  import { page } from '$app/stores';
  import Seo from '$lib/Seo.svelte';
  import StructuredData from '$lib/StructuredData.svelte';
  import { animeSchema, breadcrumbSchema } from '$lib/structured-data';
  import QueryProvider from '$lib/components/shell/QueryProvider';
  import { untrack } from 'svelte';
  import { firstCandidate, orderedSources } from '$lib/components/primitives/SafeImage/SafeImage.logic';
  import { PHONE_QUERY, DESKTOP_QUERY } from '$lib/stores/viewport';
  import { format } from 'date-fns';
  import AnimeNews from '$lib/components/show/AnimeNews';
  import CharactersWithStaff from '$lib/components/show/CharactersWithStaff';
  import Episodes from '$lib/components/show/Episodes';
  import ErrorBanner from '$lib/components/primitives/ErrorBanner';
  import RelatedAnime from '$lib/components/show/RelatedAnime';
  import ShowContentSkeleton from '$lib/components/show/ShowContentSkeleton';
  import ShowInformation from '$lib/components/show/ShowInformation';
  import OverviewSplit from '$lib/components/show/OverviewSplit';
  import ShowSchedulePanel from '$lib/components/show/ShowSchedulePanel';
  import ShowSection from '$lib/components/show/ShowSection';
  import ShowSectionNav from '$lib/components/show/ShowSectionNav';
  import ShowStickyHeader from '$lib/components/show/ShowStickyHeader';
  import ShowSynopsis from '$lib/components/show/ShowSynopsis';
  import StreamingPlatforms from '$lib/components/show/StreamingPlatforms';
  import TitleHero from '$lib/components/show/TitleHero';
  import AnimeActions from '$lib/components/tracking/AnimeActions';
  import HeroProgress from '$lib/components/tracking/HeroProgress';
  import { GetImageFromAnime } from '$lib/services/utils';  import { ShowContentBloc, NEWS_LIMIT } from './ShowContent.bloc.svelte';

  /**
   * The anime detail page.
   *
   * This file is now composition and nothing else: the hero, the quick-info
   * strip, the section nav and each section are their own components, and every
   * decision behind them -- SSR versus query, the scroll spy, the schedule, the
   * tracking writes -- lives in the bloc. What is left here is the page's
   * running order.
   */
  let {
    /** The loader's payload, so the first frame is the finished page. */
    data,
    bloc: injected = undefined,
  }: {
    data: any;
    bloc?: ShowContentBloc;
  } = $props();

  /**
   * The anime is the key.
   *
   * This route used to be `{#key data.animeId}<ShowContentWithProvider … />`:
   * following a related-anime link replaced the component, so the scroll spy,
   * the measured chrome and the query seeded by the constructor all started
   * over on the new show. SvelteKit reuses one `+page.svelte` across a param
   * change, so now that the page *is* the route the key is explicit -- a new
   * id rebuilds the bloc, and the markup below is keyed on the same value.
   */
  const animeId = $derived(data.animeId);

  const bloc = $derived.by(() => {
    const forAnime = animeId;
    return (
      injected ??
      new ShowContentBloc({
        source: () => ({
          animeId: forAnime,
          ssrAnimeData: data.ssrAnimeData ?? null,
          ssrError: data.ssrError ?? null,
        }),
      })
    );
  });

  /** Both pinned bars measure themselves; the bloc turns that into one offset. */
  let stickyHeight = $state(0);
  let tabBarHeight = $state(0);

  // Config, the scroll spy and the news flag, with their teardowns handed back
  // out. The old version latched them behind a `scrollListenerAttached` boolean
  // and re-attached from a setTimeout, which is why the listeners could outlive
  // the page.
  // `untrack`: init reads the section list to seed the scroll spy, and that
  // list follows the query. Without it the listeners would be torn down and
  // re-attached -- and the feature-flag poll restarted -- every time the query
  // moved, which is the churn the old `scrollListenerAttached` latch was
  // guarding against by hand.
  // The bloc itself is read outside the `untrack`, so a new anime still tears
  // the old listeners down and starts the new page's.
  $effect(() => {
    const current = bloc;
    return untrack(() => current.init());
  });
  $effect(() => bloc.publishStickyOffset());
  $effect(() => bloc.measureChrome(stickyHeight, tabBarHeight));

  const SITE_URL = 'https://weeb.vip';

  // Canonical host, not the request origin: these URLs identify the entity, and must
  // match the canonical tag rather than whichever deployment served the page.
  const canonical = $derived(`${SITE_URL}/anime/${data.animeSlug}`);
  const schemas = $derived([
    data.animeSchemaSource
      ? animeSchema(data.animeSchemaSource, canonical, new URL(data.animeImage, $page.url.origin).toString())
      : null,
    breadcrumbSchema([
      { name: 'Home', url: `${SITE_URL}/` },
      { name: data.animeTitle, url: canonical }
    ])
  ]);

  const heroPreload = $derived(firstCandidate(bloc?.imageSources ?? [], 1600));
  // TitleHero's cover, keyed by id at the CDN root as GetImageFromAnime builds it.
  const posterPreload = $derived(bloc?.anime?.id ? (orderedSources([], bloc.anime.id, '', 300)[0] ?? null) : null);
</script>

<Seo
  title={data.animeTitle}
  description={data.animeDescription}
  image={data.animeImage}
  noIndex={data.thin ? 'follow' : false}
/>

<svelte:head>
  <!-- One hint per viewport: on a phone the poster in the identity panel is
       the largest paint, on a wider screen the banner behind it. Each names
       the URL the element requests, so the bytes start with the HTML parse. -->
  {#if posterPreload}
    <link rel="preload" as="image" href={posterPreload} media={PHONE_QUERY} fetchpriority="high" />
  {/if}
  {#if heroPreload}
    <link rel="preload" as="image" href={heroPreload} media={DESKTOP_QUERY} fetchpriority="high" />
  {/if}
</svelte:head>

<StructuredData {schemas} />

<!-- QueryProvider is the one place a TanStack client is made: a fresh one per
     SSR request, the shared one in the browser. -->
{#key animeId}
<QueryProvider>
{#if bloc.status === 'loading'}
  <ShowContentSkeleton />
{:else if bloc.status === 'error'}
  <div class="show-error">
    <ErrorBanner
      message="We couldn't load this anime"
      detail={bloc.errorDetail}
      onRetry={() => bloc.retry()}
      retrying={bloc.isRetrying}
    />
  </div>
{:else}
  {@const anime = bloc.anime}

  {#snippet schedule()}
    <ShowSchedulePanel
      label={bloc.scheduleLabel}
      countdown={bloc.countdown}
      episodeNumber={bloc.episodeNumber}
      localTime={bloc.localTime}
      localZone={bloc.localZone}
      broadcastSlot={bloc.broadcastSlot}
      open={bloc.jstOpen}
      onToggle={() => bloc.toggleJst()}
      onClose={() => bloc.closeJst()}
    />
  {/snippet}

  <div class="show-root">
    <ShowStickyHeader
      {anime}
      title={bloc.title}
      background={bloc.stickyBackground}
      visible={bloc.stickyVisible}
      studio={bloc.studio}
      airingLabel={bloc.airing.label}
      bind:height={stickyHeight}
    />

    <!-- An airing show keeps its schedule card beside the title. Anything
         else has no side column, and the title and pitch take the width. -->
    <TitleHero
      ariaLabel="{bloc.title} overview"
      transitionId={anime.id}
      art={bloc.imageSources}
      cover={GetImageFromAnime(anime)}
      eyebrow={bloc.seasonText}
      eyebrowHref={bloc.seriesLink}
      title={bloc.title}
      nativeTitle={anime.titleJp && anime.titleJp !== bloc.title ? anime.titleJp : null}
      links={bloc.heroLinks}
      score={anime.rating}
      rank={anime.ranking}
      status={bloc.airing}
      facts={bloc.heroFacts}
      genres={anime.tags}
      synopsis={anime.description}
      synopsisHref={bloc.synopsisHref}
      aside={bloc.hasSchedule ? schedule : undefined}
    >
      {#snippet action()}
        <AnimeActions {anime} variant="primary" />
      {/snippet}
      {#snippet secondary()}
        <!-- Progress beside the status, for a show on the viewer's list. The
             episode list below is where the ticks are seen and fixed. -->
        <HeroProgress
          view={bloc.progressView}
          watched={bloc.watchedCount}
          total={bloc.episodeTotal}
          next={bloc.nextToWatch}
          nextAiring={bloc.nextAiringNumber}
          countdown={bloc.countdown}
          score={bloc.score}
          busy={bloc.pending}
          episodesHref={bloc.episodesHref}
          onLog={() => bloc.logNext()}
          onScore={(raw) => bloc.setScore(raw)}
        />
      {/snippet}
      {#snippet platforms()}
        <StreamingPlatforms platforms={anime.streamingPlatforms} inline />
      {/snippet}
    </TitleHero>

    <ShowSectionNav
      sections={bloc.sections}
      active={bloc.activeSection}
      onSelect={(section) => bloc.selectSection(section)}
      top={bloc.tabBarTop}
      bind:height={tabBarHeight}
    />

    <main class="main-content">
      <div class="content-single">
        <OverviewSplit>
          {#snippet main()}
            <ShowSection id={bloc.elementIdFor(bloc.sectionIds.SYNOPSIS)} heading="Synopsis">
              <ShowSynopsis description={anime.description} />
            </ShowSection>
          {/snippet}
          {#snippet side()}
            <ShowSection id="show-section-information" heading="Information">
              <ShowInformation {anime} />
            </ShowSection>
          {/snippet}
        </OverviewSplit>

        <!-- News sits directly under the synopsis because it is the only part
             of this page that changes after the first visit. Capped at the
             latest few; the rest live at /anime/<slug>/news. -->
        {#if bloc.showsNews}
          <ShowSection id={bloc.elementIdFor(bloc.sectionIds.NEWS)} heading="News">
            <AnimeNews news={bloc.news} limit={NEWS_LIMIT} viewAllHref={bloc.newsHref} />
          </ShowSection>
        {/if}

        {#if bloc.showsEpisodes}
          <ShowSection id={bloc.elementIdFor(bloc.sectionIds.EPISODES)} heading="Episodes">
            <Episodes
              episodes={bloc.episodes}
              watchedCount={bloc.watchedCount}
              watchedNumbers={bloc.watchedNumbers}
              canTrack={bloc.canTrack}
              pending={bloc.pending}
              onWatch={(intent) => bloc.markEpisode(intent)}
            />
          </ShowSection>
        {/if}

        <ShowSection id={bloc.elementIdFor(bloc.sectionIds.CHARACTERS)} heading="Characters & Staff">
          <CharactersWithStaff animeId={anime.id} castHref={bloc.castHref} />
        </ShowSection>

        <!-- Other entries in the same series: a way onward through the
             franchise, so it belongs with the browsing surfaces rather than
             with the reference data. Renders nothing when the anime has no
             TheTVDB series id, which is most of the catalogue -- an empty
             "Related" heading would assert this show stands alone, and a
             missing series id does not mean that. -->
        {#if bloc.relatedAnime.length > 0}
          <ShowSection id="show-section-related" heading="Related anime">
            <RelatedAnime related={bloc.relatedAnime} current={anime} />
          </ShowSection>
        {/if}

      </div>

      <footer class="show-footer">
        <p>
          Last updated: {anime.updatedAt ? format(new Date(anime.updatedAt), 'dd MMM yyyy') : 'Unknown'}
        </p>
      </footer>
    </main>
  </div>
{/if}
</QueryProvider>
{/key}
<style>
  .show-root {
    min-height: 100vh;
    background: var(--weeb-bg);
    position: relative;
  }

  .show-error {
    min-height: 100vh;
    background: var(--weeb-bg);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--weeb-section-py, 40px) var(--weeb-section-px, 48px);
  }

  /* Full width with the section gutter, matching the homepage. The hero runs
     edge to edge; a 1440px column underneath it left 1,086px of empty margin on
     a wide monitor and made the two halves of the page look unrelated.
     Everything that is READ keeps its own measure cap -- width is for content
     that tiles, not for lines of prose. */
  .main-content {
    width: 100%;
    padding: 0 var(--weeb-section-px, 48px);
  }

  .content-single {
    display: flex;
    flex-direction: column;
    gap: var(--weeb-section-py, 40px);
    padding: var(--weeb-section-py, 40px) 0 20px;
  }

  .show-footer {
    border-top: 1px solid var(--weeb-border);
    padding: 32px 0;
    margin-top: 20px;
    display: flex;
    justify-content: flex-end;
  }
  .show-footer p {
    font-size: 12px;
    color: var(--weeb-fg-muted);
  }
</style>
