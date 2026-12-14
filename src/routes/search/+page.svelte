<script lang="ts">
  import Seo from "$lib/Seo.svelte";
  import { onMount } from "svelte";
  import PosterCard from "$lib/components/cards/PosterCard";
  import PosterGrid from "$lib/components/primitives/PosterGrid";
  import Pagination from "$lib/components/primitives/Pagination";
  import EmptyState from "$lib/components/primitives/EmptyState";
  import Score from "$lib/components/primitives/Score";
  import Select from "$lib/components/primitives/Select";
  import Skeleton from "$lib/components/primitives/Skeleton";
  import ChipGroup from "$lib/components/primitives/ChipGroup";
  import SafeImage from "$lib/components/primitives/SafeImage";
  import { GetImageFromAnime } from "$lib/services/utils";
  import { getStatusColor, getStatusLabel } from "$lib/utils/status";
  import { SearchPageBloc, type SearchPageSeed } from "./SearchPage.bloc.svelte";

  /**
   * /search — the browse-and-search page.
   *
   * A view over the bloc. What is being searched lives in the URL, what came
   * back and how it is narrowed lives in the bloc, and this file renders it.
   */
  let {
    data,
    bloc = new SearchPageBloc({ source: () => data?.search ?? null }),
  }: { data?: { search?: SearchPageSeed | null }; bloc?: SearchPageBloc } = $props();

  onMount(() => {
    void bloc.init();
  });

  // A navigation brings the server's answer for the new URL with it; the bloc
  // takes it instead of asking Algolia a second time. Reading `data` here is
  // what subscribes this effect to it.
  $effect(() => {
    void data?.search;
    bloc.adoptSeed();
  });

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    bloc.submit();
  }

  /**
   * The URL is the source of truth, so every navigation -- back button, a chip
   * click, a shared deep link -- comes back through here. `syncFromUrl` reads
   * the URL first, which is what subscribes this effect to it.
   */
  $effect(() => {
    bloc.syncFromUrl();
  });

  /**
   * The URL fields a scriptless form must carry that it does not ask about,
   * in the page's own spelling: defaults are left out, as `writeSearchUrl`
   * leaves them out, so the submit lands on the same URL a click would.
   */
  function carried(names: string[]): { name: string; value: string }[] {
    const params = new URLSearchParams(bloc.hrefForPage(bloc.hitsPage, 'hits').split('?')[1] ?? '');
    return names.filter((name) => params.has(name)).map((name) => ({ name, value: params.get(name)! }));
  }

  /** Grid or list. Icons only: the two shapes say it faster than the words. */
  const VIEW_MODES = [
    { value: "grid", label: "Grid", title: "Grid view" },
    { value: "list", label: "List", title: "List view" },
  ];
</script>

<Seo title="Browse Anime — weeb.vip" />

<div class="search-page">
  <!-- Search Hero -->
  <section class="search-hero">
    <h1>Browse Anime</h1>
    <!-- A real form: Enter submits a GET to this page, which the server
         answers in full, so the box works before hydration and without a
         script at all. With a script the bloc takes the submit over. -->
    <form class="search-bar-wrap" method="get" action="/search" role="search" onsubmit={handleSubmit}>
      <svg
        class="search-icon"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
      </svg>
      <input
        type="search"
        name="query"
        class="search-bar-input"
        placeholder="Search by title, studio, genre..."
        autocomplete="off"
        spellcheck="false"
        aria-label="Search anime"
        bind:value={bloc.draftQuery}
      />
      <!-- Keeps the filters and layout on a scriptless submit. -->
      {#each carried(['genre', 'status', 'year', 'sort', 'view', 'perPage']) as field (field.name)}
        <input type="hidden" name={field.name} value={field.value} />
      {/each}
      {#if bloc.draftQuery}
        <button
          type="button"
          class="search-bar-clear"
          onclick={() => bloc.clear()}
          aria-label="Clear search"
        >
          <svg
            width="10"
            height="10"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      {/if}
    </form>
  </section>

  <!-- Filter Bar -->
  <section class="filter-section">
    <div class="filter-row filter-row--genres">
      <span class="filter-label">Genres</span>
      {#if bloc.isLoadingGenres}
        <div class="genre-scroll">
          {#each Array(8) as _, i (i)}
            <Skeleton className="w-20 h-8 rounded-full" />
          {/each}
        </div>
      {:else if bloc.hasGenres}
        <!-- The same multi-select row as /season's tag filter, off the same
             primitive. `itemClass` keeps the .genre-tag / .genre-tag--more
             hooks browse-search.spec.ts selects on. The reveal here is one-way,
             so `more` gets no collapseLabel and the chip retires once used. -->
        <ChipGroup
          select="multi"
          items={bloc.visibleGenres.map((genre) => ({
            value: genre.name,
            label: genre.name,
            count: genre.count,
            href: bloc.genreHref(genre.name),
          }))}
          isSelected={(name) => bloc.isGenreSelected(name)}
          onSelect={(name) => bloc.toggleGenre(name)}
          more={{
            hiddenCount: bloc.hiddenGenreCount,
            expanded: bloc.showAllGenres,
            onToggle: () => bloc.revealAllGenres(),
          }}
          ariaLabel="Filter by genre"
          itemClass="genre-tag"
        />
      {/if}
    </div>

    <!-- A real form, like the search box: without a script the native selects
         and Apply submit a GET the server answers in full; with one the custom
         selects navigate in place and the natives stay hidden. The hidden
         fields carry what the form does not ask about. -->
    <form class="filter-row filter-row--controls" method="get" action="/search">
      {#each carried(['query', 'genre', 'view', 'perPage']) as field (field.name)}
        <input type="hidden" name={field.name} value={field.value} />
      {/each}
      <span class="js-only">
        <Select
          value={bloc.status}
          options={bloc.statusFilters}
          ariaLabel="Filter by status"
          onChange={(detail) => bloc.setStatus(detail.value)}
        />
      </span>
      <span class="js-only">
        <Select
          value={bloc.year}
          options={bloc.yearSelectOptions}
          ariaLabel="Filter by year"
          onChange={(detail) => bloc.setYear(detail.value)}
        />
      </span>
      <span class="js-only">
        <Select
          value={bloc.sort}
          options={bloc.sortOptions}
          ariaLabel="Sort results"
          onChange={(detail) => bloc.setSort(detail.value)}
        />
      </span>
      <noscript>
        <select name="status" class="native-select" aria-label="Filter by status">
          {#each bloc.statusFilters as option (option.value)}
            <option value={option.value} selected={option.value === bloc.status}>{option.label}</option>
          {/each}
        </select>
        <select name="year" class="native-select" aria-label="Filter by year">
          {#each bloc.yearSelectOptions as option (option.value)}
            <option value={option.value} selected={option.value === bloc.year}>{option.label}</option>
          {/each}
        </select>
        <select name="sort" class="native-select" aria-label="Sort results">
          {#each bloc.sortOptions as option (option.value)}
            <option value={option.value} selected={option.value === bloc.sort}>{option.label}</option>
          {/each}
        </select>
        <button type="submit" class="native-apply">Apply</button>
        <style>
          .js-only { display: none; }
        </style>
      </noscript>
    </form>
  </section>

  <!-- Active Filters -->
  {#if bloc.hasActiveFilters}
    <section class="active-filters-section">
      <div class="active-filters">
        <span class="active-filters-label">Active filters:</span>
        {#each bloc.activeFilters as filter (filter.key)}
          <button class="filter-pill" onclick={filter.remove}>
            {filter.label}
            <span class="filter-pill-remove">
              <svg
                width="8"
                height="8"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="3.5"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </span>
          </button>
        {/each}
        <button class="clear-all-btn" onclick={() => bloc.clear()}
          >Clear all</button
        >
      </div>
    </section>
  {/if}

  <!-- Results Header -->
  {#if bloc.hasSearched}
    <div class="results-header">

      <p class="results-count">{bloc.hitsSummary}</p>

      <ChipGroup
        mode="toggle"
        iconOnly
        nowrap
        items={VIEW_MODES}
        value={bloc.viewMode}
        onSelect={(mode) => bloc.setViewMode(mode)}
        ariaLabel="View mode"
      >
        {#snippet itemContent(item)}
          {#if item.value === "grid"}
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="7" height="7" /><rect
                x="14"
                y="3"
                width="7"
                height="7"
              />
              <rect x="3" y="14" width="7" height="7" /><rect
                x="14"
                y="14"
                width="7"
                height="7"
              />
            </svg>
          {:else}
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <line x1="3" y1="6" x2="21" y2="6" /><line
                x1="3"
                y1="12"
                x2="21"
                y2="12"
              />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          {/if}
        {/snippet}
      </ChipGroup>
    </div>
  {/if}

  <h2 class="works-heading" id="anime-heading">Anime</h2>

  <!-- Results -->
  {#if bloc.phase === "loading"}
    <PosterGrid class="results-grid">
      {#each Array(12) as _, i (i)}
        <div>
          <Skeleton className="w-full aspect-[2/3] rounded-lg" />
          <Skeleton className="w-4/5 h-3.5 mt-2.5" />
          <Skeleton className="w-1/2 h-3 mt-1.5" />
        </div>
      {/each}
    </PosterGrid>
  {:else if bloc.phase === "empty"}
    <EmptyState
      class="empty-state"
      heading="No results found"
      message="Try adjusting your filters or search term."
      action={{
        label: "Clear all filters",
        onClick: () => bloc.clear(),
        variant: "ghost",
      }}
    />
  {:else if bloc.phase === "results"}
    {#if bloc.viewMode === "grid"}
      <PosterGrid class="results-grid">
        {#each bloc.results as item, index (item.objectID)}
          <PosterCard
            id={item.id || ""}
            slug={item.url_slug ?? item.slug}
            title={item.title_en || item.title_jp || ""}
            image={GetImageFromAnime(item)}
            score={item.ratingNum}
            status={item.status || null}
            sub={[item.yearNum, item.studiosList?.[0]]
              .filter(Boolean)
              .join(" · ")}
            genres={item.tags || []}
            description={item.description || ""}
            episodeCount={item.episodeCount}
            onList={bloc.listStatusFor(item)}
            priority={index < 6}
          />
        {/each}
      </PosterGrid>
    {:else}
      <div class="results-list">
        {#each bloc.results as item (item.objectID)}
          <a class="list-item" href={bloc.hrefFor(item)}>
            <div class="list-poster">
              <SafeImage
                src={GetImageFromAnime(item)}
                alt={item.title_en || ""}
                fallbackSrc="/assets/not found.jpg"
                className="list-poster-img"
                width="52"
                height="78"
              />
            </div>
            <div class="list-info">
              <div class="list-title">
                {item.title_en || item.title_jp || ""}
              </div>
              <div class="list-sub">
                {#if item.yearNum}{item.yearNum}{/if}
                {#if item.episodeCount}
                  · {item.episodeCount} episodes{/if}
                {#if item.studiosList?.[0]}
                  · {item.studiosList[0]}{/if}
              </div>
              {#if item.description}
                <div class="list-desc">{bloc.excerpt(item.description)}</div>
              {/if}
              {#if item.tags?.length > 0}
                <div class="list-tags">
                  {#each item.tags.slice(0, 4) as tag (tag)}
                    <span class="list-tag">{tag}</span>
                  {/each}
                </div>
              {/if}
            </div>
            <div class="list-badges">
              {#if bloc.listStatusFor(item)}
                <!-- One badge rule, coloured from the shared status map, rather
                     than five near-identical class variants that had drifted
                     from the ones the cards use. -->
                <span
                  class="list-status-badge"
                  style="--badge-color: {getStatusColor(
                    bloc.listStatusFor(item),
                  )}"
                >
                  {getStatusLabel(bloc.listStatusFor(item))}
                </span>
              {/if}
              {#if item.ratingNum}
                <Score value={item.ratingNum} />
              {/if}
            </div>
          </a>
        {/each}
      </div>
    {/if}

    {#if bloc.totalHitsPages > 1}
      <Pagination
        page={bloc.hitsPage}
        totalPages={bloc.totalHitsPages}
        perPage={bloc.hitsPerPage}
        perPageOptions={bloc.pageSizeOptions}
        onPageChange={(next) => bloc.goToPage(next, "hits")}
        onPerPageChange={(next) => bloc.setHitsPerPage(next)}
        hrefFor={(next) => bloc.hrefForPage(next, "hits")}
        label="Search results pagination"
      />
    {/if}

    <!-- Works: the manga, light novels and novels matching the same query.
         A separate section rather than mixed into the grid above, because the
         two indices are ranked independently and their scores are not
         comparable -- interleaving them would be inventing an order. Renders
         only when there are hits, so a query matching no works looks exactly
         as this page did before. -->
    {#if bloc.works.length > 0}
      <section class="works-section" aria-labelledby="works-heading">
        <!-- The count only. The view-mode toggle above governs both grids, so a
             second copy of it here would be two controls for one piece of
             state. -->
        {#if bloc.hasSearched}
          <div class="results-header">
            <p class="results-count">{bloc.worksSummary}</p>
          </div>
        {/if}

        <h2 class="works-heading" id="works-heading">Manga &amp; Light Novels</h2>

        {#if bloc.viewMode === "grid"}
          <PosterGrid class="results-grid">
            {#each bloc.works as work (work.objectID)}
              <PosterCard
                id={work.id || ""}
                title={work.title_en || work.title_jp || ""}
                image={work.id || ""}
                imagePath="works"
                score={work.score}
                sub={bloc.workSubtitle(work)}
                description={work.description || ""}
                countLabel={bloc.workLengthFor(work)}
                genres={bloc.workChipsFor(work)}
                href={bloc.workHref(work)}
              />
            {/each}
          </PosterGrid>
        {:else}
          <!-- The same list rows the anime results use, so switching view mode
               changes the whole page rather than half of it. -->
          <div class="results-list">
            {#each bloc.works as work (work.objectID)}
              <a class="list-item" href={bloc.workHref(work)}>
                <div class="list-poster">
                  <SafeImage
                    src={work.id || ""}
                    path="works"
                    alt={work.title_en || work.title_jp || ""}
                    fallbackSrc={work.image_url || "/assets/not found.jpg"}
                    className="list-poster-img"
                    width="52"
                    height="78"
                  />
                </div>
                <div class="list-info">
                  <div class="list-title">
                    {work.title_en || work.title_jp || ""}
                  </div>
                  <div class="list-sub">
                    {bloc.workSubtitle(work)}
                    {#if work.volumes}
                      · {work.volumes} volumes{/if}
                    {#if work.chapters}
                      · {work.chapters} chapters{/if}
                  </div>
                  {#if work.description}
                    <div class="list-desc">
                      {bloc.excerpt(work.description)}
                    </div>
                  {/if}
                  {#if work.authors?.length > 0}
                    <div class="list-tags">
                      {#each work.authors.slice(0, 3) as author (author)}
                        <span class="list-tag">{author}</span>
                      {/each}
                    </div>
                  {/if}
                </div>
                <div class="list-badges">
                  {#if work.score}
                    <Score value={work.score} />
                  {/if}
                </div>
              </a>
            {/each}
          </div>
        {/if}

        {#if bloc.totalWorksPages > 1}
          <Pagination
            page={bloc.worksPage}
            totalPages={bloc.totalWorksPages}
            perPage={bloc.worksPerPage}
            perPageOptions={bloc.pageSizeOptions}
            onPageChange={(next) => bloc.goToPage(next, "works")}
            onPerPageChange={(next) => bloc.setHitsPerPage(next)}
            hrefFor={(next) => bloc.hrefForPage(next, "works")}
            label="Manga results pagination"
          />
        {/if}
      </section>
    {/if}
  {/if}
</div>

<style>
  .search-page {
    width: 100%;
    padding: 0 var(--weeb-section-px, 48px);
  }

  /* Search Hero */
  .search-hero {
    padding: 48px 0 32px;
    text-align: center;
  }
  .search-hero h1 {
    font-size: clamp(1.5rem, 3vw, 2rem);
    font-weight: 600;
    letter-spacing: -0.025em;
    margin-bottom: 20px;
    color: var(--weeb-fg);
  }
  .search-bar-wrap {
    position: relative;
    max-width: 720px;
    margin: 0 auto;
  }
  .search-icon {
    position: absolute;
    left: 24px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--weeb-fg-muted);
    pointer-events: none;
    transition: color 0.2s;
  }
  .search-bar-wrap:focus-within .search-icon {
    color: var(--weeb-accent-text);
  }
  .search-bar-input {
    width: 100%;
    height: 56px;
    border: 1px solid var(--weeb-border);
    border-radius: 28px;
    padding: 0 56px;
    font-size: 16px;
    color: var(--weeb-fg);
    background: var(--weeb-surface);
    transition:
      border-color 0.2s,
      box-shadow 0.2s;
    font-family: var(--weeb-font);
  }
  /* type="search" for the semantics; the browser's own cancel button would
     sit beside ours as a second ×, so it is the one that goes. */
  .search-bar-input::-webkit-search-cancel-button,
  .search-bar-input::-webkit-search-decoration {
    -webkit-appearance: none;
    appearance: none;
    display: none;
  }
  .search-bar-input:focus {
    outline: none;
    border-color: var(--weeb-accent);
    box-shadow: 0 0 0 4px
      color-mix(in oklch, var(--weeb-accent) 12%, transparent);
  }
  .search-bar-input::placeholder {
    color: var(--weeb-fg-muted);
  }
  .search-bar-clear {
    position: absolute;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--weeb-fg-muted);
    background: var(--weeb-border);
    border: none;
    cursor: pointer;
    transition: all 0.15s;
  }
  .search-bar-clear:hover {
    background: var(--weeb-surface-hover);
    color: var(--weeb-fg);
  }

  /* Filter Section */
  .filter-section {
    padding: 16px 0 8px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .filter-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .filter-row--controls {
    gap: 10px;
  }
  /* The scriptless fallbacks: native selects in the page's chrome. Only ever
     on screen inside <noscript>, where the custom selects are hidden. */
  .native-select,
  .native-apply {
    font: inherit;
    font-size: 13px;
    color: var(--weeb-fg);
    background: var(--weeb-surface);
    border: 1px solid var(--weeb-border);
    border-radius: 999px;
    padding: 6px 12px;
  }
  .native-apply {
    cursor: pointer;
    background: var(--weeb-accent);
    border-color: var(--weeb-accent);
    color: #fff;
  }

  /*
    Full rows. The shared grid auto-fills columns, which at most widths gives
    a count a page of 24 does not divide by -- 7 at 1280, 9 at 1920, 13 at
    2560 -- and a last row with three cards on it. Here the count is fixed per
    breakpoint to one that divides every page size (3, 4, 6, 8, 12), so every
    page but the last of a result set is a full rectangle. The card stays the
    size it is on every other page: 8 columns at 1920 is 214px against the
    shared grid's 197px.
  */
  .search-page :global(.results-grid) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  @media (min-width: 1024px) {
    .search-page :global(.results-grid) {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
  }
  @media (min-width: 1600px) {
    .search-page :global(.results-grid) {
      grid-template-columns: repeat(8, minmax(0, 1fr));
    }
  }
  @media (min-width: 2400px) {
    .search-page :global(.results-grid) {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
  }
  @media (max-width: 767px) {
    .search-page :global(.results-grid) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  .filter-label {
    font-size: 12px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    font-weight: 600;
    color: var(--weeb-fg-muted);
    white-space: nowrap;
    margin-right: 4px;
  }
  /* Only the loading skeletons live here now -- the facet row itself is
     Primitives/ChipGroup, which owns the chip, the count badge and the
     "+N more". */
  .genre-scroll {
    display: flex;
    gap: var(--weeb-pill-row-gap);
    flex-wrap: wrap;
    align-items: center;
  }

  /* Active Filters */
  .active-filters-section {
    padding: 12px 0;
  }
  .active-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .active-filters-label {
    font-size: 12px;
    color: var(--weeb-fg-muted);
    font-weight: 500;
  }
  .filter-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 10px;
    /* Fully round off the token, not a hand-computed half-height. Deliberately
       smaller than a filter pill: this is an applied filter you remove, not one
       you turn on. */
    border-radius: var(--weeb-pill-radius);
    font-size: 12px;
    font-weight: 500;
    background: color-mix(in oklch, var(--weeb-accent) 12%, transparent);
    color: var(--weeb-accent-text);
    border: 1px solid color-mix(in oklch, var(--weeb-accent) 25%, transparent);
    cursor: pointer;
    transition: all 0.15s;
    font-family: var(--weeb-font);
  }
  .filter-pill:hover {
    background: color-mix(in oklch, var(--weeb-accent) 18%, transparent);
  }
  .filter-pill-remove {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--weeb-accent);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .clear-all-btn {
    font-size: 12px;
    color: var(--weeb-fg-muted);
    text-decoration: underline;
    text-underline-offset: 2px;
    background: none;
    border: none;
    cursor: pointer;
    font-family: var(--weeb-font);
    transition: color 0.15s;
  }
  .clear-all-btn:hover {
    color: var(--weeb-fg);
  }

  /* Results Header */
  .results-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 0 24px;
    margin-top: 16px;
    border-top: 1px solid var(--weeb-border);
  }
  .results-count {
    font-family: var(--weeb-font-mono);
    font-size: 13px;
    color: var(--weeb-fg-muted);
    letter-spacing: -0.01em;
  }

  /* ── Works section ──
     Set apart from the anime grid rather than blended into it: the two indices
     rank independently, so presenting them as one list would imply an order
     that does not exist. */
  .works-section {
    margin-top: 40px;
    padding-top: 28px;
    border-top: 1px solid var(--weeb-border);
  }
  .works-heading {
    margin: 0 0 16px;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: var(--weeb-fg-muted);
  }

  /* Results List */
  .results-list {
    display: flex;
    flex-direction: column;
  }
  .list-item {
    display: flex;
    gap: 16px;
    padding: 16px 0;
    border-bottom: 1px solid var(--weeb-border);
    text-decoration: none;
    color: inherit;
    transition: background 0.15s;
    cursor: pointer;
  }
  .list-item:hover {
    background: var(--weeb-surface);
    margin: 0 -16px;
    padding: 16px;
  }
  .list-item:hover .list-title {
    color: var(--weeb-accent-text);
  }
  .list-poster {
    width: 52px;
    height: 78px;
    flex-shrink: 0;
    border-radius: var(--weeb-radius);
    overflow: hidden;
    background: var(--weeb-surface);
  }
  .list-poster :global(.list-poster-img) {
    width: 100%;
    height: 100%;
  }
  .list-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .list-title {
    font-size: 15px;
    font-weight: 500;
    color: var(--weeb-fg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: color 0.15s;
  }
  .list-sub {
    font-size: 13px;
    color: var(--weeb-fg-muted);
    margin-top: 2px;
  }
  .list-desc {
    font-size: 13px;
    color: var(--weeb-fg-secondary);
    margin-top: 4px;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .list-tags {
    display: flex;
    gap: 4px;
    margin-top: 4px;
    flex-wrap: wrap;
  }
  .list-tag {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: var(--weeb-radius-full);
    background: color-mix(in oklch, var(--weeb-accent) 10%, transparent);
    color: var(--weeb-fg-secondary);
    border: 1px solid color-mix(in oklch, var(--weeb-accent) 15%, transparent);
  }
  .list-badges {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    align-self: center;
  }
  .list-status-badge {
    font-family: var(--weeb-font-mono);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: 3px 8px;
    border-radius: var(--weeb-radius-full);
    color: var(--badge-color, var(--weeb-fg-secondary));
    border: 1px solid var(--badge-color, var(--weeb-border));
    background: color-mix(
      in oklch,
      var(--badge-color, var(--weeb-surface)) 8%,
      transparent
    );
  }

  /* Responsive */
  @media (max-width: 768px) {
    .search-page {
      padding: 0 16px;
    }
    .search-hero {
      padding: 32px 0 24px;
    }
    .filter-row {
      gap: 6px;
    }
    .filter-row--controls {
      flex-wrap: wrap;
    }
  }
  @media (max-width: 480px) {
    .search-page {
      padding: 0 12px;
    }
    .search-hero {
      padding: 24px 0 16px;
    }
    .search-bar-input {
      height: 48px;
      font-size: 14px;
      border-radius: 24px;
      padding: 0 48px;
    }
    .search-icon {
      left: 18px;
    }
    .search-bar-clear {
      right: 14px;
    }
    .list-desc {
      display: none;
    }
    .list-poster {
      width: 44px;
      height: 66px;
    }
  }
</style>
