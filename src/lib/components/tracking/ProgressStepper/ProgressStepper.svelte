<script lang="ts">
  /**
   * How far through a title the viewer is: a count against a total, two
   * steppers, a typed field and a bar.
   *
   * Presentational, and shared: chapters on a work page, episodes on an anime
   * page. Each page's bloc owns the write and the clamping; this only draws the
   * number and reports what the viewer asked for.
   */
  let {
    /** "Chapters read", "Episodes watched" -- the heading and the field's name. */
    label,
    /** "chapter", "episode" -- names the step buttons. */
    unit,
    value = 0,
    /** The total, or null when the source never recorded one. */
    max = null,
    busy = false,
    /** False when there is nothing to step: the controls are inert. */
    enabled = true,
    onStep,
    /** A typed count. Omit it and the field is read-only. */
    onSet = undefined,
  }: {
    label: string;
    unit: string;
    value?: number;
    max?: number | null;
    busy?: boolean;
    enabled?: boolean;
    onStep: (delta: number) => void;
    onSet?: (raw: string) => void;
  } = $props();

  const total = $derived(max && max > 0 ? max : null);
  const percent = $derived(total ? Math.min(100, Math.round((value / total) * 100)) : 0);
  const inert = $derived(!enabled || busy);
</script>

<div class="progress-stepper">
  <div class="ps-head">
    <span class="ps-label">{label}</span>
    <span class="ps-count">
      <span class="num">{value}</span>{#if total}<span class="ps-sep">/</span><span class="num ps-total">{total}</span>{/if}
    </span>
  </div>

  <div class="ps-controls">
    <button
      type="button"
      class="ps-step"
      aria-label="One {unit} fewer"
      disabled={inert || value <= 0}
      onclick={() => onStep(-1)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10" /></svg>
    </button>

    <input
      class="ps-input num"
      type="number"
      inputmode="numeric"
      min="0"
      max={total ?? undefined}
      aria-label={label}
      {value}
      disabled={inert}
      readonly={!onSet}
      onchange={(event) => onSet?.(event.currentTarget.value)}
    />

    <button
      type="button"
      class="ps-step"
      aria-label="One {unit} more"
      disabled={inert || (total !== null && value >= total)}
      onclick={() => onStep(1)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 5v10M5 10h10" /></svg>
    </button>
  </div>

  {#if total}
    <div class="ps-bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={total}>
      <div class="ps-fill" style="--p: {percent / 100}"></div>
    </div>
  {/if}
</div>

<style>
  .progress-stepper {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .ps-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }

  .ps-label {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--weeb-fg-secondary);
  }

  /* Every figure in mono, per the numeral rule. */
  .ps-count {
    display: inline-flex;
    align-items: baseline;
    gap: 4px;
  }
  .num {
    font-family: var(--weeb-font-mono, monospace);
    font-variant-numeric: tabular-nums;
  }
  .ps-count .num {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--weeb-fg);
  }
  .ps-sep,
  .ps-total {
    color: var(--weeb-fg-muted);
  }

  .ps-controls {
    display: flex;
    align-items: stretch;
    gap: 6px;
  }

  .ps-step {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius);
    background: var(--weeb-surface);
    color: var(--weeb-fg);
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
  }
  .ps-step svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .ps-step:hover:not(:disabled) {
    background: var(--weeb-surface-hover);
    border-color: var(--weeb-accent);
    color: var(--weeb-accent-text);
  }
  .ps-step:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .ps-input {
    flex: 1;
    min-width: 0;
    height: 34px;
    padding: 0 10px;
    text-align: center;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--weeb-fg);
    background: var(--weeb-surface);
    border: 1px solid var(--weeb-border);
    border-radius: var(--weeb-radius);
    outline: none;
    transition: border-color 0.15s;
  }
  .ps-input:focus {
    border-color: var(--weeb-accent);
  }
  /* The spinners fight the custom steppers; drop them. */
  .ps-input::-webkit-outer-spin-button,
  .ps-input::-webkit-inner-spin-button {
    appearance: none;
    margin: 0;
  }
  .ps-input {
    -moz-appearance: textfield;
    appearance: textfield;
  }

  .ps-bar {
    height: 4px;
    border-radius: 999px;
    background: var(--weeb-surface-hover);
    overflow: hidden;
  }
  .ps-fill {
    height: 100%;
    width: 100%;
    border-radius: inherit;
    background: var(--weeb-accent);
    transform-origin: left center;
    transform: scaleX(var(--p, 0));
    transition: transform 0.2s ease;
  }
</style>
