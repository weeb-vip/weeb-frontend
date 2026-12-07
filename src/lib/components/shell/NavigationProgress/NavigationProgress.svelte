<script lang="ts">
  import { navigating } from '$app/state';
  import { NavigationProgressBloc } from './NavigationProgress.bloc.svelte';

  /**
   * The page-loading bar: a thin accent line across the top of the window
   * while the next page's data loads.
   *
   * Driven by SvelteKit's own `navigating` state, so it cannot disagree with
   * the router about whether a navigation is in flight. The timing -- when to
   * appear, how to finish -- is the bloc's.
   */
  let {
    /** Overrides SvelteKit's state; for stories and tests. */
    active = undefined,
    bloc = new NavigationProgressBloc(),
  }: {
    active?: boolean;
    bloc?: NavigationProgressBloc;
  } = $props();

  const isNavigating = $derived(active ?? Boolean(navigating.to));

  $effect(() => bloc.follow(isNavigating));
  $effect(() => () => bloc.destroy());
</script>

<div
  class="nav-progress"
  data-phase={bloc.phase}
  role="progressbar"
  aria-label="Loading page"
  aria-hidden={!bloc.visible}
>
  <div class="nav-progress__bar"></div>
</div>

<style>
  .nav-progress {
    position: fixed;
    inset: 0 0 auto 0;
    height: 3px;
    z-index: 10000;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.2s ease;
  }
  .nav-progress[data-phase='loading'],
  .nav-progress[data-phase='finishing'] {
    opacity: 1;
  }
  /* Fades once it has run out to the end. */
  .nav-progress[data-phase='finishing'] {
    opacity: 0;
    transition: opacity 0.2s ease 0.12s;
  }

  .nav-progress__bar {
    height: 100%;
    width: 0;
    background: var(--weeb-accent);
    box-shadow: 0 0 10px color-mix(in oklch, var(--weeb-accent) 70%, transparent);
    border-radius: 0 2px 2px 0;
  }
  /* Creeps toward the end without reaching it: quick at first, then slower,
     so a long load still looks like it is moving. */
  [data-phase='loading'] .nav-progress__bar {
    animation: nav-progress-creep 8s cubic-bezier(0.08, 0.7, 0.2, 1) forwards;
  }
  [data-phase='finishing'] .nav-progress__bar {
    width: 100%;
    transition: width 0.15s ease-out;
  }

  @keyframes nav-progress-creep {
    from {
      width: 0;
    }
    to {
      width: 88%;
    }
  }

  /* No movement: the bar simply appears at a fixed length while loading. */
  @media (prefers-reduced-motion: reduce) {
    [data-phase='loading'] .nav-progress__bar {
      animation: none;
      width: 60%;
    }
    [data-phase='finishing'] .nav-progress__bar {
      transition: none;
    }
  }
</style>
