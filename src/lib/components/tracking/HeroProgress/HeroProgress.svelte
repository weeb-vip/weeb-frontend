<script lang="ts">
  /**
   * Progress in the hero's action row: where the viewer is and the one thing
   * to do next, beside the status button. It replaced the "Your progress" card
   * -- a stepper and a score box that looked the same for every status. Here
   * the control changes with the status instead: the first episode for a show
   * you plan to watch, the next one in the middle, the countdown when you have
   * caught up with an airing show, and the count alone when you are done.
   *
   * Presentational. The page's bloc decides the view, which episode is next,
   * and what logging it writes. A page with an episode list fixes mistakes
   * there; one without (a manga's chapters) passes `onUndo`, and a minus
   * button before the count takes the last one back off.
   */
  import Select from '$lib/components/primitives/Select';
  import { SCORE_OPTIONS } from '$lib/utils/score-options';
  import {
    countLabel,
    doneLabel,
    groupLabel,
    logLabel,
    progressPercent,
    undoLabel,
    waitLabel,
    type ProgressUnit,
    type ProgressView,
  } from './HeroProgress.logic';

  let {
    view,
    /** Episodes of an anime, or chapters of a manga or light novel. */
    unit = 'episode',
    watched = 0,
    total = null,
    /** The episode the button logs: the first one not yet ticked. */
    next = 1,
    /** The number of the next episode to air, when the show is airing. */
    nextAiring = null,
    countdown = '',
    score = '',
    busy = false,
    /** Where "4 / 24" goes: the episode list, to see and fix the ticks. */
    episodesHref = null,
    onLog,
    /** Take the last logged one back off. Omit where a list does that job. */
    onUndo = null,
    onScore,
  }: {
    view: ProgressView;
    unit?: ProgressUnit;
    watched?: number;
    total?: number | null;
    next?: number;
    nextAiring?: number | null;
    countdown?: string;
    score?: number | '';
    busy?: boolean;
    episodesHref?: string | null;
    onLog: () => void;
    onUndo?: (() => void) | null;
    onScore: (raw: string) => void;
  } = $props();

  const action = $derived(logLabel(view, next, unit));
  const percent = $derived(progressPercent(watched, total));
  const count = $derived(countLabel(watched, total));

  /** Scores only: "★ Rate" is the trigger's empty state, not a choice to tick. */
  const SCORES = SCORE_OPTIONS.filter((option) => option.value !== '').map((option) => ({
    ...option,
    label: `★ ${option.label}`,
  }));
</script>

{#if view !== 'none'}
  <div class="hp">
    {#if view === 'start'}
      <button type="button" class="hp-solo" disabled={busy} onclick={onLog}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
        {action}
      </button>
    {:else}
      <div class="hp-track">
        <div class="hp-group" role="group" aria-label={groupLabel(unit)}>
          {#if onUndo && watched > 0}
            <button type="button" class="hp-undo" disabled={busy} onclick={onUndo} aria-label={undoLabel(watched, unit)} title={undoLabel(watched, unit)}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9" /></svg>
            </button>
          {/if}
          {#if episodesHref}
            <a class="hp-count" href={episodesHref} aria-label="{watched} of {total ?? 'unknown'} {groupLabel(unit).toLowerCase()}{episodesHref.startsWith('#') ? ', see the list' : ''}">{count}</a>
          {:else}
            <span class="hp-count">{count}</span>
          {/if}
          {#if view === 'log'}
            <button type="button" class="hp-log" disabled={busy} onclick={onLog}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
              {action}
            </button>
          {:else if view === 'caught-up'}
            <span class="hp-wait">
              <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.4" /></svg>
              {waitLabel(nextAiring, countdown)}
            </span>
          {:else}
            <span class="hp-wait hp-done">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
              {doneLabel(unit)}
            </span>
          {/if}
        </div>
        {#if total}
          <div class="hp-bar" aria-hidden="true"><div class="hp-fill" style="width: {percent}%"></div></div>
        {/if}
      </div>
    {/if}

    <div class="hp-score">
      <Select
        ariaLabel="Your score"
        placeholder="★ Rate"
        value={score}
        variant="field"
        options={SCORES}
        disabled={busy}
        onChange={(detail) => onScore(String(detail.value))}
      />
    </div>
  </div>
{/if}

<style>
  .hp {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    flex-wrap: wrap;
  }

  .hp-track {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .hp-group {
    display: flex;
    align-items: center;
    height: 44px;
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius);
    background: color-mix(in oklch, var(--weeb-bg) 70%, transparent);
    overflow: hidden;
  }

  .hp-count {
    padding: 0 14px;
    height: 100%;
    display: flex;
    align-items: center;
    font-family: var(--weeb-font-mono);
    font-size: 14px;
    font-weight: 600;
    color: var(--weeb-fg);
    text-decoration: none;
    white-space: nowrap;
  }
  a.hp-count:hover,
  a.hp-count:focus-visible {
    background: var(--weeb-surface-hover);
  }

  .hp-undo {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 100%;
    border: 0;
    border-right: 1px solid var(--weeb-border);
    background: transparent;
    color: var(--weeb-fg-secondary);
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }
  .hp-undo:hover:not(:disabled),
  .hp-undo:focus-visible {
    background: var(--weeb-surface-hover);
    color: var(--weeb-fg);
  }
  .hp-undo:disabled {
    opacity: 0.6;
    cursor: progress;
  }

  .hp-log,
  .hp-wait,
  .hp-solo {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 100%;
    padding: 0 16px;
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
  }
  .hp-log,
  .hp-wait {
    border: 0;
    border-left: 1px solid var(--weeb-border);
    background: transparent;
    color: var(--weeb-fg);
  }
  .hp-wait {
    font-weight: 500;
    color: var(--weeb-fg-secondary);
  }
  .hp-done {
    color: var(--weeb-green);
  }
  .hp-solo {
    height: 44px;
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius);
    background: color-mix(in oklch, var(--weeb-bg) 70%, transparent);
    color: var(--weeb-fg);
  }
  .hp-log,
  .hp-solo {
    cursor: pointer;
    transition: background 0.15s;
  }
  .hp-log:hover:not(:disabled),
  .hp-solo:hover:not(:disabled) {
    background: var(--weeb-surface-hover);
  }
  .hp-log:disabled,
  .hp-solo:disabled {
    opacity: 0.6;
    cursor: progress;
  }

  svg {
    width: 16px;
    height: 16px;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .hp-bar {
    height: 3px;
    border-radius: 2px;
    background: var(--weeb-border);
    overflow: hidden;
  }
  .hp-fill {
    height: 100%;
    background: var(--weeb-accent);
    transition: width 0.3s ease;
  }

  /* The field variant, sized and bordered like the status button and the
     progress group beside it, so the row reads as one set of controls. */
  .hp-score :global(.wv-select-trigger) {
    width: auto;
    height: 44px;
    border-width: 1px;
    background: color-mix(in oklch, var(--weeb-bg) 70%, transparent);
    font-weight: 600;
  }

  @media (max-width: 768px) {
    .hp {
      width: 100%;
    }
    .hp-track,
    .hp-solo {
      flex: 1 1 auto;
    }
    .hp-group .hp-log,
    .hp-group .hp-wait {
      flex: 1;
      justify-content: center;
    }
  }
</style>
