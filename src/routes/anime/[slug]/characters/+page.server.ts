import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import {
  getAnimeHeaderByID,
  getAnimeHeaderBySlug,
  queryCharacterPageByAnimeID,
} from '$lib/services/api/graphql/queries';
import { createSSRGraphQLClient, cookieHeaderFrom, isNotFoundError } from '$lib/server/ssr-graphql';
import { CHARACTER_PAGE_SIZE } from '$lib/services/query-options';
import {
  parseFilter,
  roleParam,
  type CharacterPageResult,
} from '$lib/components/show/CharactersWithStaff';
import { castPageHref } from './AnimeCastPage.bloc.svelte';

/** A v4 UUID, i.e. reached with an id rather than a slug. See ../+page.server.ts. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `?page=`, as a page number: anything that is not a positive integer is 1. */
function parsePage(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 1 ? n : 1;
}

/**
 * The whole cast of one anime, a page at a time.
 *
 * Server-rendered down to the filter chips and the pager, which are links:
 * the page works without a script, and each page is its own URL for the
 * cache (the adapter keys on the query string) and for anyone sharing it.
 * anime-api does the filtering, ordering and paging, so a page is 24 cards
 * however long the cast -- One Piece's is over 1,300.
 */
export const load: PageServerLoad = async ({ params, url, locals, cookies }) => {
  const { slug } = params;
  if (!slug) redirect(302, '/');

  const filter = parseFilter(url.searchParams.get('role'));
  const page = parsePage(url.searchParams.get('page'));

  try {
    const client = createSSRGraphQLClient(locals.config.graphql_host, cookieHeaderFrom(cookies));

    // An id as well as a slug, for the same reason the show page takes one:
    // an anime without a slug yet must still be reachable from its own links.
    let anime: any;
    if (UUID.test(slug)) {
      const byId: any = await client.request(getAnimeHeaderByID, { id: slug });
      anime = byId?.anime;
      if (anime?.slug) redirect(301, `/anime/${anime.slug}/characters${url.search}`);
    } else {
      const bySlug: any = await client.request(getAnimeHeaderBySlug, { slug });
      anime = bySlug?.animeBySlug;
    }
    if (!anime) error(404, 'Anime not found');

    const response: any = await client.request(queryCharacterPageByAnimeID, {
      animeId: anime.id,
      role: roleParam(filter) as any,
      page,
      perPage: CHARACTER_PAGE_SIZE,
    });
    const cast: CharacterPageResult = response?.characterPageByAnimeId ?? {
      total: 0,
      page,
      perPage: CHARACTER_PAGE_SIZE,
      characters: [],
    };

    // A page past the end (a stale link, a hand-typed ?page=99) goes to the
    // last real page rather than rendering an empty grid.
    const lastPage = Math.max(1, Math.ceil(cast.total / CHARACTER_PAGE_SIZE));
    if (page > lastPage) {
      redirect(302, castPageHref(url.pathname, filter, lastPage));
    }

    const title = anime.titleEn || anime.titleJp || 'Anime';

    return {
      anime,
      animeSlug: anime.slug || slug,
      animeTitle: title,
      animeTitleJp: anime.titleJp && anime.titleJp !== title ? anime.titleJp : null,
      // og:image -- see ../news/+page.server.ts for why it is /og/<id>.
      animeImage: `/og/${encodeURIComponent(anime.id)}`,
      filter,
      cast,
      ssrError: null as string | null,
    };
  } catch (e: any) {
    // The redirect and the 404 above are thrown from inside the try.
    if (e?.status) throw e;
    // The router reports a missing record by throwing, not by returning null.
    if (isNotFoundError(e)) error(404, 'Anime not found');
    console.error('[SSR] Failed to load the cast:', e);
    return {
      anime: null as any,
      animeSlug: slug,
      animeTitle: 'Anime',
      animeTitleJp: null as string | null,
      animeImage: '/assets/og-image.jpg',
      filter,
      cast: { total: 0, page, perPage: CHARACTER_PAGE_SIZE, characters: [] } as CharacterPageResult,
      ssrError: e?.message ?? 'Failed to load the cast',
    };
  }
};
