/**
 * The show page's decisions, as plain functions.
 *
 * Everything here used to live as a reactive statement inside
 * `ShowContent.svelte` — which meant none of it could be exercised without
 * mounting 1,778 lines of component. It is a plain `.ts` module rather than a
 * `.svelte.ts` one because none of it needs runes -- keep `.svelte.ts` for what
 * actually holds state. (Under the old ts-jest runner a runes module could not
 * be loaded by a test at all; vitest removes that constraint, but not the
 * reason to keep the arithmetic stateless.)
 *
 * The bloc (`ShowContent.bloc.svelte.ts`) owns the state and the ports; this
 * owns the arithmetic.
 */

export type ShowStatus = 'loading' | 'error' | 'ready';

/** What the page loader handed the component. */
export interface ShowSsrPayload {
  animeData: { anime?: any } | null;
  error: unknown;
}

/** The three fields the details query is read for. */
export interface ShowQuerySnapshot {
  data?: { anime?: any } | null;
  isLoading: boolean;
  isError: boolean;
}

export interface ResolvedShow {
  status: ShowStatus;
  anime: any | null;
}

/**
 * A client refetch that came back without the viewer's row must not blank a row
 * the server render already had: the field is authenticated, and a cold client
 * fetch loses it for a beat. Returns the query's own object untouched when
 * there is nothing to carry over, so the identity stays stable across reads.
 */
export function mergeUserAnime(queryAnime: any, ssrAnime: any): any {
  if (!queryAnime) return queryAnime;
  if (queryAnime.userAnime || !ssrAnime?.userAnime) return queryAnime;
  return { ...queryAnime, userAnime: ssrAnime.userAnime };
}

/**
 * Which of the three states the page is in, and which record it renders.
 *
 * The precedence is the whole point of SSR here: the loader's payload renders
 * on the first frame, the query supersedes it once it answers, and a loader
 * error is recoverable — the client fetch still runs and a successful one
 * clears the error rather than leaving a dead page behind.
 */
export function resolveShow(ssr: ShowSsrPayload, query: ShowQuerySnapshot): ResolvedShow {
  const ssrAnime = ssr.animeData?.anime ?? null;
  const queryAnime = query.data?.anime ?? null;

  if (queryAnime) {
    return { status: 'ready', anime: mergeUserAnime(queryAnime, ssrAnime) };
  }
  if (ssrAnime) {
    return { status: 'ready', anime: ssrAnime };
  }
  if (ssr.error) {
    return { status: 'error', anime: null };
  }
  if (query.isError) {
    return { status: 'error', anime: null };
  }
  // Not started or in flight. A query that has settled with neither an anime
  // nor an error is a 200 with nothing in it, which is a failure to the reader.
  return query.isLoading ? { status: 'loading', anime: null } : { status: 'error', anime: null };
}

// ── Sections ────────────────────────────────────────────────

export const SYNOPSIS = 'synopsis';
export const NEWS = 'news';
export const EPISODES = 'episodes';
export const CHARACTERS = 'characters';

/** One entry of the section nav. Shaped for `ChipGroup`'s `ChipGroupItem`. */
export interface SectionTab {
  value: string;
  label: string;
  count?: number | null;
}

export interface SectionInputs {
  newsEnabled: boolean;
  newsCount: number;
  episodeCount: number;
}

/**
 * Which sections exist for this show, in page order.
 *
 * Synopsis and Characters are unconditional — both render something for every
 * anime, an empty state included. News and Episodes are guarded on having rows,
 * because a tab that scrolls to an empty heading is a promise the page cannot
 * keep. The order here IS the page order; the scroll spy depends on it.
 */
export function sectionTabs({ newsEnabled, newsCount, episodeCount }: SectionInputs): SectionTab[] {
  const tabs: SectionTab[] = [{ value: SYNOPSIS, label: 'Synopsis' }];
  if (newsEnabled && newsCount > 0) tabs.push({ value: NEWS, label: 'News', count: newsCount });
  if (episodeCount > 0) tabs.push({ value: EPISODES, label: 'Episodes', count: episodeCount });
  tabs.push({ value: CHARACTERS, label: 'Characters' });
  return tabs;
}

/** The DOM id a section renders under, so the bloc can find it without a `bind:this`. */
export function sectionElementId(section: string): string {
  return `show-section-${section}`;
}

/**
 * The section the reader is looking at.
 *
 * Checked bottom-up so the lowest section that has crossed the line wins: on
 * the way down, several sections are above the threshold at once and only the
 * last of them is the one filling the viewport. Sections with no element (not
 * rendered for this show) are skipped rather than treated as at the top.
 */
export function activeSection(
  sections: string[],
  topOf: (section: string) => number | null,
  threshold: number,
): string {
  for (let i = sections.length - 1; i >= 0; i--) {
    const top = topOf(sections[i]);
    if (top !== null && top < threshold) return sections[i];
  }
  return sections[0] ?? SYNOPSIS;
}

/**
 * Whether a value is something to wait on.
 *
 * The section jump has to run AFTER the router has finished putting the scroll
 * position back, and the navigate port is allowed to return nothing -- every
 * test stub does. This is the one question the bloc asks of what it got back.
 */
export function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    value != null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as PromiseLike<unknown>).then === 'function'
  );
}

/**
 * Where the page must scroll so a section clears the nav and the sticky stack.
 * Never negative: the first section sits under a hero that starts above the
 * document origin, and a negative target scrolls nowhere in some browsers and
 * to the top in others.
 */
export function sectionScrollTop(
  sectionTop: number,
  scrollY: number,
  navHeight: number,
  stackHeight: number,
): number {
  return Math.max(0, sectionTop + scrollY - navHeight - stackHeight - 8);
}

/**
 * The measured height of everything pinned under the nav, published as
 * `--weeb-sticky-offset` for `scroll-padding-top` in base.scss.
 *
 * Three places used to carry their own idea of this number — CSS said 0,
 * the scroll helper said 72 + 48, and only the scroll handler measured it —
 * which is why a focused element or an anchor landed underneath the bars.
 */
export function stickyStackHeight(
  stickyVisible: boolean,
  stickyHeight: number,
  tabBarHeight: number,
): number {
  return (stickyVisible ? stickyHeight : 0) + tabBarHeight;
}

/**
 * The tab bar's own offset. One pixel back so its top border lands on the
 * sticky header's bottom border instead of doubling it.
 */
export function tabBarTop(stickyVisible: boolean, stickyHeight: number): string {
  const above = stickyVisible ? Math.max(stickyHeight - 1, 0) : 0;
  return `calc(var(--weeb-nav-height, 60px) + ${above}px)`;
}

// ── Tracking ────────────────────────────────────────────────

/**
 * Where a ± step lands. Clamped at both ends, because the stepper is held down
 * and because a show whose episode count is unknown must still not go negative.
 */
export function clampEpisodeCount(current: number, delta: number, max: number | null): number {
  const next = Math.max(0, current + delta);
  return max === null ? next : Math.min(next, max);
}

/** The show's length, or null when neither the count nor a list gives one. */
export function episodeTotal(anime: any): number | null {
  return anime?.episodeCount || anime?.episodes?.length || null;
}

/**
 * A tracking write carries the whole row. A score-only or episodes-only write
 * would blank the status the viewer already set, because the mutation replaces.
 */
export function trackingInput(
  anime: any,
  overrides: { score?: number; episodes?: number; status?: string },
) {
  return {
    animeID: anime?.id,
    status: anime?.userAnime?.status ?? undefined,
    score: anime?.userAnime?.score ?? undefined,
    episodes: anime?.userAnime?.episodes ?? 0,
    ...overrides,
  };
}

/**
 * The status logging progress implies. Watching an episode of something you
 * planned, paused or dropped means you are watching it; watching the last one
 * means you finished it. Anything else -- including a step back -- leaves the
 * status the viewer chose alone. The API does neither, so the page does both,
 * the same way whether the episode was logged in the hero or ticked in the list.
 */
export function progressStatus(status: string | null | undefined, watched: number, total: number | null): string | null {
  if (!status) return status ?? null;
  if (total && watched >= total && status !== 'COMPLETED') return 'COMPLETED';
  if (watched > 0 && (status === 'PLANTOWATCH' || status === 'ONHOLD' || status === 'DROPPED')) {
    return 'WATCHING';
  }
  return status;
}

/** What the hero's progress control offers, by where the viewer is in the show. */
export type ProgressView =
  /** Not on the list: nothing to show. */
  | 'none'
  /** On the list, nothing watched: one button, the first episode. */
  | 'start'
  /** Somewhere in the middle: the count and the next episode. */
  | 'log'
  /** Watched everything that has aired; the next one is still to come. */
  | 'caught-up'
  /** Watched it all. */
  | 'done';

export function progressView({
  tracked,
  watched,
  total,
  nextAiring,
}: {
  tracked: boolean;
  watched: number;
  total: number | null;
  /** The number of the next episode to air, when the show is still airing. */
  nextAiring: number | null;
}): ProgressView {
  if (!tracked) return 'none';
  if (total && watched >= total) return 'done';
  if (nextAiring && watched + 1 >= nextAiring) return 'caught-up';
  if (watched === 0) return 'start';
  return 'log';
}

/**
 * Which episodes are actually ticked.
 *
 * Null until the query has answered, so the list falls back to the aggregate
 * count rather than drawing every episode unwatched for a moment — which would
 * invite a click that un-marks something.
 */
export function watchedNumbersFrom(rows: { episodeNumber: number }[] | null | undefined): Set<number> | null {
  return rows ? new Set(rows.map((row) => row.episodeNumber)) : null;
}

// ── Quick info ──────────────────────────────────────────────

export interface NextChipInputs {
  hasSchedule: boolean;
  live: boolean;
  aired: boolean;
  countdown: string;
  episodeNumber: string;
}

/**
 * The one amber chip in the stats row. Null when there is nothing to say —
 * a finished show gets no chip rather than an empty one.
 */
export function nextEpisodeChip({
  hasSchedule,
  live,
  aired,
  countdown,
  episodeNumber,
}: NextChipInputs): string | null {
  if (!hasSchedule) return null;
  if (live) return 'NOW';
  if (aired) return countdown === 'JUST AIRED' ? 'Just aired' : episodeNumber ? `Ep ${episodeNumber} aired` : null;
  if (countdown && countdown !== 'AIRING NOW' && !countdown.includes('JUST AIRED')) {
    return `Next in ${countdown}`;
  }
  if (episodeNumber) return `Next: Ep ${episodeNumber}`;
  return 'Next soon';
}

/** "Airing now" / "Recently aired" / "Next episode" for the schedule panel. */
export function scheduleLabel(live: boolean, aired: boolean): string {
  return live ? 'Airing now' : aired ? 'Recently aired' : 'Next episode';
}

/**
 * The upcoming/airing/finished chip, from the record's start and end dates.
 *
 * A missing end date alone does not mean airing: announced shows have none
 * either, so a start date still in the future (or no start date at all) is
 * "Upcoming". An end date still in the future is a scheduled finale, so the
 * show is airing until then.
 */
export function airingChip(
  anime: any,
  now: Date = new Date(),
): { label: string; airing: boolean } {
  const at = (v: unknown): number | null => {
    if (!v) return null;
    const t = new Date(String(v)).getTime();
    return Number.isNaN(t) ? null : t;
  };
  const start = at(anime?.startDate);
  const end = at(anime?.endDate);
  const t = now.getTime();

  if (end !== null && end <= t) return { label: 'Finished', airing: false };
  if (start === null || start > t) return { label: 'Upcoming', airing: false };
  return { label: 'Airing', airing: true };
}

/** Studios arrive as an array from some sources and a bare string from others. */
export function firstStudio(studios: unknown): string | null {
  if (Array.isArray(studios)) return studios.length ? String(studios[0]) : null;
  return studios ? String(studios) : null;
}

/** Same shape, joined, for the information grid. */
export function allStudios(studios: unknown): string | null {
  if (Array.isArray(studios)) return studios.length ? studios.join(', ') : null;
  return studios ? String(studios) : null;
}

/**
 * Ordered artwork candidates for the hero and the sticky header.
 *
 * Both are keyed by anime id: `banners/<id>` for the TheTVDB artwork synced by
 * thetvdb-enrichment, `<id>` at the root for the poster. Built through the
 * image-url port so they follow `config.cdn_url` — hardcoding the host meant
 * local and staging read production artwork, which hid the fact that staging
 * had no banners of its own.
 */
export function heroImageSources(animeId: string | null | undefined, imageUrl: (id: string, path?: string) => string): string[] {
  if (!animeId) return [];
  return [imageUrl(animeId, 'banners'), imageUrl(animeId)];
}

/**
 * The licensors row. The API sends either a list or an already-joined string,
 * and a row with nothing in it is absent rather than blank -- "Licensors: --"
 * asserts we looked and there were none.
 */
export function licensorList(licensors: unknown): string | null {
  if (Array.isArray(licensors)) return licensors.join(', ');
  return (licensors as string | null | undefined) ?? null;
}

// ── The title hero ──────────────────────────────────────────

/**
 * One episode's runtime in minutes, from MyAnimeList's prose: "24 min. per
 * ep.", "47 min.", "1 hr. 44 min.", "2 hr.". Null when there is no number to
 * read. Hours count -- the shared parser takes the first number it sees and
 * reads a 104-minute film as one minute.
 */
export function runtimeMinutes(duration: string | null | undefined): number | null {
  if (!duration) return null;
  const hours = /(\d+)\s*h/i.exec(duration);
  const minutes = /(\d+)\s*m/i.exec(duration);
  if (!hours && !minutes) return null;
  const total = (hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0);
  return total > 0 ? total : null;
}

/** "24m", "1h 44m", "2h". */
export function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * Time to finish, rounded the way a person would say it: "~11h" for a series,
 * "~45m" for something shorter than an hour.
 */
export function formatTotalTime(minutes: number): string {
  return minutes < 60 ? `~${minutes}m` : `~${Math.round(minutes / 60)}h`;
}

/**
 * The facts line under the title: format, year, length, studio. Each one a
 * separate item so the line wraps between them, never inside one. Airing or
 * finished is not here: the hero draws it as a chip of its own.
 */
export function heroFacts(anime: any, studio: string | null): string[] {
  if (!anime) return [];
  const year = anime.startDate ? new Date(anime.startDate).getUTCFullYear() : NaN;
  return [
    anime.type || null,
    Number.isFinite(year) && year > 1900 ? String(year) : null,
    ...lengthFacts(anime),
    studio,
  ].filter((fact): fact is string => Boolean(fact));
}

/** "24 min" in a sentence; past the hour, "1h 44m". */
function episodeRuntime(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : formatRuntime(minutes);
}

/**
 * How long it is, for the facts line, as one phrase a person would say:
 * "28 episodes × 24 min (~11h)". Was "28 ep × 24m" and "~11h total" for a
 * series, the runtime alone for a film. These were the "Start watching" card's
 * three figures; the card is gone, and how long a show takes is what someone
 * deciding whether to start it wants next to its year and format.
 */
export function lengthFacts(anime: any): string[] {
  const total = episodeTotal(anime);
  const each = runtimeMinutes(anime?.duration);
  if (total === 1 || (!total && each)) return each ? [formatRuntime(each)] : [];
  if (!total) return [];
  const count = `${total} episodes`;
  if (!each) return [count];
  return [`${count} × ${episodeRuntime(each)} (${formatTotalTime(total * each)})`];
}

/** The series line: what this adapts, when we know it. */
export function heroLinks(anime: any): { label: string; href: string }[] {
  const work = anime?.sourceWork;
  if (!work?.urlSlug) return [];
  const kind = String(work.type || 'manga')
    .toLowerCase()
    .replace(/_/g, ' ');
  return [{ label: `Based on the ${kind} →`, href: `/manga/${work.urlSlug}` }];
}

/**
 * "Start watching": how much there is and how long it takes. A single-episode
 * title (a film) shows its runtime only -- "1 episode, 1h 44m each" says the
 * same thing twice.
 */
export function startStats(anime: any): { value: string; label: string }[] {
  const total = episodeTotal(anime);
  const each = runtimeMinutes(anime?.duration);
  if (total === 1 || (!total && each)) {
    return each ? [{ value: formatRuntime(each), label: 'runtime' }] : [];
  }
  const stats: { value: string; label: string }[] = [];
  if (total) stats.push({ value: String(total), label: 'episodes' });
  if (each) stats.push({ value: formatRuntime(each), label: 'each' });
  if (total && each) stats.push({ value: formatTotalTime(total * each), label: 'to finish' });
  return stats;
}
