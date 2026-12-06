import {
  CHARACTER_FILTERS,
  castFilterHref,
  type CharacterFilter,
  type CharacterPageResult,
} from '$lib/components/show/CharactersWithStaff';

/** What the server load hands this page. */
export interface AnimeCastPageData {
  anime: { id?: string; slug?: string | null; startDate?: string | null; studios?: unknown } | null;
  animeSlug: string;
  animeTitle: string;
  animeTitleJp?: string | null;
  filter: CharacterFilter;
  cast: CharacterPageResult;
  ssrError?: string | null;
}

/**
 * A cast page's address: the filter, then the page. Page one and "all" are
 * left out, so every view has exactly one URL.
 */
export function castPageHref(pathname: string, filter: CharacterFilter, page = 1): string {
  const base = castFilterHref(pathname, filter);
  if (page <= 1) return base;
  return `${base}${base.includes('?') ? '&' : '?'}page=${page}`;
}

const EMPTY: AnimeCastPageData = {
  anime: null,
  animeSlug: '',
  animeTitle: '',
  animeTitleJp: null,
  filter: 'all',
  cast: { total: 0, page: 1, perPage: 24, characters: [] },
  ssrError: null,
};

/**
 * The full-cast page. Everything it shows came from the server load, and
 * every control on it is a link the load answers, so this is all reading: the
 * page and the filter are the URL's, not state.
 */
export class AnimeCastPageBloc {
  readonly filters = CHARACTER_FILTERS;

  #source: () => AnimeCastPageData = () => EMPTY;

  /**
   * Bound in the page's init body, not pushed from an `$effect`: effects do
   * not run during SSR, and this page is server-rendered down to the pager.
   */
  bindData(source: () => AnimeCastPageData): void {
    this.#source = source;
  }

  get #data(): AnimeCastPageData {
    return this.#source();
  }

  get title(): string {
    return this.#data.animeTitle;
  }

  get titleJp(): string | null {
    return this.#data.animeTitleJp ?? null;
  }

  get backHref(): string {
    return `/anime/${this.#data.animeSlug}`;
  }

  get #path(): string {
    return `/anime/${this.#data.animeSlug}/characters`;
  }

  get filter(): CharacterFilter {
    return this.#data.filter;
  }

  get entries() {
    return this.#data.cast.characters ?? [];
  }

  get total(): number {
    return this.#data.cast.total ?? 0;
  }

  get perPage(): number {
    return this.#data.cast.perPage || 24;
  }

  get current(): number {
    return this.#data.cast.page || 1;
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.total / this.perPage));
  }

  get firstShown(): number {
    return this.entries.length === 0 ? 0 : (this.current - 1) * this.perPage + 1;
  }

  get lastShown(): number {
    return (this.current - 1) * this.perPage + this.entries.length;
  }

  /** "1 character" / "1,313 characters", for the hero. */
  get characterCount(): string {
    const n = this.total;
    return `${n.toLocaleString('en-US')} ${n === 1 ? 'character' : 'characters'}`;
  }

  get hasError(): boolean {
    return Boolean(this.#data.ssrError);
  }

  /** Nothing in this filter -- but the cast may exist under another. */
  get isFilteredOut(): boolean {
    return !this.hasError && this.filter !== 'all' && this.entries.length === 0;
  }

  /** No cast at all. */
  get isEmpty(): boolean {
    return !this.hasError && this.filter === 'all' && this.entries.length === 0;
  }

  label(filter: CharacterFilter): string {
    return CHARACTER_FILTERS.find((f) => f.value === filter)?.label ?? 'All';
  }

  /** A filter chip's address: page one of that filter. */
  filterHref(filter: CharacterFilter): string {
    return castPageHref(this.#path, filter);
  }

  /** A page's address in the current filter. */
  pageHref(page: number): string {
    return castPageHref(this.#path, this.filter, page);
  }
}
