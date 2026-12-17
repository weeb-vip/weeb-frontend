import {
  createQuery,
  keepPreviousData,
  type QueryClient,
  type QueryObserverResult,
} from '@tanstack/svelte-query';
import { fromStore, toStore } from 'svelte/store';
import { browser } from '$app/environment';
import {
  getCharacterPage,
  CHARACTER_PAGE_SIZE,
  type CharacterRoleFilter,
} from '$lib/services/query-options';
import { createQueryClient, getQueryClient } from '$lib/services/query-client';
import type { CharacterEntry } from '$lib/components/show/CharacterCard';

export type { CharacterEntry, StaffLike } from '$lib/components/show/CharacterCard';
export { orderVoiceActors } from '$lib/components/show/CharacterCard';

/**
 * The browser shares one client; a server render gets its own, so nothing is
 * cached across concurrent requests. Same rule as the root layout.
 */
function defaultQueryClient(): QueryClient {
  return browser ? getQueryClient() : createQueryClient();
}

export type CharacterFilter = 'all' | 'main' | 'supporting' | 'minor';

export const CHARACTER_FILTERS: { value: CharacterFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'main', label: 'Main' },
  { value: 'supporting', label: 'Supporting' },
  { value: 'minor', label: 'Minor' },
];

/** How many cards the show page draws; the rest are on the cast page. */
export const CHARACTER_PAGE = CHARACTER_PAGE_SIZE;

/** A filter as anime-api's `CharacterRole` spells it. */
export function roleParam(filter: CharacterFilter): CharacterRoleFilter {
  return filter.toUpperCase() as CharacterRoleFilter;
}

/** Reads `?role=` leniently: anything unknown is "all", never an error. */
export function parseFilter(value: string | null | undefined): CharacterFilter {
  const lower = (value ?? '').toLowerCase();
  return CHARACTER_FILTERS.some((f) => f.value === lower) ? (lower as CharacterFilter) : 'all';
}

/**
 * The cast page in one filter, page one. `all` is the bare address, so the
 * canonical cast page has exactly one URL.
 */
export function castFilterHref(castHref: string, filter: CharacterFilter): string {
  return filter === 'all' ? castHref : `${castHref}?role=${filter}`;
}

/** One page of the cast, as anime-api answers it. */
export interface CharacterPageResult {
  total: number;
  page: number;
  perPage: number;
  characters: CharacterEntry[];
}

/**
 * Where a page of the cast comes from. Narrowed to "the query options for this
 * title in this role", which is all the bloc uses -- a story hands over a
 * resolved (or never-resolving, or rejecting) promise instead of a client.
 *
 * `id` is whatever the port keys on: an anime's id for the show page
 * (getCharacterPage), a work's slug for the manga page (getWorkCharacterPage,
 * since anime-api has no work-by-id query).
 */
export type CharacterPagePort = (
  id: string,
  role: CharacterRoleFilter,
) => {
  queryKey: readonly unknown[];
  queryFn: () => Promise<CharacterPageResult | null | undefined>;
};

/**
 * What the view knows: which title (as the port keys it), and where its full
 * cast page lives. `castHref` is empty for a title with no cast page -- a
 * manga, today -- and the section then offers no links out.
 */
export type CharactersAccessor = () => { id: string; castHref: string };

export interface CharactersWithStaffDeps {
  source?: CharactersAccessor;
  characters?: CharacterPagePort;
  queryClient?: QueryClient;
}

/**
 * The show page's cast section: the first page of the cast in the chosen
 * role, fetched once the section nears the viewport, with the rest one link
 * away on the cast page.
 *
 * It asks anime-api for one page rather than the whole cast: One Piece's is
 * over 1,300 entries, a megabyte and seconds of API time, for a section that
 * draws 24 cards. Filtering is the API's too, so "Main" is the first 24 main
 * characters of the whole cast, not of the 24 already on screen.
 */
export class CharactersWithStaffBloc {
  readonly filters = CHARACTER_FILTERS;

  readonly #source: CharactersAccessor;
  readonly #query: {
    readonly current: QueryObserverResult<CharacterPageResult | null | undefined, unknown>;
  };

  #filter = $state<CharacterFilter>('all');
  /**
   * The section has come near the viewport and asked for the cast. Until then
   * nothing is fetched: the cast is below the fold and must not compete with
   * the hero.
   */
  #requested = $state(false);

  constructor({
    source = () => ({ id: '', castHref: '' }),
    characters = getCharacterPage as CharacterPagePort,
    queryClient = defaultQueryClient(),
  }: CharactersWithStaffDeps = {}) {
    this.#source = source;

    const options = toStore(() => {
      const { id } = this.#source();
      return {
        ...characters(id, roleParam(this.#filter)),
        enabled: this.#requested && Boolean(id),
        // Switching filter keeps the current cards up until the next page
        // lands, instead of collapsing the section to a skeleton and back.
        placeholderData: keepPreviousData,
      };
    });
    this.#query = fromStore(createQuery(options, queryClient));
  }

  /**
   * Fetch the cast. The view calls this when the section nears the viewport;
   * a second call does nothing.
   */
  request(): void {
    this.#requested = true;
  }

  get #page(): CharacterPageResult | null | undefined {
    return this.#query.current.data;
  }

  get entries(): CharacterEntry[] {
    return this.#page?.characters ?? [];
  }

  /** How many characters the current filter has across the whole cast. */
  get total(): number {
    return this.#page?.total ?? 0;
  }

  /** Still waiting: not yet asked for, or asked and on its way. */
  get isLoading(): boolean {
    if (!this.#requested) return true;
    const q = this.#query.current;
    return !q.data && !q.isError;
  }

  /** A new filter's page is on its way; the previous one is still on screen. */
  get isSwitching(): boolean {
    return this.#query.current.isPlaceholderData;
  }

  get isError(): boolean {
    return this.#query.current.isError && !this.#query.current.data;
  }

  /** The cause, for the banner's second line. Empty when there is nothing useful to say. */
  get errorDetail(): string {
    const error = this.#query.current.error as { message?: unknown } | null;
    return error?.message ? String(error.message) : '';
  }

  get isRetrying(): boolean {
    return this.#query.current.isFetching;
  }

  get filter(): CharacterFilter {
    return this.#filter;
  }

  /** True once we know there is no cast at all, rather than none in this filter. */
  get isEmpty(): boolean {
    return this.#filter === 'all' && !this.isSwitching && this.entries.length === 0;
  }

  /** The cast exists, but this filter matches none of it. */
  get isFilteredOut(): boolean {
    return this.#filter !== 'all' && !this.isSwitching && this.entries.length === 0;
  }

  /** How many characters in this filter are not on screen. */
  get hiddenCount(): number {
    return Math.max(0, this.total - this.entries.length);
  }

  /** Whether there is a full cast page to link to. */
  get hasCastPage(): boolean {
    return Boolean(this.#source().castHref);
  }

  /** The cast page in the current filter: where "View all" goes. Empty without one. */
  get allHref(): string {
    return this.hasCastPage ? castFilterHref(this.#source().castHref, this.#filter) : '';
  }

  /**
   * A filter chip's link: the cast page, so the chips work without a script.
   * Undefined without a cast page, so the chip is a plain button.
   */
  filterHref(filter: CharacterFilter): string | undefined {
    return this.hasCastPage ? castFilterHref(this.#source().castHref, filter) : undefined;
  }

  selectFilter(filter: string): void {
    this.#filter = parseFilter(filter);
  }

  retry(): void {
    void this.#query.current.refetch();
  }
}
