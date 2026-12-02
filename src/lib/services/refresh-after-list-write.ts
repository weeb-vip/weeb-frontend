import { browser } from '$app/environment';
import { invalidateAll } from '$app/navigation';
import type { QueryClient } from '@tanstack/svelte-query';

/**
 * Re-read everything a list write can have changed.
 *
 * Invalidating the query cache is not enough on its own. The show page and the
 * homepage render `userAnime` from their server `load` data, and the show
 * page's details query is disabled whenever that data is present, so after an
 * add or a status change there is no query left to refetch and the old status
 * stays on screen. `invalidateAll` re-runs the loaders, which is what moves it.
 */
export async function refreshAfterListWrite(
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
  reload: () => Promise<void> = invalidateAll,
  inBrowser: boolean = browser,
): Promise<void> {
  await queryClient.invalidateQueries();
  if (!inBrowser) return;
  try {
    await reload();
  } catch (error) {
    // The write itself succeeded; a failed re-read must not surface as one.
    console.warn('Failed to reload page data after a list write:', error);
  }
}
