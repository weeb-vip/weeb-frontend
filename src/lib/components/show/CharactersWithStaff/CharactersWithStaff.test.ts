import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { reactiveScope } from '../../__tests__/reactive-scope.svelte';
import { stubNeverLoadingImages } from '../../__tests__/jsdom-gaps';
import CharactersWithStaff from './CharactersWithStaff.svelte';
import {
  CHARACTER_FILTERS,
  CharactersWithStaffBloc,
  castFilterHref,
  parseFilter,
  roleParam,
  type CharacterEntry,
  type CharacterPageResult,
  type CharacterPagePort,
} from './CharactersWithStaff.bloc.svelte';

const character = (name: string, role: string): CharacterEntry => ({
  character: { id: name, name, role },
  staff: [{ id: `${name}-va`, givenName: 'VA', familyName: name, language: 'Japanese' }],
});

const CAST = [
  character('Adam', 'Main'),
  character('Nia', 'Main'),
  character('Zoe', 'Supporting'),
  character('Bob', 'Background'),
];

const CAST_HREF = '/anime/show/characters';

/** anime-api's answer for a role: the cast filtered, with `total` across all of it. */
function pageOf(cast: CharacterEntry[], role: string, total?: number): CharacterPageResult {
  const inRole =
    role === 'ALL'
      ? cast
      : cast.filter((e) => {
          const r = (e.character.role ?? '').toUpperCase();
          return role === 'MINOR' ? r !== 'MAIN' && r !== 'SUPPORTING' : r === role;
        });
  return { total: total ?? inRole.length, page: 1, perPage: 24, characters: inRole };
}

type QueryFn = (role: string) => Promise<CharacterPageResult | null>;

function port(queryFn: QueryFn): CharacterPagePort {
  return (animeId, role) => ({ queryKey: ['cast', animeId, role], queryFn: () => queryFn(role) });
}

function makeBloc(queryFn: QueryFn = vi.fn(async (role: string) => pageOf(CAST, role))) {
  return new CharactersWithStaffBloc({
    source: () => ({ id: 'a1', castHref: CAST_HREF }),
    characters: port(queryFn),
    queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  });
}

const names = (entries: CharacterEntry[]) => entries.map((e) => e.character.name);

const scopes: (() => void)[] = [];
afterEach(() => {
  while (scopes.length) scopes.pop()!();
});

/** A bloc whose query store is kept live, as a rendered view would keep it. */
function liveBloc(queryFn?: QueryFn) {
  const bloc = makeBloc(queryFn);
  scopes.push(
    reactiveScope(
      () => bloc.entries,
      () => bloc.isLoading,
      () => bloc.isError,
      () => bloc.isSwitching,
    ),
  );
  return bloc;
}

describe('the URL rules', () => {
  it('spells a filter the way anime-api’s CharacterRole does', () => {
    expect(CHARACTER_FILTERS.map((f) => roleParam(f.value))).toEqual(['ALL', 'MAIN', 'SUPPORTING', 'MINOR']);
  });

  it('reads ?role= leniently: any case, and anything unknown is "all"', () => {
    expect(parseFilter('MAIN')).toBe('main');
    expect(parseFilter('supporting')).toBe('supporting');
    expect(parseFilter('villains')).toBe('all');
    expect(parseFilter(null)).toBe('all');
  });

  it('gives "all" the bare address, so the cast page has one canonical URL', () => {
    expect(castFilterHref(CAST_HREF, 'all')).toBe(CAST_HREF);
    expect(castFilterHref(CAST_HREF, 'minor')).toBe(`${CAST_HREF}?role=minor`);
  });
});

describe('CharactersWithStaffBloc', () => {
  it('fetches nothing, and is loading, until the section asks', async () => {
    const queryFn = vi.fn(async (role: string) => pageOf(CAST, role));
    const bloc = liveBloc(queryFn);

    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(queryFn).not.toHaveBeenCalled();
    expect(bloc.isLoading).toBe(true);
  });

  it('asks for the first page of the whole cast once requested, and only once', async () => {
    const queryFn = vi.fn(async (role: string) => pageOf(CAST, role));
    const bloc = liveBloc(queryFn);

    bloc.request();
    bloc.request();

    await vi.waitFor(() => expect(names(bloc.entries)).toEqual(['Adam', 'Nia', 'Zoe', 'Bob']));
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(queryFn).toHaveBeenCalledWith('ALL');
    expect(bloc.isLoading).toBe(false);
  });

  it('asks anime-api for the chosen role rather than filtering the page it has', async () => {
    const queryFn = vi.fn(async (role: string) => pageOf(CAST, role));
    const bloc = liveBloc(queryFn);
    bloc.request();
    await vi.waitFor(() => expect(bloc.entries).toHaveLength(4));

    bloc.selectFilter('main');

    await vi.waitFor(() => expect(names(bloc.entries)).toEqual(['Adam', 'Nia']));
    expect(queryFn).toHaveBeenLastCalledWith('MAIN');
    expect(bloc.filter).toBe('main');
  });

  it('counts what is not on screen from the whole cast, and links to it in the same filter', async () => {
    const bloc = liveBloc(vi.fn(async (role: string) => pageOf(CAST, role, 1313)));
    bloc.request();
    await vi.waitFor(() => expect(bloc.entries).toHaveLength(4));

    expect(bloc.total).toBe(1313);
    expect(bloc.hiddenCount).toBe(1309);
    expect(bloc.allHref).toBe(CAST_HREF);
    bloc.selectFilter('supporting');
    expect(bloc.allHref).toBe(`${CAST_HREF}?role=supporting`);
  });

  it('tells "no cast at all" apart from "none in this filter"', async () => {
    const bloc = liveBloc(vi.fn(async (role: string) => pageOf([character('Adam', 'Main')], role)));
    bloc.request();
    await vi.waitFor(() => expect(bloc.entries).toHaveLength(1));
    expect(bloc.isEmpty).toBe(false);

    bloc.selectFilter('minor');

    await vi.waitFor(() => expect(bloc.isFilteredOut).toBe(true));
    expect(bloc.isEmpty).toBe(false);
  });

  it('reports a failed fetch and its cause', async () => {
    const bloc = liveBloc(vi.fn(async () => Promise.reject(new Error('anime-api returned 503'))));
    bloc.request();

    await vi.waitFor(() => expect(bloc.isError).toBe(true));
    expect(bloc.errorDetail).toBe('anime-api returned 503');
    expect(bloc.isLoading).toBe(false);
  });
});

describe('CharactersWithStaff', () => {
  let restoreImages: () => void;
  beforeEach(() => {
    restoreImages = stubNeverLoadingImages();
  });
  afterEach(() => restoreImages());

  function renderCast(queryFn: QueryFn = vi.fn(async (role: string) => pageOf(CAST, role))) {
    const bloc = makeBloc(queryFn);
    const view = render(CharactersWithStaff, { props: { animeId: 'a1', castHref: CAST_HREF, bloc } });
    bloc.request();
    return { ...view, bloc };
  }

  const cardNames = (container: HTMLElement) =>
    [...container.querySelectorAll('.char-name')].map((el) => el.textContent);

  it('holds the cast’s shape while it loads, not an empty grid or a "no cast" claim', () => {
    renderCast(() => new Promise<never>(() => {}));

    expect(screen.getByLabelText('Loading characters')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('No character data available.')).not.toBeInTheDocument();
  });

  it('draws a card per character, in the order anime-api sent them', async () => {
    const { container } = renderCast();

    await waitFor(() => expect(cardNames(container)).toEqual(['Adam', 'Nia', 'Zoe', 'Bob']));
  });

  it('makes every filter chip a link to the cast page in that role', async () => {
    renderCast();

    const strip = await screen.findByRole('group', { name: 'Filter characters by role' });
    const hrefs = within(strip)
      .getAllByRole('link')
      .map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      CAST_HREF,
      `${CAST_HREF}?role=main`,
      `${CAST_HREF}?role=supporting`,
      `${CAST_HREF}?role=minor`,
    ]);
  });

  it('refetches in place when a chip is pressed with a script running', async () => {
    const queryFn = vi.fn(async (role: string) => pageOf(CAST, role));
    const { container } = renderCast(queryFn);
    await waitFor(() => expect(cardNames(container)).toHaveLength(4));

    await userEvent.click(screen.getByRole('link', { name: 'Supporting' }));

    await waitFor(() => expect(cardNames(container)).toEqual(['Zoe']));
    expect(queryFn).toHaveBeenLastCalledWith('SUPPORTING');
    expect(screen.getByRole('link', { name: 'Supporting' })).toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'All' })).not.toHaveAttribute('aria-current');
  });

  it('links to the rest of a long cast instead of laying it all out', async () => {
    renderCast(vi.fn(async (role: string) => pageOf(CAST, role, 1313)));

    const all = await screen.findByRole('link', { name: 'View all 1313 characters' });
    expect(all).toHaveAttribute('href', CAST_HREF);
  });

  it('needs no "View all" for a cast that fits', async () => {
    const { container } = renderCast();
    await waitFor(() => expect(cardNames(container)).toHaveLength(4));

    expect(screen.queryByRole('link', { name: /View all/ })).not.toBeInTheDocument();
  });

  it('says the filter is empty -- not that the show has no cast -- and offers the way back', async () => {
    const { container } = renderCast(vi.fn(async (role: string) => pageOf([character('Adam', 'Main')], role)));
    await waitFor(() => expect(cardNames(container)).toHaveLength(1));

    await userEvent.click(screen.getByRole('link', { name: 'Minor' }));
    await screen.findByText('No characters found for this filter.');
    await userEvent.click(screen.getByRole('button', { name: 'Show all' }));

    await waitFor(() => expect(cardNames(container)).toEqual(['Adam']));
  });

  it('says so once when there is no cast at all, with no filters to narrow nothing', async () => {
    renderCast(vi.fn(async () => ({ total: 0, page: 1, perPage: 24, characters: [] })));

    expect(await screen.findByText('No character data available.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Filter characters by role' })).not.toBeInTheDocument();
  });

  describe('with no cast page to link to (a manga)', () => {
    function renderWorkCast(queryFn: QueryFn) {
      const bloc = new CharactersWithStaffBloc({
        source: () => ({ id: 'berserk', castHref: '' }),
        characters: port(queryFn),
        queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
      });
      const view = render(CharactersWithStaff, { props: { bloc } });
      bloc.request();
      return { ...view, bloc };
    }

    it('filters in place with plain buttons, not links to a page that does not exist', async () => {
      const queryFn = vi.fn(async (role: string) => pageOf(CAST, role));
      const { container } = renderWorkCast(queryFn);
      const strip = await screen.findByRole('group', { name: 'Filter characters by role' });

      expect(within(strip).queryAllByRole('link')).toHaveLength(0);
      await userEvent.click(within(strip).getByRole('button', { name: 'Main' }));

      await waitFor(() => expect(cardNames(container)).toEqual(['Adam', 'Nia']));
      expect(queryFn).toHaveBeenLastCalledWith('MAIN');
    });

    it('says how much of a long cast is not shown instead of a "View all" to nowhere', async () => {
      renderWorkCast(vi.fn(async (role: string) => pageOf(CAST, role, 90)));

      expect(await screen.findByText('Showing 4 of 90 characters')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /View all/ })).not.toBeInTheDocument();
    });

    it('draws the cards without a voice-actor line', async () => {
      const { container } = renderWorkCast(
        vi.fn(async () => ({
          total: 1,
          page: 1,
          perPage: 24,
          characters: [{ character: { id: 'guts', name: 'Guts', role: 'Main' }, staff: [] }],
        })),
      );

      await waitFor(() => expect(cardNames(container)).toEqual(['Guts']));
      expect(container.querySelector('.char-va')).toBeNull();
    });
  });

  it('says what happened when the fetch fails, and retries', async () => {
    const queryFn = vi
      .fn()
      .mockRejectedValueOnce(new Error('anime-api returned 503'))
      .mockResolvedValue(pageOf(CAST, 'ALL'));
    const { container } = renderCast(queryFn);

    expect(await screen.findByText('anime-api returned 503')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(cardNames(container)).toHaveLength(4));
  });
});
