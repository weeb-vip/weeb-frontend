<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * The story and the facts side by side. The synopsis keeps its reading
   * measure and the width beside it -- empty on any wide screen -- carries the
   * reference list. Below 1024px the facts follow the story, in the same
   * reading order.
   */
  let { main, side }: { main: Snippet; side?: Snippet } = $props();
</script>

<div class="overview" class:overview--single={!side}>
  <div class="overview-main">{@render main()}</div>
  {#if side}
    <div class="overview-side">{@render side()}</div>
  {/if}
</div>

<style>
  /* Capped: past ~1400px the synopsis has hit its measure, and stretching the
     pair only opened a gap between the story and its facts. */
  .overview {
    display: grid;
    max-width: 1400px;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: 56px;
    align-items: start;
  }
  .overview--single {
    grid-template-columns: minmax(0, 1fr);
  }
  .overview-main,
  .overview-side {
    min-width: 0;
  }
  @media (max-width: 1024px) {
    .overview {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--weeb-section-py, 40px);
    }
  }
</style>
