import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import TitleHero from './TitleHero.svelte';
import { GENRE_LIMIT, RANK_SHOWN, rankBadge, visibleGenres } from './TitleHero.logic';

/**
 * The top of every title page. jsdom applies no CSS, so what is asserted here
 * is what renders and in what order -- the band, the grid and the phone layout
 * are the visual layer's.
 */

const html = (markup: string) => createRawSnippet(() => ({ render: () => markup }));

function mount(props: Record<string, unknown> = {}) {
  return render(TitleHero, {
    props: {
      ariaLabel: 'Frieren overview',
      title: 'Frieren',
      action: html('<button>Add to List</button>'),
      ...props,
    },
  });
}

describe('visibleGenres', () => {
  it('shows every genre up to the limit', () => {
    expect(visibleGenres(['Drama', 'Fantasy'])).toEqual({ shown: ['Drama', 'Fantasy'], more: 0 });
  });

  it('folds the rest into a count', () => {
    const genres = ['A', 'B', 'C', 'D', 'E', 'F'];
    expect(visibleGenres(genres)).toEqual({ shown: ['A', 'B', 'C', 'D'], more: 2 });
  });

  it('never folds a single genre into "+1" -- it would save no room', () => {
    const genres = Array.from({ length: GENRE_LIMIT + 1 }, (_, i) => `G${i}`);
    expect(visibleGenres(genres)).toEqual({ shown: genres, more: 0 });
  });

  it('drops blanks and duplicates', () => {
    expect(visibleGenres(['Drama', '', 'Drama'])).toEqual({ shown: ['Drama'], more: 0 });
  });
});

describe('TitleHero', () => {
  it('names the region and the title', () => {
    mount();

    expect(screen.getByRole('region', { name: 'Frieren overview' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Frieren' })).toBeInTheDocument();
  });

  it('renders the action it was handed', () => {
    mount();

    expect(screen.getByRole('button', { name: 'Add to List' })).toBeInTheDocument();
  });

  it('makes the eyebrow a link only when it has somewhere to go', () => {
    const { unmount } = mount({ eyebrow: 'Season 1', eyebrowHref: '/series/frieren' });
    expect(screen.getByRole('link', { name: 'Season 1' })).toHaveAttribute('href', '/series/frieren');
    unmount();

    mount({ eyebrow: 'Manga' });
    expect(screen.getByText('Manga')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Manga' })).toBeNull();
  });

  it('marks the native title as Japanese', () => {
    mount({ nativeTitle: '葬送のフリーレン' });

    expect(screen.getByText('葬送のフリーレン')).toHaveAttribute('lang', 'ja');
  });

  it('draws the series line as a nav of links, and nothing without one', () => {
    const { unmount } = mount({ links: [{ label: 'Based on the manga →', href: '/manga/frieren' }] });
    const nav = screen.getByRole('navigation', { name: 'Frieren series' });
    expect(within(nav).getByRole('link', { name: 'Based on the manga →' })).toHaveAttribute(
      'href',
      '/manga/frieren',
    );
    unmount();

    mount();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('shows the score out of 10, a top-100 rank, the status and each fact as its own item', () => {
    const { container } = mount({
      score: '9.3',
      rank: 1,
      status: { label: 'Airing', airing: true },
      facts: ['TV', '2023', null, false, 'Madhouse'],
    });

    expect(screen.getByText('9.3')).toBeInTheDocument();
    expect(screen.getByText('out of 10')).toBeInTheDocument();
    expect(screen.getByText('#1 of all anime')).toBeInTheDocument();
    expect(screen.getByText('Airing')).toBeInTheDocument();
    const facts = [...container.querySelectorAll('.th-facts span')].map((el) => el.textContent);
    expect(facts).toEqual(['TV', '2023', 'Madhouse']);
  });

  it('leaves out a rank past the top 100, and names what a rank counts among', () => {
    const { unmount } = mount({ score: '6.5', rank: 8104 });
    expect(screen.queryByText(/#8104/)).toBeNull();
    unmount();

    mount({ score: '8.9', rank: 42, rankNoun: 'manga' });
    expect(screen.getByText('#42 of all manga')).toBeInTheDocument();
  });

  it('draws no rating row when there is nothing to put in it', () => {
    const { container } = mount();

    expect(container.querySelector('.th-rating')).toBeNull();
  });

  it('lists the genres, with a count for the ones left out', () => {
    mount({ genres: ['A', 'B', 'C', 'D', 'E', 'F'] });

    const list = screen.getByRole('list', { name: 'Genres' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent?.trim())).toEqual([
      'A',
      'B',
      'C',
      'D',
      '+2',
    ]);
  });

  it('links the clamped synopsis to the full one', () => {
    mount({ synopsis: 'An elf outlives her party.', synopsisHref: '#synopsis' });

    expect(screen.getByText('An elf outlives her party.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read more' })).toHaveAttribute('href', '#synopsis');
  });

  it('renders the platforms and the context card only when handed them', () => {
    const { container, unmount } = mount();
    expect(container.querySelector('.th-platforms')).toBeNull();
    expect(container.querySelector('.th-aside')).toBeNull();
    unmount();

    mount({
      platforms: html('<div>Watch on</div>'),
      aside: html('<aside aria-label="Start watching"></aside>'),
    });
    expect(screen.getByText('Watch on')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Start watching' })).toBeInTheDocument();
  });

  it('draws the band only when there is art, and blurs a cover standing in for one', () => {
    const { container, unmount } = mount();
    expect(container.querySelector('.th-band')).toBeNull();
    unmount();

    const banner = mount({ art: ['/banner.jpg'] }).container;
    expect(banner.querySelector('.th-band')).not.toHaveClass('th-band--cover');
    expect(banner.querySelector('.th-scrim')).toBeInTheDocument();
  });

  it('accepts a single cover URL as well as a candidate list', () => {
    const { container } = mount({ cover: '/cover.jpg' });

    expect(container.querySelector('.th-cover img')).toBeInTheDocument();
  });
});

describe('rankBadge', () => {
  it('names a rank in the top 100, and nothing past it', () => {
    expect(rankBadge(1)).toBe('#1 of all anime');
    expect(rankBadge(RANK_SHOWN, 'manga')).toBe(`#${RANK_SHOWN} of all manga`);
    expect(rankBadge(RANK_SHOWN + 1)).toBeNull();
    expect(rankBadge(8104)).toBeNull();
  });

  it('shows nothing for a missing or nonsense rank', () => {
    expect(rankBadge(null)).toBeNull();
    expect(rankBadge(undefined)).toBeNull();
    expect(rankBadge(0)).toBeNull();
  });
});
