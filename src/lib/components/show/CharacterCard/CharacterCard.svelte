<script lang="ts">
  /**
   * One character and the voice behind them. Shared by the show page's cast
   * section and the full-cast page.
   *
   * A character with several voice actors opens to list them all. That is a
   * native `<details>`, not a button driven by state, so it opens without a
   * script and in the server-rendered cast page exactly as it does hydrated.
   */
  import Chip from '$lib/components/primitives/Chip';
  import SafeImage from '$lib/components/primitives/SafeImage';
  import {
    isLeadRole,
    orderVoiceActors,
    staffHref,
    staffName,
    type CharacterEntry,
  } from './CharacterCard.logic';

  let {
    entry,
    /** Position in its grid; picks one of eight grounds behind a missing portrait. */
    index = 0,
  }: {
    entry: CharacterEntry;
    index?: number;
  } = $props();

  const voiceActors = $derived(orderVoiceActors(entry.staff));
  const primary = $derived(voiceActors[0]);
  const extra = $derived(Math.max(0, voiceActors.length - 1));
  const lead = $derived(isLeadRole(entry.character.role));
</script>

{#snippet face(linkVoice: boolean)}
  <div class="char-portrait char-portrait-{index % 8}">
    <SafeImage
      src={entry.character.id ?? ''}
      path="characters"
      alt={entry.character.name || ''}
      className="char-portrait-img"
    />
  </div>
  <div class="char-info">
    <div class="char-name">{entry.character.name || 'Unknown'}</div>
    <div class="char-role" class:main={lead}>{entry.character.role || 'Character'}</div>
    {#if primary}
      <!-- A link only on a single-voice card: on the others the whole row is a
           <summary>, and a link nested in it is unreachable by keyboard. Every
           name in the opened list links instead. -->
      {#if linkVoice}
        <a class="char-va char-va-link" href={staffHref(primary)}>
          {staffName(primary)}
          {#if primary.language}<span class="char-va-lang">({primary.language})</span>{/if}
        </a>
      {:else}
        <div class="char-va">
          {staffName(primary)}
          {#if primary.language}<span class="char-va-lang">({primary.language})</span>{/if}
        </div>
      {/if}
    {/if}
    {#if extra > 0}
      <div class="char-va-more">
        +{extra} more VA{extra > 1 ? 's' : ''}
        <svg class="expand-icon" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M2.5 4L5 6.5L7.5 4" />
        </svg>
      </div>
    {/if}
  </div>
{/snippet}

{#if extra > 0}
  <details class="char-card">
    <summary class="char-card-main">{@render face(false)}</summary>
    <div class="char-va-list">
      {#each voiceActors as va, i (va.id ?? i)}
        <!-- The credited voice actor is the first one, so it is the one selected. -->
        <Chip size="sm" href={staffHref(va)} selected={i === 0}>
          <span class="va-name">{staffName(va)}</span>
          {#if va.language}<span class="va-lang">{va.language}</span>{/if}
        </Chip>
      {/each}
    </div>
  </details>
{:else}
  <div class="char-card">
    <div class="char-card-main">{@render face(true)}</div>
  </div>
{/if}

<style>
  .char-card {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius);
    background: var(--weeb-bg-elevated);
    transition: border-color 0.15s, background 0.15s;
    overflow: hidden;
  }
  .char-card:hover {
    border-color: var(--weeb-accent);
    background: var(--weeb-surface);
  }

  .char-card-main {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px;
  }
  summary.char-card-main {
    cursor: pointer;
    list-style: none;
  }
  summary.char-card-main::-webkit-details-marker {
    display: none;
  }
  summary.char-card-main:focus-visible {
    outline: 2px solid var(--weeb-accent-hover);
    outline-offset: -2px;
    border-radius: var(--weeb-radius);
  }

  .char-portrait {
    width: 48px;
    height: 48px;
    border-radius: var(--weeb-radius);
    flex-shrink: 0;
    position: relative;
    overflow: hidden;
  }
  .char-portrait :global(.char-portrait-img) {
    width: 48px;
    height: 48px;
    object-fit: cover;
    border-radius: var(--weeb-radius);
  }
  /* Eight grounds behind a missing portrait, so a wall of them is not one flat
     grey: one gradient tinted by a per-index step off the accent. */
  .char-portrait {
    background: linear-gradient(
      135deg,
      color-mix(in oklch, var(--weeb-accent) var(--portrait-tint, 14%), var(--weeb-surface)),
      var(--weeb-bg-elevated)
    );
  }
  .char-portrait-0 { --portrait-tint: 10%; }
  .char-portrait-1 { --portrait-tint: 22%; }
  .char-portrait-2 { --portrait-tint: 6%; }
  .char-portrait-3 { --portrait-tint: 18%; }
  .char-portrait-4 { --portrait-tint: 28%; }
  .char-portrait-5 { --portrait-tint: 4%; }
  .char-portrait-6 { --portrait-tint: 24%; }
  .char-portrait-7 { --portrait-tint: 14%; }

  .char-info {
    min-width: 0;
    flex: 1;
  }

  .char-name {
    font-size: 13px;
    font-weight: 700;
    color: var(--weeb-fg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .char-role {
    font-family: var(--weeb-font-mono);
    font-size: 10px;
    color: var(--weeb-violet);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin-top: 2px;
  }
  .char-role.main {
    color: var(--weeb-accent-text);
  }

  .char-va {
    font-size: 12px;
    color: var(--weeb-fg-muted);
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .char-va-lang {
    font-size: 10px;
    opacity: 0.7;
  }

  /* The voice actor's name is the one link on an otherwise inert card, so it
     looks like one on hover without shouting at rest. */
  .char-va-link {
    display: block;
    text-decoration: none;
    color: var(--weeb-fg-muted);
    transition: color 0.15s;
  }
  .char-va-link:hover,
  .char-va-link:focus-visible {
    color: var(--weeb-accent-text);
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .char-va-more {
    font-size: 11px;
    color: var(--weeb-accent-text);
    margin-top: 3px;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .expand-icon {
    transition: transform 0.2s;
  }
  details[open] .expand-icon {
    transform: rotate(180deg);
  }

  .char-va-list {
    border-top: 1px solid var(--weeb-border);
    padding: 10px 14px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    background: color-mix(in oklch, var(--weeb-bg) 60%, var(--weeb-surface));
  }

  /* Shape, hover and selected state all come from Chip. */
  .va-name {
    font-weight: 500;
  }
  .va-lang {
    font-family: var(--weeb-font-mono);
    font-size: 9px;
    color: var(--weeb-fg-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  @media (max-width: 768px) {
    .char-card-main {
      padding: 10px;
      gap: 10px;
    }
    .char-portrait,
    .char-portrait :global(.char-portrait-img) {
      width: 40px;
      height: 40px;
    }
    .char-name {
      font-size: 12px;
    }
    .char-va {
      font-size: 11px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .char-card,
    .expand-icon {
      transition: none;
    }
  }
</style>
