/** What the bar is doing: hidden, creeping forward, or running out to the end. */
export type ProgressPhase = 'idle' | 'loading' | 'finishing';

/** The timer functions, so tests can drive the clock. */
export interface TimerPort {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
}

export interface NavigationProgressDeps {
  /** How long a navigation must take before the bar appears at all. */
  delayMs?: number;
  /** How long the run-out to 100% and the fade take once the page arrives. */
  finishMs?: number;
  timers?: TimerPort;
}

const realTimers: TimerPort = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * The page-loading bar's timing.
 *
 * It appears only once a navigation has taken longer than `delayMs`. A
 * preloaded page, or one served from cache, arrives before then and shows
 * nothing -- a bar that flashes on every click reads as the site being slow
 * when it is not. Once it has appeared it always finishes properly, running to
 * the end before it fades, so the reader sees the load complete rather than a
 * bar that vanishes partway.
 */
export class NavigationProgressBloc {
  #phase = $state<ProgressPhase>('idle');
  readonly #delayMs: number;
  readonly #finishMs: number;
  readonly #timers: TimerPort;
  #pending: unknown = null;

  constructor({ delayMs = 150, finishMs = 300, timers = realTimers }: NavigationProgressDeps = {}) {
    this.#delayMs = delayMs;
    this.#finishMs = finishMs;
    this.#timers = timers;
  }

  get phase(): ProgressPhase {
    return this.#phase;
  }

  get visible(): boolean {
    return this.#phase !== 'idle';
  }

  /** A navigation began. */
  start(): void {
    if (this.#phase === 'loading') return;
    this.#cancel();
    this.#pending = this.#timers.set(() => {
      this.#pending = null;
      this.#phase = 'loading';
    }, this.#delayMs);
  }

  /** The navigation ended -- arrived, failed or was cancelled. */
  finish(): void {
    this.#cancel();
    // Never shown: the page beat the delay, so there is nothing to run out.
    if (this.#phase === 'idle') return;
    this.#phase = 'finishing';
    this.#pending = this.#timers.set(() => {
      this.#pending = null;
      this.#phase = 'idle';
    }, this.#finishMs);
  }

  /** Follow a navigating flag: true starts, false finishes. */
  follow(navigating: boolean): void {
    if (navigating) this.start();
    else this.finish();
  }

  destroy(): void {
    this.#cancel();
  }

  #cancel(): void {
    if (this.#pending !== null) {
      this.#timers.clear(this.#pending);
      this.#pending = null;
    }
  }
}
