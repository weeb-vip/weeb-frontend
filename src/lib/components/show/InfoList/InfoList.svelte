<script lang="ts">
  /**
   * A title's reference facts as a label/value list: who made it, from what,
   * when, and what else it is called. Shared by the anime and the work pages,
   * which build their own rows -- a row with no value is left out by the
   * caller, never drawn blank, because "Licensors: --" asserts we looked and
   * there were none.
   *
   * Presentational -- no bloc.
   */
  import type { InfoRow } from './InfoList.logic';

  let { rows }: { rows: InfoRow[] } = $props();
</script>

<dl class="info-list">
  {#each rows as row (row.label)}
    <div class="info-item">
      <dt class="info-label">{row.label}</dt>
      <dd class="info-value">
        {#if row.href}
          <a class="info-link" href={row.href} title={row.title || undefined}>{row.value}</a>
        {:else if row.lang}
          <span lang={row.lang}>{row.value}</span>
        {:else}
          {row.value}
        {/if}
      </dd>
    </div>
  {/each}
</dl>

<style>
  /* Rules between rows and none around the list: it is a column of the page,
     not a card on it, so it lines up with the synopsis beside it. */
  .info-list {
    margin: 0;
    border-bottom: 1px solid var(--weeb-border);
  }

  /* A fixed label column so the values start on one line down the list; the
     values wrap, since a long synonym list is still worth reading whole. */
  .info-item {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 16px;
    padding: 10px 0;
    border-top: 1px solid var(--weeb-border);
  }

  .info-label {
    font-size: 13px;
    color: var(--weeb-fg-muted);
  }

  .info-value {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--weeb-fg-secondary);
    overflow-wrap: anywhere;
  }

  /* Underlined at rest: colour alone would not tell a reader that this one
     value in a list of plain ones goes somewhere. */
  .info-link {
    color: var(--weeb-accent-text);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-decoration-color: color-mix(in oklch, var(--weeb-accent-text) 45%, transparent);
    text-underline-offset: 3px;
    transition: text-decoration-color 0.15s ease, color 0.15s ease;
  }
  .info-link:hover,
  .info-link:focus-visible {
    color: var(--weeb-fg);
    text-decoration-color: currentColor;
  }
</style>
