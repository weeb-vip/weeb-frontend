<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import Seo from '$lib/Seo.svelte';
  import StructuredData from '$lib/StructuredData.svelte';
  import { breadcrumbSchema } from '$lib/structured-data';
  import ChipGroup from '$lib/components/primitives/ChipGroup';
  import Pagination from '$lib/components/primitives/Pagination';
  import EmptyState from '$lib/components/primitives/EmptyState';
  import CharacterCard from '$lib/components/show/CharacterCard';
  import TitleSubpageHero from '$lib/components/show/TitleSubpageHero';
  import { AnimeCastPageBloc, type AnimeCastPageData } from './AnimeCastPage.bloc.svelte';

  /**
   * An anime's whole cast, filtered by role and paged, both in the URL.
   * Every control is a link the server load answers, so the page works
   * without a script; with one, SvelteKit's router takes the same links.
   */
  let {
    data,
    bloc: injected = undefined,
  }: {
    data: AnimeCastPageData & { animeImage?: string };
    bloc?: AnimeCastPageBloc;
  } = $props();

  const bloc = untrack(() => injected) ?? new AnimeCastPageBloc();
  bloc.bindData(() => data);

  const SITE_URL = 'https://weeb.vip';
  const breadcrumbs = $derived(
    breadcrumbSchema([
      { name: 'Home', url: `${SITE_URL}/` },
      { name: data.animeTitle, url: `${SITE_URL}/anime/${data.animeSlug}` },
      { name: 'Characters', url: `${SITE_URL}/anime/${data.animeSlug}/characters` },
    ]),
  );
  const descTitle = $derived(data.animeTitle.replace(/\.+$/, ''));
</script>

<Seo
  title={`${data.animeTitle} — Characters & Voice Actors`}
  description={`The ${bloc.characterCount} of ${descTitle}, with the voice actors behind them.`}
  image={data.animeImage}
/>

<StructuredData schemas={[breadcrumbs]} />

<div class="cast-page">
  <TitleSubpageHero
    anime={data.anime}
    title={bloc.title}
    titleJp={bloc.titleJp}
    kicker="Characters"
    count={bloc.characterCount}
    backHref={bloc.backHref}
  />

  {#if bloc.hasError}
    <p class="error">Couldn't load the cast right now. Try again in a moment.</p>
  {:else if bloc.isEmpty}
    <EmptyState size="compact" message="No character data available." />
  {:else}
    <!-- Links, not toggles: each filter is its own page of results, answered
         by the server, so it works before hydration and without a script. -->
    <div class="filters" data-sveltekit-noscroll>
      <ChipGroup
        items={bloc.filters.map((f) => ({ value: f.value, label: f.label, href: bloc.filterHref(f.value) }))}
        select="none"
        isSelected={(value) => value === bloc.filter}
        variant="pill"
        ariaLabel="Filter characters by role"
      />
    </div>

    {#if bloc.isFilteredOut}
      <div class="empty">
        <strong>No {bloc.label(bloc.filter).toLowerCase()} characters</strong>
        <a class="reset" href={bloc.filterHref('all')}>Show the whole cast</a>
      </div>
    {:else}
      <span class="resultline">
        Showing {bloc.firstShown}–{bloc.lastShown} of {bloc.total.toLocaleString('en-US')}{#if bloc.filter !== 'all'} · {bloc.label(bloc.filter)}{/if}
      </span>

      <div class="cast-grid">
        {#each bloc.entries as entry, idx (entry.character.id ?? entry.character.name ?? idx)}
          <CharacterCard {entry} index={idx} />
        {/each}
      </div>

      {#if bloc.pageCount > 1}
        <!-- Pagination is zero-based; the URL and the reader count from one. -->
        <Pagination
          page={bloc.current - 1}
          totalPages={bloc.pageCount}
          label="Cast pages"
          hrefFor={(p) => bloc.pageHref(p + 1)}
          onPageChange={(p) => goto(bloc.pageHref(p + 1))}
        />
      {/if}
    {/if}
  {/if}
</div>

<style>
  /* The same column and padding as the news page and the show page. */
  .cast-page {
    max-width: 1440px;
    margin: 0 auto;
    padding: calc(var(--weeb-nav-height, 60px) + 28px) var(--weeb-section-px, 48px) 72px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .filters { display: flex; min-width: 0; }

  .resultline {
    font-family: var(--weeb-font-mono);
    font-size: 12px;
    color: var(--weeb-fg-muted);
  }

  .cast-grid {
    display: grid;
    /* An opened card grows on its own; its neighbours keep their height. */
    align-items: start;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 12px;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 34px 16px;
    text-align: center;
    border: 1px dashed var(--weeb-border);
    border-radius: var(--weeb-radius);
  }
  .empty strong { font-size: 14px; font-weight: 600; }
  .reset {
    font-size: 12.5px;
    color: var(--weeb-accent-text);
    border: 1px solid color-mix(in oklch, var(--weeb-accent) 45%, transparent);
    border-radius: var(--weeb-pill-radius);
    padding: var(--weeb-pill-padding-y) var(--weeb-pill-padding-x);
    text-decoration: none;
  }
  .reset:hover { color: var(--weeb-accent-hover); }

  .error { margin: 0; font-size: 14px; color: var(--weeb-fg-secondary); }

  @media (max-width: 1200px) {
    .cast-grid { grid-template-columns: repeat(3, 1fr); }
  }
  @media (max-width: 1024px) {
    .cast-page { padding-left: 24px; padding-right: 24px; }
  }
  @media (max-width: 768px) {
    .cast-grid { grid-template-columns: repeat(2, 1fr); gap: 8px; }
  }
  @media (max-width: 480px) {
    .cast-page { padding-left: 16px; padding-right: 16px; }
    .cast-grid { grid-template-columns: 1fr; }
    /* Chips scroll rather than wrap into a tall block. */
    .filters { overflow-x: auto; padding-bottom: 3px; }
    .filters :global(.chipgroup) { flex-wrap: nowrap; }
    .filters :global(.cg-item) { flex: none; }
  }
</style>
