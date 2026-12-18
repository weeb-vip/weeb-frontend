<script lang="ts">
  import Seo from '$lib/Seo.svelte';
  import { firstCandidate } from '$lib/components/primitives/SafeImage/SafeImage.logic';
  import { PHONE_QUERY, DESKTOP_QUERY } from '$lib/stores/viewport';
  import StructuredData from '$lib/StructuredData.svelte';
  import { breadcrumbSchema } from '$lib/structured-data';
  /*
    The source-work page: /manga/<slug>.

    The same `TitleHero` the anime page stands on -- cover, name, one facts
    line, score, synopsis, Add to List, and the context card -- so the two pages
    cannot drift apart again. A work is a sibling of an anime in the model and
    should read as one on screen.

    Where it differs is only what goes in the slots: progress beside the status
    is counted in chapters, the context card is the publishing state and only
    for a work still running (as the anime page's is only for a show still
    airing), and the series line points at the adaptations rather than at a
    sequel.

    A view over the bloc: what the page is made of — cover and banner
    candidates, credits, stats, adaptations — is the bloc's call; this renders
    it and owns the treatment.
  */
  import PosterGrid from '$lib/components/primitives/PosterGrid';
  import PosterCard from '$lib/components/cards/PosterCard';
  import EmptyState from '$lib/components/primitives/EmptyState';
  import ErrorBanner from '$lib/components/primitives/ErrorBanner';
  import WorkStatusControl from '$lib/components/tracking/WorkStatusControl';
  import HeroProgress from '$lib/components/tracking/HeroProgress';
  import { ChapterProgressBloc } from '$lib/components/tracking/ChapterProgress';
  import TitleContextCard from '$lib/components/show/TitleContextCard';
  import TitleHero from '$lib/components/show/TitleHero';
  import InfoList from '$lib/components/show/InfoList';
  import OverviewSplit from '$lib/components/show/OverviewSplit';
  import SectionHeader from '$lib/components/primitives/SectionHeader';
  import CharactersWithStaff, {
    CharactersWithStaffBloc,
    type CharacterPagePort,
  } from '$lib/components/show/CharactersWithStaff';
  import { getWorkCharacterPage } from '$lib/services/query-options';
  import { GetImageFromAnime } from '$lib/services/utils';
  import { MangaContentBloc, type Work } from './MangaContent.bloc.svelte';

  let {
    data,
    /**
     * Defaults to a bloc reading the loader's payload, so the server frame
     * already has its facts and credits.
     */
    bloc = new MangaContentBloc({
      source: () => ({ work: data.ssrWork ?? null, ssrError: data.ssrError ?? null }),
    }),
  }: {
    data: {
      slug: string;
      workTitle: string;
      workDescription?: string;
      workImage?: string;
      /** No synopsis and no longer publishing: served noindex, follow. */
      thin?: boolean;
      ssrWork?: Work | null;
      ssrError?: string | null;
    };
    bloc?: MangaContentBloc;
  } = $props();

  // The anime page's cast section, on a work's port. No cast page to link to
  // (castHref ''), so the section shows the first page and says how many more.
  const characters = new CharactersWithStaffBloc({
    source: () => ({ id: bloc.characterKey, castHref: '' }),
    characters: getWorkCharacterPage as CharacterPagePort,
  });

  /**
   * The hero's progress control. Created here, in component init, as the page
   * bloc above is: its write mutation reads the query client from context.
   * Manga records a chapter count, not per-chapter ticks, so the control is
   * count-based and has no list to link to.
   */
  const progress = new ChapterProgressBloc({
    work: () => ({
      workId: bloc.work?.id ?? '',
      totalChapters: bloc.work?.chapters ?? null,
      userWork: bloc.work?.userWork ?? null,
    }),
  });

  /** The viewer's row with the status a chapter log has just promoted it to. */
  const trackedWork = $derived(
    bloc.work?.userWork ? { ...bloc.work.userWork, status: progress.status } : null,
  );

  const SITE_URL = 'https://weeb.vip';

  // Canonical host, not the request origin: this URL identifies the work and has
  // to match the canonical tag rather than whichever deployment served it.
  const canonical = $derived(`${SITE_URL}/manga/${data.slug}`);
  const schemas = $derived([
    breadcrumbSchema([
      { name: 'Home', url: `${SITE_URL}/` },
      { name: data.workTitle, url: canonical }
    ])
  ]);

  const heroPreload = $derived(firstCandidate(bloc?.heroSources ?? [], 1600));
  const coverPreload = $derived(firstCandidate(bloc?.coverSources ?? [], 300));
</script>

<Seo
  title={data.workTitle}
  description={data.workDescription}
  image={data.workImage}
  noIndex={data.thin ? 'follow' : false}
/>

<svelte:head>
  <!-- One hint per viewport: on a phone the cover in the panel is the largest
       paint, on a wider screen the banner behind it. Each names the URL the
       element requests, so the bytes start with the HTML parse. -->
  {#if coverPreload}
    <link rel="preload" as="image" href={coverPreload} media={PHONE_QUERY} fetchpriority="high" />
  {/if}
  {#if heroPreload}
    <link rel="preload" as="image" href={heroPreload} media={DESKTOP_QUERY} fetchpriority="high" />
  {/if}
</svelte:head>
<StructuredData {schemas} />

{#if bloc.ssrError}
  <div class="state">
    <ErrorBanner message="This page could not load" detail={bloc.ssrError}>
      <a class="state-action" href="/">Back to home</a>
    </ErrorBanner>
  </div>
{:else if bloc.work}
  <!-- Passed to the hero only while the work is still publishing; a finished
       work's hero has no right-hand column. -->
  {#snippet publishingCard()}
    {#if bloc.publishing}
      <TitleContextCard
        label="Publishing"
        headline={bloc.publishing.headline}
        dot={bloc.publishing.dot}
        note={bloc.publishing.note}
      />
    {/if}
  {/snippet}

  <article class="work">
    <TitleHero
      ariaLabel="{bloc.title} overview"
      art={bloc.heroSources}
      artIsCover={!bloc.heroIsBanner}
      onArtChosen={(detail) => bloc.heroChosen(detail)}
      cover={bloc.coverSources}
      eyebrow={bloc.readableType}
      title={bloc.title}
      nativeTitle={bloc.japaneseTitle}
      links={bloc.heroLinks}
      score={bloc.score}
      rank={bloc.rank}
      rankNoun="manga"
      facts={bloc.heroFacts}
      genres={bloc.heroGenres}
      synopsis={bloc.synopsis}
      synopsisHref={bloc.synopsis ? '#synopsis-heading' : ''}
      aside={bloc.isOngoing ? publishingCard : undefined}
    >
      {#snippet action()}
        <WorkStatusControl workId={bloc.work?.id ?? ''} userWork={trackedWork} variant="primary" />
      {/snippet}
      {#snippet secondary()}
        <!-- Progress beside the status, for a work on the reader's list. -->
        <HeroProgress
          unit="chapter"
          view={progress.view}
          watched={progress.read}
          total={progress.max}
          next={progress.next}
          score={progress.score}
          busy={progress.busy}
          episodesHref={null}
          onLog={() => progress.logNext()}
          onUndo={() => progress.undoLast()}
          onScore={(raw) => progress.setScore(raw)}
        />
      {/snippet}
    </TitleHero>

    <div class="body">
      <!-- The story and the facts side by side, as on an anime page; below
           1024px the facts follow the synopsis. -->
      {#if bloc.synopsis || bloc.information.length > 0}
        <OverviewSplit main={bloc.synopsis ? synopsisBlock : informationBlock} side={bloc.synopsis && bloc.information.length > 0 ? informationBlock : undefined} />
      {/if}
      {#snippet synopsisBlock()}
        <section class="section" aria-labelledby="synopsis-heading">
          <SectionHeader title="Synopsis" id="synopsis-heading" size="sub" rule />
          <p class="synopsis">{bloc.synopsis}</p>
        </section>
      {/snippet}
      {#snippet informationBlock()}
        <section class="section" aria-labelledby="information-heading">
          <SectionHeader title="Information" id="information-heading" size="sub" rule />
          <InfoList rows={bloc.information} />
        </section>
      {/snippet}

      {#if bloc.hasCharacters}
        <section class="section" aria-labelledby="characters-heading">
          <SectionHeader title="Characters" id="characters-heading" size="sub" rule />
          <CharactersWithStaff bloc={characters} />
        </section>
      {/if}

      <section class="section" aria-labelledby="adaptations-heading">
        <SectionHeader title="Anime adaptations" id="adaptations-heading" size="sub" rule />
        {#if bloc.adaptations.length > 0}
          <PosterGrid>
            {#each bloc.adaptations as anime (anime.id)}
              <PosterCard
                id={anime.id}
                slug={anime.slug}
                title={bloc.adaptationTitle(anime)}
                image={GetImageFromAnime(anime)}
                score={anime.rating}
                status={anime.animeStatus}
                genres={anime.tags || []}
                episodeCount={anime.episodeCount}
                sub={bloc.adaptationSubtitle(anime)}
              />
            {/each}
          </PosterGrid>
        {:else}
          <!-- The ordinary case, not a gap. MyAnimeList holds far more manga
               than there are anime made from one, so most works genuinely have
               no adaptation and the page should say so plainly rather than
               apologise or leave a hole where a grid was. -->
          <EmptyState
            variant="panel"
            size="compact"
            message={bloc.noAdaptationsMessage}
            class="adaptations-empty"
          />
        {/if}
      </section>

    </div>
  </article>
{/if}

<style>
  .work {
    min-height: 100vh;
    background: var(--weeb-bg);
    color: var(--weeb-fg);
  }

  /* Browser surfaces. Scoped here rather than global: the rest of the product
     still ships the defaults, and changing every page's selection colour is not
     this page's decision to make. */
  .work ::selection {
    background: var(--weeb-accent);
    color: white;
  }
  .work :focus-visible {
    outline: 2px solid var(--weeb-accent);
    outline-offset: 3px;
    border-radius: var(--weeb-radius-sm);
  }

  /* ---- body ---- */
  .body {
    padding: var(--weeb-section-py, 40px) var(--weeb-section-px, 48px)
      calc(var(--weeb-section-py, 40px) * 2);
    display: flex;
    flex-direction: column;
    gap: calc(var(--weeb-section-py, 40px));
  }
  .synopsis {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
    color: var(--weeb-fg-secondary);
    max-width: 70ch;
    white-space: pre-line;
  }
  /* The shared EmptyState centres its copy across the full row; here it stands
     in a text column, so it is pulled back to the measure of the synopsis
     above it rather than floating in the middle of a wide page. */
  .section :global(.adaptations-empty) {
    max-width: 70ch;
    align-items: flex-start;
    text-align: left;
  }

  /* ---- error state ---- */
  .state {
    min-height: 60svh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: var(--weeb-section-py, 40px) var(--weeb-section-px, 48px);
    text-align: center;
    background: var(--weeb-bg);
  }
  .state-action {
    display: inline-block;
    margin-top: 8px;
    padding: 7px 18px;
    border-radius: var(--weeb-radius);
    background: var(--weeb-accent);
    color: white;
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
    transition: background 0.15s ease;
  }
  .state-action:hover {
    background: var(--weeb-accent-hover);
  }

</style>
