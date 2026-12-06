<script lang="ts">
  import Skeleton from '$lib/components/primitives/Skeleton';

  /**
   * What the show page looks like before its data arrives.
   *
   * It used to draw the page that came BEFORE the ShowContent split: a centred
   * `bg-black/50 backdrop-blur` card floating over a 600px hero, a red status
   * pill, a left sidebar of "Titles / Production / Information" rows and a
   * tabbed panel of episode rows. None of that has existed since the page
   * became a hero over a stack of ShowSections, so the loading
   * state was a picture of a different page -- and the shape jumped the moment
   * the real one painted. It also ran an `animate-shimmer` keyframe with a
   * `via-white/40` sweep that nothing else in the app uses.
   *
   * This is the current stack, drawn from `Skeleton` like every other
   * placeholder: TitleHero's band, cover, name, pitch and context card, the
   * sticky section nav, then the section column. `PosterCardSkeleton` is the model -- correct shape,
   * composed from the one primitive.
   *
   * Presentational -- no bloc.
   */

  /** The synopsis, news, episodes and characters sections, in that order. */
  const SECTIONS = [
    { heading: 'w-28', body: 'paragraph' as const },
    { heading: 'w-16', body: 'rows' as const },
    { heading: 'w-24', body: 'rows' as const },
    { heading: 'w-44', body: 'grid' as const },
  ];
</script>

<div class="skeleton-root" aria-busy="true" aria-label="Loading show">
  <!-- Hero: TitleHero's shape -- the band of art behind the top, the cover,
       the name, the pitch with its action, and the context card. -->
  <div class="skeleton-hero">
    <div class="skeleton-hero-art"></div>
    <div class="skeleton-hero-grid">
      <Skeleton className="skeleton-poster bg-weeb-surface-hover" radius="lg" />
      <div class="skeleton-name">
        <Skeleton className="h-3 w-24 bg-weeb-surface-hover" radius="sm" />
        <Skeleton className="h-10 w-3/4 mt-3 bg-weeb-surface-hover" radius="sm" />
        <Skeleton className="h-4 w-1/3 mt-3 bg-weeb-surface-hover" radius="sm" />
      </div>
      <div class="skeleton-pitch">
        <div class="skeleton-chips">
          {#each ['w-14', 'w-12', 'w-40'] as width}
            <Skeleton className="h-7 {width} bg-weeb-surface-hover" radius="full" />
          {/each}
        </div>
        <div class="skeleton-chips">
          {#each ['w-16', 'w-20', 'w-20', 'w-24'] as width}
            <Skeleton className="h-7 {width} bg-weeb-surface-hover" radius="full" />
          {/each}
        </div>
        <div class="skeleton-stack">
          <Skeleton className="h-3.5 w-full bg-weeb-surface-hover" radius="sm" />
          <Skeleton className="h-3.5 w-full bg-weeb-surface-hover" radius="sm" />
          <Skeleton className="h-3.5 w-2/3 bg-weeb-surface-hover" radius="sm" />
        </div>
        <Skeleton className="skeleton-action bg-weeb-surface-hover" radius="md" />
      </div>
      <div class="skeleton-card weeb-panel">
        <Skeleton className="h-3 w-24 bg-weeb-surface-hover" radius="sm" />
        <Skeleton className="h-7 w-3/4 bg-weeb-surface-hover" radius="sm" />
        <Skeleton className="h-11 w-full bg-weeb-surface-hover" radius="md" />
      </div>
    </div>
  </div>

  <!-- The sticky section nav. -->
  <div class="skeleton-nav">
    <div class="skeleton-nav-inner">
      {#each ['w-20', 'w-14', 'w-20', 'w-32', 'w-24'] as width}
        <Skeleton className="h-4 {width}" radius="sm" />
      {/each}
    </div>
  </div>

  <!-- The section column: a ruled heading over each block. -->
  <div class="skeleton-main">
    {#each SECTIONS as section}
      <section class="skeleton-section">
        <div class="skeleton-heading">
          <Skeleton className="h-5 {section.heading}" radius="sm" />
          <span class="skeleton-rule"></span>
        </div>

        {#if section.body === 'paragraph'}
          <div class="skeleton-stack">
            <Skeleton className="h-3.5 w-full" radius="sm" />
            <Skeleton className="h-3.5 w-full" radius="sm" />
            <Skeleton className="h-3.5 w-11/12" radius="sm" />
            <Skeleton className="h-3.5 w-2/3" radius="sm" />
          </div>
        {:else if section.body === 'rows'}
          <div class="skeleton-stack">
            {#each Array(3) as _}
              <div class="skeleton-row">
                <Skeleton className="h-10 w-10 bg-weeb-surface-hover" radius="md" />
                <div class="skeleton-row-text">
                  <Skeleton className="h-3.5 w-2/5 bg-weeb-surface-hover" radius="sm" />
                  <Skeleton className="h-3 w-3/5 mt-2 bg-weeb-surface-hover" radius="sm" />
                </div>
                <Skeleton className="h-3 w-16 bg-weeb-surface-hover" radius="sm" />
              </div>
            {/each}
          </div>
        {:else}
          <div class="skeleton-grid">
            {#each Array(6) as _}
              <div class="skeleton-row">
                <Skeleton className="h-12 w-12 bg-weeb-surface-hover" radius="md" />
                <div class="skeleton-row-text">
                  <Skeleton className="h-3.5 w-3/5 bg-weeb-surface-hover" radius="sm" />
                  <Skeleton className="h-3 w-2/5 mt-2 bg-weeb-surface-hover" radius="sm" />
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </section>
    {/each}
  </div>
</div>

<style>
  .skeleton-root {
    min-height: 100vh;
    background: var(--weeb-bg);
    position: relative;
  }

  /* The hero is full-bleed and runs under the nav, exactly as ShowHero does. */
  /* Mirrors TitleHero: the same band, padding and grid, so nothing moves
     when the real page paints. */
  .skeleton-hero {
    position: relative;
    margin-top: calc(-1 * var(--weeb-nav-height, 60px));
    padding: calc(var(--weeb-nav-height, 60px) + 160px) var(--weeb-section-px, 32px) 32px;
  }
  /* The art band ends just under the title block, as in TitleHero. */
  .skeleton-hero-art {
    position: absolute;
    inset: 0 0 auto 0;
    height: calc(var(--weeb-nav-height, 60px) + 300px);
    background: linear-gradient(to bottom, var(--weeb-bg-elevated) 85%, var(--weeb-bg));
  }
  .skeleton-hero-grid {
    position: relative;
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr) 340px;
    grid-template-areas:
      'cover name  card'
      'cover pitch card';
    grid-template-rows: 1fr auto;
    column-gap: 36px;
    row-gap: 14px;
    align-items: end;
  }
  .skeleton-hero-grid :global(.skeleton-poster) {
    grid-area: cover;
    width: 100%;
    aspect-ratio: 220 / 312;
  }
  .skeleton-name {
    grid-area: name;
    display: flex;
    flex-direction: column;
  }
  .skeleton-pitch {
    grid-area: pitch;
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-width: 680px;
  }
  .skeleton-pitch :global(.skeleton-action) {
    width: 150px;
    height: 44px;
  }
  .skeleton-card {
    grid-area: card;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px;
  }
  .skeleton-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .skeleton-nav {
    margin-top: 24px;
    border-bottom: 1px solid var(--weeb-border);
  }
  .skeleton-nav-inner {
    width: 100%;
    padding: 0 var(--weeb-section-px);
    display: flex;
    align-items: center;
    gap: 24px;
    height: 48px;
  }

  .skeleton-main {
    width: 100%;
    padding: var(--weeb-section-py) var(--weeb-section-px) 20px;
    display: flex;
    flex-direction: column;
    gap: var(--weeb-section-py);
  }

  /* Matches ShowSection: the heading, then the hairline out to the column edge. */
  .skeleton-heading {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
  }
  .skeleton-rule {
    flex: 1;
    height: 1px;
    background: var(--weeb-border);
  }

  .skeleton-stack {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  /* The card ground the rows load into is --weeb-surface; the blocks inside
     these are surface-hover, one step up, so the placeholder reads as content
     in a card rather than as an empty card. */
  .skeleton-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px;
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius);
    background: var(--weeb-surface);
  }
  .skeleton-row-text {
    flex: 1;
    min-width: 0;
  }
  .skeleton-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 12px;
  }

  @media (max-width: 1100px) {
    .skeleton-hero-grid {
      grid-template-columns: 200px minmax(0, 1fr);
      grid-template-areas:
        'cover name'
        'cover pitch'
        'card  card';
      column-gap: 28px;
    }
  }

  @media (max-width: 768px) {
    .skeleton-hero {
      padding: calc(var(--weeb-nav-height, 56px) + 88px) 16px 24px;
    }
    .skeleton-hero-grid {
      grid-template-columns: 104px minmax(0, 1fr);
      grid-template-areas:
        'cover name'
        'pitch pitch'
        'card  card';
      grid-template-rows: auto auto auto;
      column-gap: 14px;
      row-gap: 12px;
    }
    .skeleton-pitch :global(.skeleton-action) {
      width: 100%;
    }
    .skeleton-card {
      padding: 14px;
    }
    .skeleton-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
