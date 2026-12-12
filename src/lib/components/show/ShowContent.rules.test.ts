import { describe, it, test, expect } from 'vitest';
import {
  CHARACTERS,
  EPISODES,
  NEWS,
  SYNOPSIS,
  activeSection,
  airingChip,
  allStudios,
  clampEpisodeCount,
  episodeTotal,
  firstStudio,
  heroImageSources,
  mergeUserAnime,
  nextEpisodeChip,
  resolveShow,
  scheduleLabel,
  sectionElementId,
  isThenable,
  sectionScrollTop,
  sectionTabs,
  stickyStackHeight,
  tabBarTop,
  trackingInput,
  watchedNumbersFrom,
  formatRuntime,
  formatTotalTime,
  heroFacts,
  heroLinks,
  progressStatus,
  progressView,
  runtimeMinutes,
  startStats,
} from './ShowContent.rules';

/** A settled query that answered with a record. */
const answered = (anime: any) => ({ data: { anime }, isLoading: false, isError: false });
const pending = { isLoading: true, isError: false };
const failed = { isLoading: false, isError: true };
const empty = { data: null, isLoading: false, isError: false };

describe('resolveShow — SSR versus the query', () => {
  test('renders the loader payload on the first frame, before the query answers', () => {
    const ssrAnime = { id: 'a', titleEn: 'Frieren' };

    const resolved = resolveShow({ animeData: { anime: ssrAnime }, error: null }, pending);

    expect(resolved.status).toBe('ready');
    expect(resolved.anime).toBe(ssrAnime);
  });

  test('the query supersedes the loader payload once it answers', () => {
    const resolved = resolveShow(
      { animeData: { anime: { id: 'a', ranking: 1 } }, error: null },
      answered({ id: 'a', ranking: 2 }),
    );

    expect(resolved.anime.ranking).toBe(2);
  });

  test('a loader error still renders as an error while the query is in flight', () => {
    expect(resolveShow({ animeData: null, error: 'gateway down' }, pending).status).toBe('error');
  });

  test('...but a successful client fetch clears it — the page recovers on hydration', () => {
    const resolved = resolveShow({ animeData: null, error: 'gateway down' }, answered({ id: 'a' }));

    expect(resolved.status).toBe('ready');
    expect(resolved.anime.id).toBe('a');
  });

  test('a failed query with no loader payload is an error', () => {
    expect(resolveShow({ animeData: null, error: null }, failed).status).toBe('error');
  });

  test('a query that settles with no anime at all is a failure, not an empty page', () => {
    expect(resolveShow({ animeData: null, error: null }, empty).status).toBe('error');
  });

  test('nothing yet, and nothing wrong, is loading', () => {
    expect(resolveShow({ animeData: null, error: null }, pending).status).toBe('loading');
  });

  test('a loader payload outranks a query error — a stale page beats a dead one', () => {
    const resolved = resolveShow({ animeData: { anime: { id: 'a' } }, error: null }, failed);

    expect(resolved.status).toBe('ready');
  });
});

describe('mergeUserAnime — keeping the viewer’s row', () => {
  test('carries the SSR row over when the client refetch came back without one', () => {
    // userAnime is authenticated, and a cold client fetch loses it for a beat.
    // Without this the show flickered from "Watching" to "Add to list".
    const merged = mergeUserAnime({ id: 'a' }, { id: 'a', userAnime: { status: 'WATCHING' } });

    expect(merged.userAnime).toEqual({ status: 'WATCHING' });
  });

  test('the query wins when it has a row of its own', () => {
    const merged = mergeUserAnime(
      { id: 'a', userAnime: { status: 'COMPLETED' } },
      { id: 'a', userAnime: { status: 'WATCHING' } },
    );

    expect(merged.userAnime.status).toBe('COMPLETED');
  });

  test('returns the same object when there is nothing to carry, so identity is stable', () => {
    const queryAnime = { id: 'a' };

    expect(mergeUserAnime(queryAnime, { id: 'a' })).toBe(queryAnime);
  });
});

describe('sectionTabs', () => {
  test('synopsis and characters always exist; news and episodes are earned', () => {
    const tabs = sectionTabs({ newsEnabled: true, newsCount: 0, episodeCount: 0 });

    expect(tabs.map((t) => t.value)).toEqual([SYNOPSIS, CHARACTERS]);
  });

  test('a populated show gets all four, in page order, with counts', () => {
    const tabs = sectionTabs({ newsEnabled: true, newsCount: 12, episodeCount: 28 });

    expect(tabs.map((t) => t.value)).toEqual([SYNOPSIS, NEWS, EPISODES, CHARACTERS]);
    expect(tabs[1].count).toBe(12);
    expect(tabs[2].count).toBe(28);
  });

  test('news stays hidden while the flag is off, however many stories there are', () => {
    const tabs = sectionTabs({ newsEnabled: false, newsCount: 12, episodeCount: 3 });

    expect(tabs.map((t) => t.value)).toEqual([SYNOPSIS, EPISODES, CHARACTERS]);
  });
});

describe('activeSection — the scroll spy', () => {
  const sections = [SYNOPSIS, NEWS, EPISODES, CHARACTERS];
  const tops = (map: Record<string, number | null>) => (section: string) => map[section] ?? null;

  test('nothing has crossed the line yet, so the first section is current', () => {
    expect(
      activeSection(sections, tops({ synopsis: 400, news: 900, episodes: 1400, characters: 2000 }), 220),
    ).toBe(SYNOPSIS);
  });

  test('the LOWEST section past the line wins, not the first', () => {
    // Several sections are above the threshold at once on the way down; only
    // the last of them is the one actually filling the viewport.
    expect(
      activeSection(sections, tops({ synopsis: -900, news: -400, episodes: 100, characters: 800 }), 220),
    ).toBe(EPISODES);
  });

  test('sections this show does not have are skipped rather than counted as at the top', () => {
    expect(
      activeSection(sections, tops({ synopsis: -900, news: null, episodes: null, characters: 100 }), 220),
    ).toBe(CHARACTERS);
  });

  test('an empty list still answers, so the tab strip never has nothing selected', () => {
    expect(activeSection([], () => null, 220)).toBe(SYNOPSIS);
  });

  test('the element id is derived from the section, so the spy and the nav agree', () => {
    expect(sectionElementId(EPISODES)).toBe('show-section-episodes');
  });
});

describe('the sticky stack', () => {
  test('the offset is the tab bar alone until the compact header shows', () => {
    expect(stickyStackHeight(false, 72, 41)).toBe(41);
    expect(stickyStackHeight(true, 72, 41)).toBe(113);
  });

  test('the tab bar sits one pixel back so the two borders do not double up', () => {
    expect(tabBarTop(true, 72)).toBe('calc(var(--weeb-nav-height, 60px) + 71px)');
    expect(tabBarTop(false, 72)).toBe('calc(var(--weeb-nav-height, 60px) + 0px)');
  });

  test('a bar measured at zero cannot produce a negative offset', () => {
    expect(tabBarTop(true, 0)).toBe('calc(var(--weeb-nav-height, 60px) + 0px)');
  });

  test('a section scroll clears the nav and the whole measured stack', () => {
    expect(sectionScrollTop(500, 1000, 60, 113)).toBe(1319);
  });

  test('never scrolls to a negative offset — the hero starts above the origin', () => {
    expect(sectionScrollTop(-2000, 0, 60, 113)).toBe(0);
  });
});

describe('isThenable — whether the section jump has something to wait for', () => {
  test('a promise, and anything else with a then', () => {
    expect(isThenable(Promise.resolve())).toBe(true);
    expect(isThenable({ then: () => {} })).toBe(true);
    expect(isThenable(Object.assign(() => {}, { then: () => {} }))).toBe(true);
  });

  test('nothing at all, which is what a navigate port that does not navigate returns', () => {
    for (const value of [undefined, null, 0, '', 'then', {}, [], { then: 1 }, () => {}]) {
      expect(isThenable(value)).toBe(false);
    }
  });
});

describe('tracking arithmetic', () => {
  test('a step is clamped to the show’s length', () => {
    expect(clampEpisodeCount(11, 1, 12)).toBe(12);
    expect(clampEpisodeCount(12, 1, 12)).toBe(12);
  });

  test('and never goes below zero', () => {
    expect(clampEpisodeCount(0, -1, 12)).toBe(0);
  });

  test('an unknown length has no ceiling, but still has a floor', () => {
    expect(clampEpisodeCount(900, 1, null)).toBe(901);
    expect(clampEpisodeCount(0, -1, null)).toBe(0);
  });

  test('the total prefers the recorded count, then the list, then nothing', () => {
    expect(episodeTotal({ episodeCount: 12, episodes: [1, 2] })).toBe(12);
    expect(episodeTotal({ episodes: [1, 2, 3] })).toBe(3);
    expect(episodeTotal({})).toBeNull();
  });

  test('a write carries the whole row, so a score edit cannot blank the status', () => {
    const anime = { id: 'a', userAnime: { status: 'WATCHING', score: 8, episodes: 4 } };

    expect(trackingInput(anime, { score: 9 })).toEqual({
      animeID: 'a',
      status: 'WATCHING',
      score: 9,
      episodes: 4,
    });
  });

  test('an episodes edit leaves the score alone', () => {
    const anime = { id: 'a', userAnime: { status: 'WATCHING', score: 8, episodes: 4 } };

    expect(trackingInput(anime, { episodes: 5 })).toMatchObject({ score: 8, episodes: 5 });
  });

  test('watched numbers are null until the query answers, not an empty set', () => {
    // An empty set would mean "nothing is watched", which draws every row
    // unwatched and invites a click that un-marks something.
    expect(watchedNumbersFrom(null)).toBeNull();
    expect(watchedNumbersFrom(undefined)).toBeNull();
    expect(watchedNumbersFrom([])).toEqual(new Set());
  });

  test('and are the episode numbers themselves, not a count', () => {
    expect(watchedNumbersFrom([{ episodeNumber: 1 }, { episodeNumber: 2 }, { episodeNumber: 5 }])).toEqual(
      new Set([1, 2, 5]),
    );
  });
});

describe('the schedule chip', () => {
  const base = { hasSchedule: true, live: false, aired: false, countdown: '', episodeNumber: '' };

  test('nothing scheduled means no chip at all', () => {
    expect(nextEpisodeChip({ ...base, hasSchedule: false, countdown: '3h' })).toBeNull();
  });

  test('airing right now beats everything else', () => {
    expect(nextEpisodeChip({ ...base, live: true, countdown: '12m left' })).toBe('NOW');
  });

  test('a countdown reads as a countdown', () => {
    expect(nextEpisodeChip({ ...base, countdown: '3h' })).toBe('Next in 3h');
  });

  test('the sentinel countdowns are not printed as durations', () => {
    // "Next in AIRING NOW" shipped once.
    expect(nextEpisodeChip({ ...base, countdown: 'AIRING NOW', episodeNumber: '7' })).toBe('Next: Ep 7');
  });

  test('just-aired says so rather than counting down to it', () => {
    expect(nextEpisodeChip({ ...base, aired: true, countdown: 'JUST AIRED' })).toBe('Just aired');
  });

  test('an episode further out than a day falls back to its number', () => {
    expect(nextEpisodeChip({ ...base, countdown: '', episodeNumber: '9' })).toBe('Next: Ep 9');
  });

  test('and to a bare "soon" when even the number is unknown', () => {
    expect(nextEpisodeChip(base)).toBe('Next soon');
  });

  test('the panel label follows the same three states', () => {
    expect(scheduleLabel(true, false)).toBe('Airing now');
    expect(scheduleLabel(false, true)).toBe('Recently aired');
    expect(scheduleLabel(false, false)).toBe('Next episode');
  });
});

describe('record shapes', () => {
  test('the airing chip reads the start and end dates against now', () => {
    const now = new Date('2026-12-12T00:00:00Z');
    // Started, no end date yet: airing.
    expect(airingChip({ startDate: '2026-10-03T15:00:00Z', endDate: null }, now)).toEqual({ label: 'Airing', airing: true });
    // Started, finale still scheduled ahead: airing.
    expect(airingChip({ startDate: '2026-10-03', endDate: '2026-12-26' }, now)).toEqual({ label: 'Airing', airing: true });
    // Ended: finished.
    expect(airingChip({ startDate: '2024-01-05', endDate: '2024-03-22' }, now)).toEqual({ label: 'Finished', airing: false });
    expect(airingChip({ endDate: '2024-03-22' }, now)).toEqual({ label: 'Finished', airing: false });
  });

  test('an announced show with no end date is upcoming, not airing', () => {
    const now = new Date('2026-12-12T00:00:00Z');
    // Kaketa Tsuki no Mercedes: winter 2027, no end date.
    expect(airingChip({ startDate: '2027-01-01T05:00:00Z', endDate: null }, now)).toEqual({ label: 'Upcoming', airing: false });
    // No dates at all: not airing either.
    expect(airingChip({ startDate: null, endDate: null }, now)).toEqual({ label: 'Upcoming', airing: false });
    expect(airingChip({ startDate: 'not a date', endDate: null }, now)).toEqual({ label: 'Upcoming', airing: false });
  });

  test('studios arrive as an array from some sources and a bare string from others', () => {
    expect(firstStudio(['Madhouse', 'Bones'])).toBe('Madhouse');
    expect(firstStudio('Madhouse')).toBe('Madhouse');
    expect(firstStudio([])).toBeNull();
    expect(firstStudio(null)).toBeNull();
    expect(allStudios(['Madhouse', 'Bones'])).toBe('Madhouse, Bones');
  });

  test('hero art is the banner first, then the poster, both keyed by anime id', () => {
    const url = (id: string, path?: string) => (path ? `cdn/${path}/${id}` : `cdn/${id}`);

    expect(heroImageSources('a1', url)).toEqual(['cdn/banners/a1', 'cdn/a1']);
  });

  test('no id means no candidates, rather than a URL for nothing', () => {
    expect(heroImageSources(null, () => 'x')).toEqual([]);
  });
});

describe('the title hero', () => {
  describe('runtimeMinutes', () => {
    it('reads the per-episode prose', () => {
      expect(runtimeMinutes('24 min. per ep.')).toBe(24);
      expect(runtimeMinutes('47 min.')).toBe(47);
    });

    it('counts the hours -- a film is not one minute long', () => {
      expect(runtimeMinutes('1 hr. 44 min.')).toBe(104);
      expect(runtimeMinutes('2 hr.')).toBe(120);
    });

    it('is null for nothing to read', () => {
      expect(runtimeMinutes(null)).toBeNull();
      expect(runtimeMinutes('Unknown')).toBeNull();
    });
  });

  it('formats a runtime and a total the way a person says them', () => {
    expect(formatRuntime(24)).toBe('24m');
    expect(formatRuntime(104)).toBe('1h 44m');
    expect(formatRuntime(120)).toBe('2h');
    expect(formatTotalTime(45)).toBe('~45m');
    expect(formatTotalTime(28 * 24)).toBe('~11h');
  });

  describe('heroFacts', () => {
    it('lists format, year, length and studio, leaving the status to its chip', () => {
      const anime = { type: 'TV', startDate: '2023-09-29', episodeCount: 28, endDate: '2024-03-22' };
      expect(heroFacts(anime, 'Madhouse')).toEqual(['TV', '2023', '28 episodes', 'Madhouse']);
    });

    it('leaves out what it does not know, and the count of a one-episode title', () => {
      expect(heroFacts({ episodeCount: 1 }, null)).toEqual([]);
      expect(heroFacts(null, 'Madhouse')).toEqual([]);
    });

    it('says how long it takes when the runtime is known', () => {
      const anime = { type: 'TV', episodeCount: 28, duration: '24 min. per ep.', endDate: '2024-03-22' };
      expect(heroFacts(anime, null)).toEqual(['TV', '28 episodes × 24 min (~11h)']);
    });

    it('gives a film its runtime, not "1 ep"', () => {
      expect(heroFacts({ type: 'Movie', episodeCount: 1, duration: '1 hr. 44 min.', endDate: '2020-01-01' }, null)).toEqual([
        'Movie',
        '1h 44m',
      ]);
    });
  });

  describe('progressStatus', () => {
    it('moves a planned, paused or dropped show to Watching once an episode is logged', () => {
      for (const status of ['PLANTOWATCH', 'ONHOLD', 'DROPPED']) {
        expect(progressStatus(status, 1, 12)).toBe('WATCHING');
      }
    });

    it('finishes the show on its last episode, from any status', () => {
      expect(progressStatus('WATCHING', 12, 12)).toBe('COMPLETED');
      expect(progressStatus('PLANTOWATCH', 12, 12)).toBe('COMPLETED');
    });

    it('leaves the status alone otherwise, and never finishes a show of unknown length', () => {
      expect(progressStatus('WATCHING', 5, 12)).toBe('WATCHING');
      expect(progressStatus('PLANTOWATCH', 0, 12)).toBe('PLANTOWATCH');
      expect(progressStatus('WATCHING', 500, null)).toBe('WATCHING');
      expect(progressStatus('COMPLETED', 3, 12)).toBe('COMPLETED');
      expect(progressStatus(null, 3, 12)).toBeNull();
    });
  });

  describe('progressView', () => {
    const view = (over: Partial<Parameters<typeof progressView>[0]>) =>
      progressView({ tracked: true, watched: 0, total: 12, nextAiring: null, ...over });

    it('offers nothing to someone not tracking the show', () => {
      expect(view({ tracked: false, watched: 4 })).toBe('none');
    });

    it('starts at the first episode, logs the next one in the middle, and is done at the end', () => {
      expect(view({ watched: 0 })).toBe('start');
      expect(view({ watched: 4 })).toBe('log');
      expect(view({ watched: 12 })).toBe('done');
    });

    it('is caught up when the next episode to watch has not aired yet', () => {
      expect(view({ watched: 10, total: 24, nextAiring: 11 })).toBe('caught-up');
      expect(view({ watched: 8, total: 24, nextAiring: 11 })).toBe('log');
    });

    it('keeps logging a show of unknown length', () => {
      expect(view({ watched: 300, total: null })).toBe('log');
    });
  });

  describe('heroLinks', () => {
    it('points at the source work, named for what it is', () => {
      const anime = { sourceWork: { urlSlug: 'frieren', type: 'LIGHT_NOVEL' } };
      expect(heroLinks(anime)).toEqual([{ label: 'Based on the light novel →', href: '/manga/frieren' }]);
    });

    it('is empty for an original, or a source without a page', () => {
      expect(heroLinks({})).toEqual([]);
      expect(heroLinks({ sourceWork: { type: 'MANGA' } })).toEqual([]);
    });
  });

  describe('startStats', () => {
    it('gives a series its episodes, runtime and time to finish', () => {
      expect(startStats({ episodeCount: 28, duration: '24 min. per ep.' })).toEqual([
        { value: '28', label: 'episodes' },
        { value: '24m', label: 'each' },
        { value: '~11h', label: 'to finish' },
      ]);
    });

    it('gives a film its runtime only', () => {
      expect(startStats({ episodeCount: 1, duration: '1 hr. 44 min.' })).toEqual([
        { value: '1h 44m', label: 'runtime' },
      ]);
    });

    it('shows what it has when the runtime is unknown', () => {
      expect(startStats({ episodeCount: 12 })).toEqual([{ value: '12', label: 'episodes' }]);
      expect(startStats({})).toEqual([]);
    });
  });
});
