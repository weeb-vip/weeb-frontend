import type { PageServerLoad } from './$types';
import { hourFloored, HOUR_MS } from '$lib/utils/cacheable-time';
import { makeSSRFetcher, loggedOutAuth, publicAuth, getCurrentSeason, cookieHeaderFrom } from '$lib/server/ssr-graphql';
import {
  getHomePageData,
  getCurrentlyAiringWithDates,
  getSeasonalAnime,
  getCurrentlyPublishingWorks
} from '$lib/services/api/graphql/queries';

export const load: PageServerLoad = async ({ locals, cookies }) => {
  const { auth, config } = locals;
  const cookieHeader = cookieHeaderFrom(cookies);
  const currentSeason = getCurrentSeason();

  let homeData: any = null;
  let currentlyAiringData: any = null;
  let seasonalData: any = null;
  let publishingWorksData: any = null;
  let ssrError: string | null = null;

  const fetcher = makeSSRFetcher(config.graphql_host, cookieHeader);

  try {
    // Hour-floored so every render asks the same URL and Cloudflare can share it.
    const defaultStartDate = hourFloored(-HOUR_MS);

    const [homeResult, currentlyAiringResult, seasonalResult, publishingWorksResult] = await Promise.allSettled([
      fetcher.fetchWithFallback(getHomePageData, { limit: 20 }, 'home data'),
      fetcher.fetchWithFallback(getCurrentlyAiringWithDates, {
        input: { startDate: defaultStartDate, endDate: null, daysInFuture: 7 },
        limit: 10
      }, 'currently airing data'),
      fetcher.fetchWithFallback(getSeasonalAnime, { season: currentSeason, limit: 14 }, 'seasonal data'),
      // Alongside the rest rather than after them: it is an independent shelf,
      // and settling it in the same batch keeps it off the critical path.
      fetcher.fetchWithFallback(getCurrentlyPublishingWorks, { limit: 14 }, 'publishing works')
    ]);

    homeData = homeResult.status === 'fulfilled' ? homeResult.value : null;
    currentlyAiringData = currentlyAiringResult.status === 'fulfilled' ? currentlyAiringResult.value : null;
    seasonalData = seasonalResult.status === 'fulfilled' ? seasonalResult.value : null;
    publishingWorksData = publishingWorksResult.status === 'fulfilled' ? publishingWorksResult.value : null;
  } catch (error) {
    console.error('[SSR] Failed to create GraphQL client:', error);
    ssrError = 'Failed to load data';
  }

  // Nothing at all came back, which is a failure rather than an empty
  // catalogue. fetchWithFallback swallows every error and answers null, and
  // Promise.allSettled never rejects, so without this check the catch above can
  // only fire on a synchronous throw and a total outage renders as a homepage
  // with nothing on it and no error to explain it. Checked as "nothing
  // arrived", not "something is missing": one quiet shelf is still a page.
  // Same rule as loadWorksBrowse.
  if (!ssrError && !homeData && !currentlyAiringData && !seasonalData && !publishingWorksData) {
    ssrError = 'Failed to load data';
  }

  const isTokenExpired = fetcher.wasTokenExpired();
  const effectiveAuth = isTokenExpired ? loggedOutAuth() : publicAuth(auth);

  return {
    auth: effectiveAuth,
    homeData,
    currentlyAiringData,
    seasonalData,
    publishingWorksData,
    currentSeason,
    ssrError,
    isTokenExpired
  };
};
