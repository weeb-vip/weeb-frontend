import type { ProgressView } from '$lib/components/show/ShowContent.rules';

export type { ProgressView };

/** "4 / 24", or the count alone when the show never said how long it is. */
export function countLabel(watched: number, total: number | null): string {
  return total ? `${watched} / ${total}` : String(watched);
}

/** How far the thin bar under the control runs, 0-100. Zero without a total. */
export function progressPercent(watched: number, total: number | null): number {
  if (!total || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((watched / total) * 100)));
}

/** What is being counted: episodes of an anime, chapters of a work. */
export type ProgressUnit = 'episode' | 'chapter';

const WORDS: Record<ProgressUnit, { short: string; done: string; group: string }> = {
  episode: { short: 'ep', done: 'watched', group: 'Episodes watched' },
  chapter: { short: 'ch', done: 'read', group: 'Chapters read' },
};

/** The one button's label, or null when there is nothing to log. */
export function logLabel(view: ProgressView, next: number, unit: ProgressUnit = 'episode'): string | null {
  const { short, done } = WORDS[unit];
  if (view === 'start') return `${done === 'read' ? 'Read' : 'Watched'} ${short} ${next}`;
  if (view === 'log') return `${short[0].toUpperCase()}${short.slice(1)} ${next} ${done}`;
  return null;
}

/** "All watched" / "All read". */
export function doneLabel(unit: ProgressUnit = 'episode'): string {
  return `All ${WORDS[unit].done}`;
}

/** The group's accessible name, and the noun in the count link's label. */
export function groupLabel(unit: ProgressUnit = 'episode'): string {
  return WORDS[unit].group;
}

/**
 * What a caught-up viewer is waiting for: "Ep 11 in 2d 4h", or just the
 * episode when the countdown is not known yet. The schedule's own words for
 * "on now" and "just aired" stand as they are.
 */
export function waitLabel(nextAiring: number | null, countdown: string): string {
  const episode = nextAiring ? `Ep ${nextAiring}` : 'Next episode';
  if (!countdown) return `${episode} soon`;
  if (/airing now|just aired/i.test(countdown)) return `${episode} · ${countdown.toLowerCase()}`;
  return `${episode} in ${countdown}`;
}

/** The undo button's accessible name: the last one logged comes back off. */
export function undoLabel(watched: number, unit: ProgressUnit = 'episode'): string {
  return unit === 'chapter' ? `Mark ch ${watched} unread` : `Mark ep ${watched} unwatched`;
}
