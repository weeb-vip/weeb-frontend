import { describe, it, expect } from 'vitest';
import { AnimeCastPageBloc, castPageHref, type AnimeCastPageData } from './AnimeCastPage.bloc.svelte';

const entry = (name: string) => ({ character: { id: name, name, role: 'Main' }, staff: [] });

function data(overrides: Partial<AnimeCastPageData> = {}): AnimeCastPageData {
  return {
    anime: { id: 'a1', slug: 'one-piece' },
    animeSlug: 'one-piece',
    animeTitle: 'One Piece',
    animeTitleJp: 'ワンピース',
    filter: 'all',
    cast: { total: 1313, page: 2, perPage: 24, characters: Array.from({ length: 24 }, (_, i) => entry(`c${i}`)) },
    ssrError: null,
    ...overrides,
  };
}

function build(d: AnimeCastPageData = data()) {
  const bloc = new AnimeCastPageBloc();
  bloc.bindData(() => d);
  return bloc;
}

describe('castPageHref', () => {
  it('leaves the defaults out, so every view has one URL', () => {
    expect(castPageHref('/anime/x/characters', 'all')).toBe('/anime/x/characters');
    expect(castPageHref('/anime/x/characters', 'all', 1)).toBe('/anime/x/characters');
  });

  it('puts the filter before the page', () => {
    expect(castPageHref('/anime/x/characters', 'all', 4)).toBe('/anime/x/characters?page=4');
    expect(castPageHref('/anime/x/characters', 'main', 2)).toBe('/anime/x/characters?role=main&page=2');
  });
});

describe('AnimeCastPageBloc', () => {
  it('says where this page sits in the cast', () => {
    const bloc = build();

    expect(bloc.pageCount).toBe(55);
    expect(bloc.current).toBe(2);
    expect(bloc.firstShown).toBe(25);
    expect(bloc.lastShown).toBe(48);
    expect(bloc.characterCount).toBe('1,313 characters');
  });

  it('counts a lone character in the singular', () => {
    const bloc = build(data({ cast: { total: 1, page: 1, perPage: 24, characters: [entry('a')] } }));

    expect(bloc.characterCount).toBe('1 character');
    expect(bloc.pageCount).toBe(1);
  });

  it('links every filter to its page one, and every page within the filter', () => {
    const bloc = build(data({ filter: 'supporting' }));

    expect(bloc.filterHref('all')).toBe('/anime/one-piece/characters');
    expect(bloc.filterHref('minor')).toBe('/anime/one-piece/characters?role=minor');
    expect(bloc.pageHref(3)).toBe('/anime/one-piece/characters?role=supporting&page=3');
    expect(bloc.backHref).toBe('/anime/one-piece');
  });

  it('tells an empty filter apart from no cast at all, and both from a failure', () => {
    const none = { total: 0, page: 1, perPage: 24, characters: [] };

    expect(build(data({ filter: 'minor', cast: none })).isFilteredOut).toBe(true);
    expect(build(data({ filter: 'minor', cast: none })).isEmpty).toBe(false);
    expect(build(data({ cast: none })).isEmpty).toBe(true);
    const failed = build(data({ cast: none, ssrError: 'down' }));
    expect(failed.hasError).toBe(true);
    expect(failed.isEmpty).toBe(false);
  });

  it('labels a filter for the result line', () => {
    expect(build().label('supporting')).toBe('Supporting');
  });
});
