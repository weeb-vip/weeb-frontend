/**
 * The signed-in visitor's own record, held once in the query cache.
 *
 * It used to live under two keys (`['user']` and `['svelte','users','user']`),
 * one of them with no staleTime of its own, and the analytics path fetched it a
 * third time outside the cache, so a signed-in page load asked the user service
 * the same question several times. Now there is one key, one staleTime and one
 * set of options, and the record the root layout's server load already fetched
 * is written into the cache before anything mounts.
 *
 * Two shapes can sit under the key:
 *   - the full `UserDetails` row (what `getUserDetails` and the update mutation
 *     return), which always carries `email`, null or not;
 *   - the SSR summary (`ServerUser`): the few fields the header's account slot
 *     reads, never the email or sessions, because load data is serialized
 *     into the page HTML.
 * The header, drawer and analytics are content with either. Surfaces that edit
 * or show the whole profile use `fullCurrentUserQueryOptions()`, which treats
 * a summary as stale so they fetch the row they need.
 */
import type { QueryClient, Query } from '@tanstack/svelte-query';
import type { ServerUser } from '$lib/stores/server-auth';
import { CURRENT_USER_KEY } from './current-user-key';
import { getUser } from './query-options';

export { CURRENT_USER_KEY };

/** How long the record counts as fresh. A new observer within this costs nothing. */
export const CURRENT_USER_STALE_TIME = 5 * 60 * 1000;

/** The full row, as `getUserDetails` returns it. */
export type CurrentUser = Awaited<ReturnType<ReturnType<typeof getUser>['queryFn']>>;

/** Either shape the cache may hold. */
export type CachedCurrentUser = CurrentUser | ServerUser;

/**
 * True for the SSR summary (or anything else written without the full row).
 * The full row always selects `email`, so its absence is the tell.
 */
export function isUserSummary(user: unknown): boolean {
  return !!user && typeof user === 'object' && !('email' in user);
}

/** Retry once on a transient failure; never on an auth failure. */
function retryCurrentUser(failureCount: number, error: any): boolean {
  if (error?.status === 401 || error?.status === 403) return false;
  if (error?.message?.includes('Access denied')) return false;
  return failureCount < 1;
}

/**
 * The options every reader of the current user builds its query from: the
 * header, the drawer, the session bootstrap and analytics. Same key, same
 * staleTime, so mounting one more of them is a cache read, and two mounting at
 * once share one request.
 */
export function currentUserQueryOptions(enabled: boolean = true) {
  return {
    queryKey: CURRENT_USER_KEY,
    queryFn: (): Promise<CachedCurrentUser> => getUser().queryFn(),
    enabled,
    staleTime: CURRENT_USER_STALE_TIME,
    retry: retryCurrentUser,
  };
}

/**
 * For surfaces that need the whole row (the profile page, the settings form):
 * the same query, but a cached summary counts as stale, so mounting fetches
 * the full record once and every other reader gets it too.
 */
export function fullCurrentUserQueryOptions() {
  return {
    ...currentUserQueryOptions(),
    staleTime: (query: Query<any, any, any, any>) =>
      isUserSummary(query.state.data) ? 0 : CURRENT_USER_STALE_TIME,
  };
}

/**
 * Write a record the server already fetched into the cache, so nothing on the
 * client asks for it again until it goes stale.
 *
 * Never replaces a full row with a summary: the summary is the lesser of the
 * two, and a full row already cached is at least as fresh as what this page
 * load carried. Returns whether it wrote.
 */
export function seedCurrentUser(
  client: Pick<QueryClient, 'getQueryData' | 'setQueryData'>,
  user: CachedCurrentUser | null | undefined,
  updatedAt: number = Date.now(),
): boolean {
  if (!user || !(user as { id?: unknown }).id) return false;
  const cached = client.getQueryData(CURRENT_USER_KEY);
  if (cached && !isUserSummary(cached) && isUserSummary(user)) return false;
  client.setQueryData(CURRENT_USER_KEY, user, { updatedAt });
  return true;
}

/** Drop the record on sign-out, so the next person signed in in this tab never sees it. */
export function forgetCurrentUser(client: Pick<QueryClient, 'removeQueries'>): void {
  client.removeQueries({ queryKey: CURRENT_USER_KEY });
}
