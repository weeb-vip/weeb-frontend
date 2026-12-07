import type { PageServerLoad } from './$types';
import { makeSSRFetcher, loggedOutAuth, publicAuth, cookieHeaderFrom } from '$lib/server/ssr-graphql';
import { getCurrentlyAiringWithDatesAndEpisodes } from '$lib/services/api/graphql/queries';

const DAY = 24 * 60 * 60 * 1000;

/**
 * The two windows the page loads.
 *
 * `full` is what the page has always asked for: the first of this month to the
 * last day of next month, so the calendar opens on both months. `firstScreen`
 * is the schedule's first page of seven days, with a day of slack either side:
 * the schedule groups by the viewer's timezone, which can be most of a day
 * either side of the server's, and a window that starts late empties the top
 * of the schedule.
 */
function airingWindows(now: Date) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return {
    firstScreen: {
      startDate: new Date(today.getTime() - DAY),
      endDate: new Date(today.getTime() + 9 * DAY)
    },
    full: {
      startDate: new Date(now.getFullYear(), now.getMonth(), 1),
      endDate: new Date(now.getFullYear(), now.getMonth() + 2, 0)
    }
  };
}

export const load: PageServerLoad = async ({ locals, cookies }) => {
  const { auth, config } = locals;
  const cookieHeader = cookieHeaderFrom(cookies);

  let currentlyAiringData: any = null;
  let ssrError: string | null = null;

  const fetcher = makeSSRFetcher(config.graphql_host, cookieHeader);
  const { firstScreen, full } = airingWindows(new Date());

  // The full two months is the slow request (about a second cold, against a
  // third of that for one week), and only the calendar and the later schedule
  // days need it. Started now and returned un-awaited, so SvelteKit streams it
  // into the page when it lands instead of holding the whole response for it.
  // Never rejects: the page already has the week, and a failure here only
  // means the later days stay as they were.
  const fullSchedule = fetcher
    .fetchWithFallback(getCurrentlyAiringWithDatesAndEpisodes, { input: full, limit: 100 }, 'airing schedule (full)')
    .catch(() => null);

  try {
    // The first screen of the schedule: the next seven days.
    currentlyAiringData = await fetcher.fetchWithFallback(getCurrentlyAiringWithDatesAndEpisodes, {
      input: firstScreen,
      limit: 100
    }, 'currently airing data');
  } catch (error) {
    console.error('[SSR] Failed to create GraphQL client for airing page:', error);
    ssrError = 'Failed to load data';
  }

  if (!ssrError && !currentlyAiringData) {
    ssrError = 'Failed to load data';
  }

  const isTokenExpired = fetcher.wasTokenExpired();

  return {
    auth: isTokenExpired ? loggedOutAuth() : publicAuth(auth),
    ssrData: currentlyAiringData,
    fullSchedule,
    ssrError,
    isTokenExpired
  };
};
