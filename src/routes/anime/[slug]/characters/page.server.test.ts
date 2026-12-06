import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * The /anime/[slug]/characters server load: the anime's header, then one page
 * of its cast in one role, both read from the URL. `$lib/server/ssr-graphql`
 * is mocked at the module seam so nothing is fetched; `isNotFoundError` stays
 * real, so the not-found fixture is the shape the federation router produces.
 */

type RequestFn = (document: unknown, variables?: Record<string, unknown>) => Promise<unknown>;

const request = vi.fn<RequestFn>();
const createSSRGraphQLClient = vi.fn<(host: string, cookieHeader: string | null) => unknown>(() => ({
  request,
}));

vi.mock('$lib/server/ssr-graphql', async (importOriginal) => {
  const actual = await importOriginal<typeof import('$lib/server/ssr-graphql')>();
  return {
    ...actual,
    createSSRGraphQLClient: (host: string, cookieHeader: string | null) =>
      createSSRGraphQLClient(host, cookieHeader),
    cookieHeaderFrom: () => 'cookie-header',
  };
});

const { load } = await import('./+page.server');
const { getAnimeHeaderByID, getAnimeHeaderBySlug, queryCharacterPageByAnimeID } = await import(
  '$lib/services/api/graphql/queries'
);

const ID = '11111111-2222-4333-8444-555555555555';

type Loaded = Exclude<Awaited<ReturnType<typeof load>>, void>;

function run(slug: string, search = ''): Promise<Loaded> {
  return load({
    params: { slug },
    url: new URL(`https://weeb.vip/anime/${slug}/characters${search}`),
    locals: { config: { graphql_host: 'https://api.test/graphql' } },
    cookies: {},
  } as never) as Promise<Loaded>;
}

const anime = (overrides: Record<string, unknown> = {}) => ({
  id: 'anime-1',
  slug: 'one-piece',
  titleEn: 'One Piece',
  titleJp: 'ワンピース',
  ...overrides,
});

const castPage = (total: number, page = 1) => ({
  characterPageByAnimeId: {
    total,
    page,
    perPage: 24,
    characters: [{ character: { id: 'c1', name: 'Luffy', role: 'Main' }, staff: [] }],
  },
});

/** Whatever a test throws back: SvelteKit's redirect and error objects. */
async function thrown(promise: Promise<unknown>): Promise<any> {
  try {
    await promise;
  } catch (e) {
    return e;
  }
  throw new Error('expected the load to throw');
}

beforeEach(() => {
  request.mockReset();
  createSSRGraphQLClient.mockClear();
  createSSRGraphQLClient.mockReturnValue({ request });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the cast page load', () => {
  it('asks for page one of the whole cast by default', async () => {
    request.mockResolvedValueOnce({ animeBySlug: anime() }).mockResolvedValueOnce(castPage(1313));

    const result = await run('one-piece');

    expect(request).toHaveBeenNthCalledWith(1, getAnimeHeaderBySlug, { slug: 'one-piece' });
    expect(request).toHaveBeenNthCalledWith(2, queryCharacterPageByAnimeID, {
      animeId: 'anime-1',
      role: 'ALL',
      page: 1,
      perPage: 24,
    });
    expect(result.filter).toBe('all');
    expect(result.cast.total).toBe(1313);
    expect(result.animeTitle).toBe('One Piece');
  });

  it('reads the role and page from the URL', async () => {
    request.mockResolvedValueOnce({ animeBySlug: anime() }).mockResolvedValueOnce(castPage(100, 3));

    const result = await run('one-piece', '?role=Supporting&page=3');

    expect(request.mock.calls[1][1]).toMatchObject({ role: 'SUPPORTING', page: 3 });
    expect(result.filter).toBe('supporting');
  });

  it('treats a nonsense role or page as the defaults rather than failing', async () => {
    request.mockResolvedValueOnce({ animeBySlug: anime() }).mockResolvedValueOnce(castPage(10));

    await run('one-piece', '?role=villains&page=-4');

    expect(request.mock.calls[1][1]).toMatchObject({ role: 'ALL', page: 1 });
  });

  it('sends a page past the end to the last real page, keeping the filter', async () => {
    request.mockResolvedValueOnce({ animeBySlug: anime() }).mockResolvedValueOnce(castPage(50, 9));

    const e = await thrown(run('one-piece', '?role=main&page=9'));

    expect(e.status).toBe(302);
    expect(e.location).toBe('/anime/one-piece/characters?role=main&page=3');
  });

  it('redirects the id form to the slug, carrying the query string', async () => {
    request.mockResolvedValueOnce({ anime: anime() });

    const e = await thrown(run(ID, '?role=minor'));

    expect(request).toHaveBeenCalledWith(getAnimeHeaderByID, { id: ID });
    expect(e.status).toBe(301);
    expect(e.location).toBe('/anime/one-piece/characters?role=minor');
  });

  it('serves the id form of an anime that has no slug yet', async () => {
    request.mockResolvedValueOnce({ anime: anime({ slug: null }) }).mockResolvedValueOnce(castPage(1));

    const result = await run(ID);

    expect(result.cast.characters).toHaveLength(1);
  });

  it('is a 404 when the router reports the anime missing', async () => {
    request.mockRejectedValueOnce({
      message: "Failed to fetch from Subgraph 'anime-api'.",
      response: {
        errors: [
          {
            message: "Failed to fetch from Subgraph 'anime-api'.",
            extensions: { errors: [{ message: 'record not found' }] },
          },
        ],
      },
    });

    const e = await thrown(run('nope'));

    expect(e.status).toBe(404);
  });

  it('renders an error, not a 404, when the gateway fails', async () => {
    request.mockRejectedValueOnce(new Error('gateway down'));

    const result = await run('one-piece');

    expect(result.ssrError).toBe('gateway down');
    expect(result.cast.characters).toEqual([]);
  });
});
