<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ContextStat } from './TitleContextCard.logic';

  /**
   * The card beside the title: what to do next, which depends on the title's
   * state. Start watching (episodes, runtime, time to finish), publishing
   * status, or -- once it is on your list -- your own progress. One card whose
   * contents change, not one component per state, so the anime and the manga
   * page put the same object in the same place.
   *
   * Presentational -- no bloc. Controls arrive as children.
   */
  let {
    /** The small mono heading, and the region's name. */
    label,
    /** A large line under the heading -- "Ongoing", "Watching". */
    headline = '',
    /** A status dot before the headline, in this colour. */
    dot = null,
    stats = [],
    /** One muted line of context under the figures. */
    note = '',
    children = undefined,
  }: {
    label: string;
    headline?: string;
    dot?: string | null;
    stats?: ContextStat[];
    note?: string;
    children?: Snippet;
  } = $props();
</script>

<aside class="context-card weeb-panel" aria-label={label}>
  <p class="cc-label">{label}</p>

  {#if headline}
    <p class="cc-headline">
      {#if dot}<span class="cc-dot" style="background: {dot}" aria-hidden="true"></span>{/if}
      {headline}
    </p>
  {/if}

  {#if stats.length > 0}
    <dl class="cc-stats">
      {#each stats as stat (stat.label)}
        <div class="cc-stat">
          <dt>{stat.label}</dt>
          <dd class="num">{stat.value}</dd>
        </div>
      {/each}
    </dl>
  {/if}

  {#if note}
    <p class="cc-note">{note}</p>
  {/if}

  {@render children?.()}
</aside>

<style>
  .context-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px;
    min-width: 0;
  }

  .cc-label {
    margin: 0;
    font-family: var(--weeb-font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--weeb-fg-muted);
  }

  .cc-headline {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 22px;
    font-weight: 700;
    color: var(--weeb-fg);
  }
  .cc-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex: none;
  }

  /* Value over label, read in that order: the figure is the point. */
  .cc-stats {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 22px;
  }
  .cc-stat {
    display: flex;
    flex-direction: column-reverse;
  }
  .cc-stat dt {
    font-size: 12px;
    color: var(--weeb-fg-muted);
  }
  .cc-stat dd {
    margin: 0;
    font-size: 26px;
    font-weight: 700;
    color: var(--weeb-fg);
  }

  .cc-note {
    margin: 0;
    font-size: 13px;
    color: var(--weeb-fg-muted);
  }

  /* A phone gets the compact version: smaller figures, tighter padding. */
  @media (max-width: 768px) {
    .context-card {
      gap: 12px;
      padding: 14px;
    }
    .cc-stats {
      gap: 18px;
    }
    .cc-stat dd {
      font-size: 17px;
    }
    .cc-headline {
      font-size: 18px;
    }
  }
</style>
