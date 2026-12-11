import { redirect, type Handle } from '@sveltejs/kit';
import { shieldFromRocketLoader } from '$lib/server/rocket-loader';
import { getConfig } from './config/build-time-loader';
import { env } from '$env/dynamic/private';
import { AuthStorage } from '$lib/utils/auth-storage';
import { refreshTokenSSR, isTokenExpired } from '$lib/utils/ssr-token-refresh';
import { clearAuthCookies } from '$lib/server/auth-cookies';
import { version } from '$app/environment';
import {
  EDGE_CACHE_HEADER,
  EDGE_CACHE_REASON_HEADER,
  EDGE_CLIENT_CACHE_CONTROL,
  applyCdnCacheHeaders,
  cdnCacheHeaders,
  edgeCacheFrom,
  edgeCacheMode,
  edgeCacheKey,
  edgeFreshness,
  edgeLookupDecision,
  edgeStoreDecision,
  fromStoredResponse,
  storedAtOf,
  toStoredResponse
} from '$lib/server/edge-cache';

// Config cache for performance
let configData: any = null;

/**
 * Which pages may be cached, in one table rather than scattered across load
 * functions. Nothing is cached unless it matches here: the adapter's default
 * TTL is 0, so a new route stays uncached until it is added deliberately.
 *
 * Note what is deliberately NOT called here: `.public()`. That declares a page
 * identical for every visitor, which puts it in the `pub` segment — and `pub`
 * is served to logged-in users too. Every page below renders watchlist state
 * when there is a session, so the claim would be false and a logged-in visitor
 * would be handed the anonymous render, seeing "not on list" on everything.
 * That is the bug the cookie-forwarding comment in show/[id]/+page.server.ts
 * describes fixing, and it would come straight back.
 *
 * Without `.public()` these land in `anon`: cached from a logged-out render,
 * served only to logged-out visitors, and unreadable by an authenticated
 * request. Logged-in traffic bypasses the cache entirely and is rendered fresh.
 *
 * To get cache hits for logged-in users too, the page has to stop rendering
 * per-user data into its HTML and fetch it after hydration — then, and only
 * then, `.public()` becomes true.
 *
 * ttl/swr drive the adapter's Redis cache, which is what the Knative edge tier
 * serves from, and on the Cloudflare build the Workers Cache API entry kept by
 * $lib/server/edge-cache — same anon-only rule, same numbers. maxAge/sMaxAge
 * drive the response header, aimed at the visitor's browser and at the Knative
 * edge tier only; the Cloudflare build never emits them (see the handler). They stay separate numbers
 * because a browser cache is per-visitor and a shared one is not, so they do
 * not want the same values.
 *
 * On picking a ttl: freshness comes from purging by tag, not from expiry. An
 * entry is Fresh for ttl and Stale for the swr window after it, and a stale
 * serve is fast for the visitor but wakes an SSR pod to revalidate behind it.
 * Staging's first day ran ttl=60 and measured 5 hits against 5 stales — every
 * repeat visit landed after the fresh window had closed, so the pod was woken
 * about as often as with no cache at all and never scaled to zero. A ttl below
 * the real gap between two visits to the same URL buys latency and throws away
 * the scale-to-zero the architecture exists for. Prefer a generous ttl and
 * purge on ingest.
 */
const HOUR = 3600;
const DAY = 24 * HOUR;

const CACHEABLE_ROUTES: Array<{
  pattern: RegExp;
  ttl: number;
  swr: number;
  maxAge: number;
  sMaxAge: number;
  tags: (match: RegExpExecArray) => string[];
}> = [
  // These two are the ones a long ttl actually costs something: both render a
  // window relative to "now" (getCurrentlyAiringWithDates asks for the next
  // seven days), so a half-day-old entry lists episodes that have already
  // aired as upcoming. Hydration corrects it for real visitors — the client
  // refetches — but first paint and crawlers see the stale window. The right
  // fix is the airing sync purging `airing` as it ingests, not a short ttl.
  { pattern: /^\/$/,                    ttl: 12 * HOUR, swr: DAY, maxAge: 300, sMaxAge: 3600, tags: () => ['home'] },
  { pattern: /^\/airing$/,              ttl: 12 * HOUR, swr: DAY, maxAge: 300, sMaxAge: 3600, tags: () => ['airing'] },

  { pattern: /^\/airing\/calendar$/,    ttl: 12 * HOUR, swr: DAY, maxAge: 300, sMaxAge: 1800, tags: () => ['airing'] },

  // Browse pages and the static about page: anonymous and identical for everyone.
  { pattern: /^\/(manga|light-novels)$/, ttl: 12 * HOUR, swr: DAY, maxAge: 300, sMaxAge: 1800, tags: () => ['works'] },
  { pattern: /^\/about$/,               ttl: DAY,       swr: DAY, maxAge: 3600, sMaxAge: 86400, tags: () => ['static'] },
  // Search results are server-rendered now. The adapter keys on path plus the
  // normalised query string, so each distinct search caches on its own; a
  // signed-in visitor never reaches the shared segment.
  { pattern: /^\/search$/,              ttl: HOUR,      swr: 6 * HOUR, maxAge: 60, sMaxAge: 600, tags: () => ['search'] },

  // The signed-out auth forms are static; a signed-in visitor is redirected
  // away above, so the anonymous render is the only one that reaches here.
  { pattern: /^\/auth\/(login|register|password-reset-request|resend-verification|check-email)$/, ttl: DAY, swr: DAY, maxAge: 300, sMaxAge: 3600, tags: () => ['static'] },

  // Past seasons are effectively immutable.
  { pattern: /^\/season\/([^/]+)$/,     ttl: 12 * HOUR, swr: DAY, maxAge: 300, sMaxAge: 1800, tags: (m) => [`season:${m[1]}`] },

  // Synopsis, studio and cast do not change. Episode count does, weekly, for a
  // currently-airing show — purged by `show:<slug>` when the episode sync runs.
  // /show/<id> is a 301 to /anime/<slug> now, and the adapter stores only
  // 200s, so the entries are keyed on the page a visitor actually receives.
  { pattern: /^\/anime\/([^/]+)$/,      ttl: 12 * HOUR, swr: DAY, maxAge: 60,  sMaxAge: 600,  tags: (m) => [`show:${m[1]}`] },
  { pattern: /^\/manga\/([^/]+)$/,      ttl: 12 * HOUR, swr: DAY, maxAge: 60,  sMaxAge: 600,  tags: (m) => [`work:${m[1]}`] },
  { pattern: /^\/series\/([^/]+)$/,     ttl: 12 * HOUR, swr: DAY, maxAge: 60,  sMaxAge: 600,  tags: (m) => [`series:${m[1]}`] },
  { pattern: /^\/people\/([^/]+)$/,     ttl: 12 * HOUR, swr: DAY, maxAge: 300, sMaxAge: 1800, tags: (m) => [`person:${m[1]}`] },

  // News arrives in batches from the ingest, which can purge `news`.
  { pattern: /^\/anime\/([^/]+)\/news$/, ttl: 12 * HOUR, swr: DAY, maxAge: 300, sMaxAge: 1800, tags: (m) => [`show:${m[1]}`, 'news'] },
  // The full cast, one page per URL (role and page are in the query string,
  // which the adapter keys on). A cast changes about as often as the show page.
  { pattern: /^\/anime\/([^/]+)\/characters$/, ttl: 12 * HOUR, swr: DAY, maxAge: 300, sMaxAge: 1800, tags: (m) => [`show:${m[1]}`] }
];

function resizerOff(): boolean {
  return (env.CDN_IMAGE_RESIZE || '').toLowerCase() === 'off';
}

function cachePolicyFor(pathname: string) {
  for (const route of CACHEABLE_ROUTES) {
    const match = route.pattern.exec(pathname);
    if (match) return { ...route, tags: route.tags(match) };
  }
  return null;
}

// refreshTokenSSR was written against Astro's cookie API (get returns
// {value}, set defaults the path) — adapt SvelteKit's cookies to it
function astroStyleCookies(cookies: import('@sveltejs/kit').Cookies) {
  return {
    get(name: string) {
      const value = cookies.get(name);
      return value === undefined ? undefined : { value };
    },
    set(name: string, value: string, options: any = {}) {
      cookies.set(name, value, { path: '/', ...options });
    },
    delete(name: string, options: any = {}) {
      cookies.delete(name, { path: '/', ...options });
    }
  };
}

export const handle: Handle = async ({ event, resolve }) => {
  const { request, url, cookies } = event;

  try {
    if (!configData) {
      configData = await getConfig();
      console.log('[Hooks] Config loaded from build-time import');
      console.log('[Hooks] API Host:', configData?.api_host);
    }
    // CDN_IMAGE_RESIZE=off is the switch for a resizer outage: Cloudflare's
    // monthly cap on unique transformations (ERROR 9422) makes every resized
    // URL fail, and with no script there is no fallback walk. Flipping this
    // in the deployment renders raw object URLs instead, for the server and
    // the client alike, until the cap clears or the plan changes.
    event.locals.config = resizerOff() ? { ...configData, cdn_image_resize: false } : configData;
  } catch (error) {
    console.error('[Hooks] Failed to load config:', error);
    return new Response('Configuration error', { status: 500 });
  }

  // Skip the auth work for static assets. A file that exists never gets here --
  // both adapters serve it before the hook runs -- so what does is a miss, and
  // SvelteKit answers it with the error page. That page's root layout reads
  // locals.config and locals.auth, so both have to be set even on this path:
  // left undefined, every missing .png or .ico (crawlers asking for
  // /favicon.ico, scanners probing /config/*.json) rendered a 500 instead of a
  // 404. Anonymous rather than read from the cookies: a 404 page has nothing
  // to show a signed-in visitor that is worth a token refresh.
  const isStaticAsset = url.pathname.startsWith('/assets/') ||
                        url.pathname.startsWith('/_app/') ||
                        /\.(png|jpg|ico|webp|svg|css|js|json)$/.test(url.pathname);

  if (isStaticAsset) {
    event.locals.auth = {
      isLoggedIn: false,
      authToken: undefined,
      refreshToken: undefined,
      hasAuthToken: false,
      hasRefreshToken: false
    };
    return resolve(event);
  }

  const cookieString = request.headers.get('cookie') || '';

  // Check authentication status from cookies
  const authResult = (() => {
    const isLoggedIn = AuthStorage.isLoggedInFromCookieString(cookieString);
    const tokens = AuthStorage.getTokensFromCookieString(cookieString);
    return { isLoggedIn, tokens };
  })();

  // Token refresh logic - 3 cases
  const hasAccessToken = !!authResult.tokens.authToken;
  const hasRefreshToken = !!authResult.tokens.refreshToken;
  const cookieShim = astroStyleCookies(cookies);

  // Refresh when there's a refresh token and the access token is missing or
  // expired. On a definitive failure (revoked/expired refresh token) clear
  // the auth cookies so we don't blocking-retry a doomed refresh on every
  // subsequent request; leave them on a transient (network/5xx) failure.
  const needsRefresh = hasRefreshToken &&
    (!hasAccessToken || (authResult.tokens.authToken && isTokenExpired(authResult.tokens.authToken)));

  if (needsRefresh) {
    const refreshResult = await refreshTokenSSR(cookieShim, configData?.graphql_host || 'http://localhost:8079');

    if (refreshResult.success) {
      authResult.tokens.authToken = refreshResult.authToken;
      authResult.tokens.refreshToken = refreshResult.refreshToken || authResult.tokens.refreshToken;
      authResult.isLoggedIn = true;
    } else {
      console.error('[Hooks] ❌ Token refresh failed:', refreshResult.error);
      authResult.isLoggedIn = false;
      if (refreshResult.authError) {
        clearAuthCookies(cookies);
        // The cookies are gone as of this response, so what was read off the
        // request is no longer a credential — it is a value the browser is
        // being told to drop. Leaving it on `locals.auth` had downstream
        // loaders branching on `hasRefreshToken` for a token that no longer
        // exists, and kept the request out of the shared cache (see
        // `isAnonymous` below) even though it now renders precisely the
        // anonymous page. Forget it here, in the one place that knows.
        authResult.tokens.authToken = undefined;
        authResult.tokens.refreshToken = undefined;
      }
    }
  } else if (hasAccessToken && authResult.tokens.authToken && isTokenExpired(authResult.tokens.authToken)) {
    // Access token expired and no refresh token available
    authResult.isLoggedIn = false;
  }

  event.locals.auth = {
    isLoggedIn: authResult.isLoggedIn,
    authToken: authResult.tokens.authToken,
    refreshToken: authResult.tokens.refreshToken,
    hasAuthToken: !!authResult.tokens.authToken,
    hasRefreshToken: !!authResult.tokens.refreshToken
  };

  // Handle authentication for protected routes
  //
  // Matched by path segment, not by bare prefix: `/profile` and everything
  // under `/profile/` are login-only, while `/profiles` or a public
  // `/profile-of/:user` are not. A prefix match captured those too. Locking a
  // page down by accident fails in the safe direction, which is exactly why it
  // would have gone unnoticed — the first public route under this prefix would
  // simply have redirected everyone to the login page with no warning.
  const protectedRoutes = ['/profile'];
  const authRoutes = ['/auth/login', '/auth/register'];

  const isUnder = (pathname: string, route: string) =>
    pathname === route || pathname.startsWith(`${route}/`);

  if (protectedRoutes.some(route => isUnder(url.pathname, route)) && !authResult.isLoggedIn) {
    redirect(302, '/auth/login');
  }

  if (authRoutes.some(route => url.pathname === route) && authResult.isLoggedIn) {
    redirect(302, '/profile');
  }

  // This hook runs on every build, Cloudflare included — only platform.cache is
  // adapter-knative's. Presence of it is therefore the signal for whether any of
  // this cache policy applies at all: it gates the response header as well as
  // the directive, so the Cloudflare build emits neither. The Cloudflare build
  // caches signed-out HTML through its own path further down instead, which
  // reads the request's cookies before it looks anything up.
  //
  // Not just tidiness. These values assume a shared cache that keys on auth
  // state — the edge tier segments anon from auth, so an s-maxage there cannot
  // hand a logged-out render to a logged-in visitor. Cloudflare's cache keys on
  // URL and would happily do exactly that. Sending the same numbers to a cache
  // that cannot honour the assumption behind them is how that bug gets written.
  // A visitor who asked to save data gets lighter images (see
  // $lib/stores/image-policy), which makes their HTML differ from everyone
  // else's. Neither cache keys on the header, so their render bypasses both
  // rather than poisoning the shared copy or being served the heavy one.
  const saveData = (request.headers.get('save-data') || '').toLowerCase() === 'on';
  event.locals.saveData = saveData;

  const pageCache = event.platform?.cache;
  const cachePolicy = pageCache && !saveData ? cachePolicyFor(url.pathname) : null;

  // Declared before the render, but the adapter reads the directive back only
  // after the whole response is produced — so this is equivalent to calling it
  // inside a load, and keeps every route's policy in the table above.
  if (cachePolicy) {
    pageCache!.ttl(cachePolicy.ttl).swr(cachePolicy.swr).tag(cachePolicy.tags);
  }

  // Read from the post-refresh state, not from the cookie read at the top of
  // the hook. A request whose refresh was rejected has had its auth cookies
  // deleted by now and renders the anonymous page; judging it by the cookies
  // it arrived with would hand it `private, no-store` and throw away the
  // shared-cache hit it has every right to.
  const isAnonymous =
    !authResult.isLoggedIn && !authResult.tokens.refreshToken && !authResult.tokens.authToken;

  const render = async () =>
    resolve(event, {
      // See rocket-loader.ts: without this, Cloudflare defers the script that
      // starts hydration, and every image on the page waited on that script.
      transformPageChunk: ({ html }) => shieldFromRocketLoader(html)
    });

  const finish = (response: Response) => {
    applyResponseHeaders(response, { cachePolicy, saveData, isAnonymous });
    return response;
  };

  // The Cloudflare build's counterpart to the Redis cache above: signed-out
  // HTML for the same CACHEABLE_ROUTES, either in the Workers Cache API or in
  // the zone's CDN cache in front of Pages, by EDGE_HTML_CACHE. Only where
  // there is no adapter cache (`pageCache` wins if both somehow exist), so the
  // Knative build takes exactly the path it took before. See
  // $lib/server/edge-cache for the two modes, why neither may emit a public
  // Cache-Control, and what keys and excludes an entry.
  const edge = pageCache ? null : edgeCacheFrom(event.platform);
  if (!edge) {
    return finish(await render());
  }

  const mode = edgeCacheMode(env.EDGE_HTML_CACHE);
  // `off` is the pre-cache behaviour: nothing stored anywhere, and HTML keeps
  // whatever Cache-Control it had (none), so the adapter does not store it.
  if (mode === 'off') {
    const response = finish(await render());
    response.headers.set(EDGE_CACHE_HEADER, 'BYPASS');
    response.headers.set(EDGE_CACHE_REASON_HEADER, 'disabled');
    return response;
  }

  const requestUrl = new URL(request.url);
  const edgePolicy = cachePolicyFor(url.pathname);
  const decision = edgeLookupDecision({
    method: request.method,
    requestUrl,
    routeUrl: url,
    headers: request.headers,
    isDataRequest: event.isDataRequest,
    isSubRequest: event.isSubRequest,
    isRemoteRequest: !!(event as { isRemoteRequest?: boolean }).isRemoteRequest,
    saveData,
    policy: edgePolicy
  });

  // The zone cache, not this function, answers a hit in this mode: all that is
  // decided here is whether the render is labelled shareable. Same two
  // decisions as the Cache API path, so the two modes cache the same things.
  if (mode === 'cdn') {
    const response = finish(await render());
    const plan = cdnCacheHeaders({
      lookup: decision,
      store: decision.cacheable
        ? edgeStoreDecision(response, { isAnonymous, refreshed: !!needsRefresh })
        : decision,
      policy: edgePolicy
    });
    return applyCdnCacheHeaders(response, plan);
  }

  if (!decision.cacheable || !edgePolicy) {
    const response = finish(await render());
    response.headers.set(EDGE_CACHE_HEADER, 'BYPASS');
    response.headers.set(EDGE_CACHE_REASON_HEADER, decision.cacheable ? 'route' : decision.reason);
    return response;
  }

  // Past this point the request carries no auth cookie of any name, so no
  // refresh ran and nothing about it is per-visitor except Save-Data, which
  // was excluded above.
  const key = edgeCacheKey(requestUrl, version);
  const refreshed = !!needsRefresh;
  const cache = await edge.open().catch(() => null);

  // `owned`: the caller will not send this response anywhere else, so it is
  // stored as is rather than teed — a teed branch nobody reads would buffer the
  // whole page in memory until the request ends.
  const store = (response: Response, owned = false) => {
    const verdict = edgeStoreDecision(response, { isAnonymous, refreshed });
    if (!verdict.cacheable || !cache) return verdict;
    const copy = toStoredResponse(owned ? response : response.clone(), edgePolicy, Date.now());
    edge.waitUntil(cache.put(key, copy).catch((error) => {
      console.error('[Hooks] edge cache put failed:', error);
    }));
    return verdict;
  };

  const cached = cache ? await cache.match(key).catch(() => undefined) : undefined;
  const now = Date.now();
  const freshness = cached ? edgeFreshness(storedAtOf(cached), now, edgePolicy) : 'expired';

  if (cached && freshness !== 'expired') {
    if (freshness === 'stale') {
      // Serve the stale copy now and re-render behind it. Started here, inside
      // the hook, rather than after returning, so it runs on the same request
      // SvelteKit is still tracking; its response only ever reaches the cache.
      edge.waitUntil(
        render()
          .then((fresh) => store(finish(fresh), true))
          .catch((error) => console.error('[Hooks] edge cache revalidation failed:', error))
      );
    }
    const response = fromStoredResponse(cached, now);
    response.headers.set('Cache-Control', EDGE_CLIENT_CACHE_CONTROL);
    response.headers.set(EDGE_CACHE_HEADER, freshness === 'fresh' ? 'HIT' : 'STALE');
    return response;
  }

  const response = finish(await render());
  const verdict = store(response);
  response.headers.set('Cache-Control', EDGE_CLIENT_CACHE_CONTROL);
  response.headers.set(EDGE_CACHE_HEADER, verdict.cacheable && cache ? 'MISS' : 'BYPASS');
  if (!verdict.cacheable) response.headers.set(EDGE_CACHE_REASON_HEADER, verdict.reason);
  return response;
};

function applyResponseHeaders(
  response: Response,
  opts: {
    cachePolicy: ReturnType<typeof cachePolicyFor>;
    saveData: boolean;
    isAnonymous: boolean;
  }
) {
  const { cachePolicy, saveData, isAnonymous } = opts;
  if (response.headers) {
    // Security headers
    response.headers.set('X-Content-Type-Options', 'nosniff');

    /*
     * Who may frame this site, as an allowlist rather than a flat refusal.
     *
     * This replaces `X-Frame-Options: DENY`, which cannot express "nobody
     * except one origin": its ALLOW-FROM directive was dropped from the spec,
     * and a browser that meets it ignores the whole header rather than honour
     * it. CSP's frame-ancestors is the mechanism that survived, and per CSP
     * Level 3 §6.4.2.2 it "overrides the X-Frame-Options header" — where both
     * are sent, the old one is ignored. Sending both would therefore be
     * contradictory rather than belt-and-braces, so it is deliberately gone.
     *
     * This is not a relaxation. A page with no frame-ancestors at all may be
     * framed by anyone, which is the setup a clickjacking attack wants; this
     * permits exactly two origins and refuses every other site on the internet.
     * jamesat.dev embeds this app as a window on its desktop.
     */
    response.headers.set(
      'Content-Security-Policy',
      "frame-ancestors 'self' https://jamesat.dev"
    );

    response.headers.set('X-XSS-Protection', '1; mode=block');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

    // Cache control: only anonymous HTML may be publicly cached — a
    // logged-in render is personalized and must never land in a shared
    // cache. Static assets are handled by the adapter before this hook.
    //
    // Restricted to 200s to match what the adapter will store. Without that a
    // /anime/<slug> 404 or a /season/<bad> redirect would be handed a public
    // max-age, and this codebase has already had to dig itself out of soft-404s
    // being indexed.
    if (cachePolicy && response.status === 200) {
      response.headers.set(
        'Cache-Control',
        isAnonymous
          ? `public, max-age=${cachePolicy.maxAge}, s-maxage=${cachePolicy.sMaxAge}`
          : 'private, no-store'
      );
    } else if (saveData && response.status === 200) {
      response.headers.set('Cache-Control', 'private, no-store');
    }
  }
}
