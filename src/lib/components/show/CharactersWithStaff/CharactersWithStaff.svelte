<script lang="ts">
  import Button from '$lib/components/primitives/Button';
  import Skeleton from '$lib/components/primitives/Skeleton';
  import EmptyState from '$lib/components/primitives/EmptyState';
  import ErrorBanner from '$lib/components/primitives/ErrorBanner';
  import ChipGroup from '$lib/components/primitives/ChipGroup';
  import CharacterCard from '$lib/components/show/CharacterCard';
  import { nearViewport } from '$lib/actions/nearViewport';
  import { CharactersWithStaffBloc } from './CharactersWithStaff.bloc.svelte';

  /**
   * The first page of a show's cast, with the voice actors behind it. The
   * whole cast lives at `castHref`, server-rendered and paged.
   *
   * A view over the bloc: it decides what is on screen, this renders it.
   */
  let {
    animeId = '',
    /** The full cast page, `/anime/<slug>/characters`. Empty when there is none. */
    castHref = '',
    /** Pass a bloc built on another port to show a work's cast (see the manga page). */
    bloc = new CharactersWithStaffBloc({ source: () => ({ id: animeId, castHref }) }),
  }: {
    animeId?: string;
    castHref?: string;
    bloc?: CharactersWithStaffBloc;
  } = $props();
</script>

<!-- The cast loads when this section comes within a screen of the viewport,
     not with the page: it is below the fold and must not compete with the
     hero. -->
<div use:nearViewport={{ onNear: () => bloc.request() }}>
{#if bloc.isLoading}
  <!-- Without a script nothing would ever replace the skeleton, so it is
       hidden and the server-rendered cast page offered in its place. The
       <style> is unscoped on purpose: it has to reach the skeleton's class. -->
  <noscript>
    <style>.chars-loading { display: none !important; }</style>
    {#if bloc.hasCastPage}
      <p class="chars-noscript"><a href={bloc.allHref}>See the full cast</a></p>
    {/if}
  </noscript>
  <!-- The cast's shape while it loads: the filter row and a grid of cards,
       so the section holds its place and nothing below it jumps. -->
  <div class="chars-root chars-loading" aria-busy="true" aria-label="Loading characters">
    <div class="chars-skeleton-filters">
      {#each ['w-12', 'w-14', 'w-24', 'w-16'] as width}
        <Skeleton className="h-8 {width}" radius="full" />
      {/each}
    </div>
    <div class="chars-grid">
      {#each Array(12) as _, i (i)}
        <div class="char-skeleton-card">
          <Skeleton className="char-skeleton-portrait" radius="md" />
          <div class="char-skeleton-lines">
            <Skeleton className="h-3.5 w-3/4" radius="sm" />
            <Skeleton className="h-3 w-1/3 mt-2" radius="sm" />
            <Skeleton className="h-3 w-1/2 mt-2" radius="sm" />
          </div>
        </div>
      {/each}
    </div>
  </div>
{:else if bloc.isError}
  <!-- A failed fetch is not an empty cast: the show may well have one, so this
       says what happened and offers the retry rather than asserting there is
       nobody to list. -->
  <ErrorBanner
    message="Couldn't load the cast."
    detail={bloc.errorDetail}
    retrying={bloc.isRetrying}
    onRetry={() => bloc.retry()}
  />
{:else if bloc.isEmpty}
  <EmptyState size="compact" message="No character data available." />
{:else}
  <div class="chars-root">
    <!-- A filter, not tabs: it narrows one grid in place (`mode="toggle"`).
         Each chip is also a link to the cast page in that role, so the row
         works before hydration; hydrated, ChipGroup takes the click and the
         section refetches in place. -->
    <ChipGroup
      items={bloc.filters.map((option) => ({
        value: option.value,
        label: option.label,
        href: bloc.filterHref(option.value),
      }))}
      value={bloc.filter}
      onSelect={(value) => bloc.selectFilter(value)}
      variant="pill"
      mode="toggle"
      activeMarker="current"
      ariaLabel="Filter characters by role"
    />

    <div class="chars-grid" class:switching={bloc.isSwitching} aria-busy={bloc.isSwitching}>
      {#each bloc.entries as entry, idx (entry.character.id ?? entry.character.name ?? idx)}
        <CharacterCard {entry} index={idx} />
      {/each}
    </div>

    {#if bloc.isFilteredOut}
      <EmptyState
        size="compact"
        message="No characters found for this filter."
        action={{ label: 'Show all', onClick: () => bloc.selectFilter('all'), variant: 'ghost' }}
      />
    {:else if bloc.hiddenCount > 0 && bloc.hasCastPage}
      <!-- The rest of a long cast is its own page: server-rendered, paged,
           and linkable, rather than a thousand cards laid out here. -->
      <div class="chars-more">
        <Button color="transparent" size="md" href={bloc.allHref}>
          View all {bloc.total} characters
        </Button>
      </div>
    {:else if bloc.hiddenCount > 0}
      <!-- No cast page to send the rest to (a manga, for now): say how much
           is not shown rather than let the grid pass for the whole cast. -->
      <p class="chars-count">Showing {bloc.entries.length} of {bloc.total} characters</p>
    {/if}
  </div>
{/if}
</div>

<style>
  .chars-more {
    display: flex;
    justify-content: center;
    margin-top: 20px;
  }

  .chars-count {
    margin: 0;
    text-align: center;
    font-size: 14px;
    color: var(--weeb-fg-secondary);
  }

  .chars-skeleton-filters {
    display: flex;
    gap: 8px;
  }
  .chars-loading :global(.char-skeleton-portrait) {
    width: 48px;
    height: 48px;
    flex-shrink: 0;
  }

  .char-skeleton-card {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px;
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius);
    background: var(--weeb-bg-elevated);
  }
  .char-skeleton-lines {
    flex: 1;
    min-width: 0;
  }

  .chars-root {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .chars-grid {
    display: grid;
    /* An opened card grows on its own; its neighbours keep their height. */
    align-items: start;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 12px;
  }

  .chars-grid.switching {
    opacity: 0.55;
    transition: opacity 0.15s;
  }

  /* Without a script the skeleton would wait forever; the noscript block
     below hides it and offers the server-rendered cast page instead. */
  .chars-noscript {
    margin: 0;
    font-size: 14px;
    color: var(--weeb-fg-secondary);
  }
  .chars-noscript a {
    color: var(--weeb-accent-text);
  }

  @media (max-width: 1200px) {
    .chars-grid {
      grid-template-columns: repeat(3, 1fr);
    }
  }
  @media (max-width: 768px) {
    .chars-grid {
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }
  }
  @media (max-width: 480px) {
    .chars-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
