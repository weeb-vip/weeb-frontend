/**
 * Signed-out HTML cached at the Cloudflare edge, for the Cloudflare Pages build.
 *
 * The Knative build caches pages in the adapter's Redis tier, driven by
 * `platform.cache`. Cloudflare Pages has no such thing, so there every page
 * was rendered fresh: ~650ms warm for the signed-out homepage, nearly all of
 * it GraphQL round trips from the visitor's colo to the gateway in Helsinki.
 * This module is the Cloudflare counterpart, built on the Workers Cache API
 * and used from `handle` in hooks.server.ts.
 *
 * Why the Cache API and not `Cache-Control: s-maxage`:
 *
 *   A header-driven cache keys on the URL and nothing else. adapter-cloudflare's
 *   own worker makes that concrete: it looks every request up in
 *   `caches.default` by its bare URL *before* SvelteKit (and so this hook) ever
 *   runs, and stores any response under 400 that carries a non-private
 *   Cache-Control. Emit `public, s-maxage` on the anonymous render and the next
 *   visitor to that URL gets it, signed in or not, without a single line of our
 *   code running to stop it. Here the lookup happens inside `handle`, after the
 *   request's cookies have been read, so a signed-in request never reaches the
 *   cache at all.
 *
 * Isolation from that adapter-level cache is therefore the whole point, and
 * it is kept two ways: entries live in a named cache (`caches.open`), which the
 * adapter never reads, under a synthetic key path no real request is routed
 * to; and every response this path returns carries `Cache-Control: private`,
 * which the adapter's own store refuses.
 *
 * What is decided here, as pure functions so they can be tested without a
 * Workers runtime:
 *
 *   - `edgeLookupDecision`: may this request be answered from, or stored into,
 *     the shared cache at all?
 *   - `edgeStoreDecision`: may this rendered response be stored?
 *   - `edgeCacheKey`: what the entry is keyed on.
 *   - `edgeFreshness`: fresh, stale (serve and revalidate), or expired, from the
 *     policy table's ttl/swr. The Cache API ignores stale-while-revalidate, so
 *     the window is tracked here with a stored-at timestamp.
 */
import {
  ACCESS_TOKEN_COOKIE_NAMES,
  LEGACY_SESSION_COOKIE_NAMES,
  REFRESH_TOKEN_COOKIE_NAMES
} from '$lib/utils/auth-cookie-names';

export const EDGE_CACHE_HEADER = 'x-weeb-cache';
export const EDGE_CACHE_REASON_HEADER = 'x-weeb-cache-reason';
const STORED_AT_HEADER = 'x-weeb-cache-stored-at';
const EDGE_CACHE_NAME = 'weeb-anon-html';
const KEY_PREFIX = '/__weeb-anon-html';

export type EdgeCacheStatus = 'HIT' | 'STALE' | 'MISS' | 'BYPASS';

export interface EdgeCachePolicy {
  ttl: number;
  swr: number;
  tags: string[];
}

/**
 * Every cookie name that means "this visitor may be signed in". Presence is
 * enough — the value is not inspected, so an empty, expired or malformed token
 * still bypasses. Judging validity here would mean a refresh could run on a
 * request we had already decided to answer from the shared cache.
 *
 * Compared case-insensitively: the app only writes these exact spellings, but
 * a false bypass costs one render and a false hit costs a signed-in visitor
 * the anonymous page.
 */
const SESSION_COOKIE_NAMES: ReadonlySet<string> = new Set(
  [...ACCESS_TOKEN_COOKIE_NAMES, ...REFRESH_TOKEN_COOKIE_NAMES, ...LEGACY_SESSION_COOKIE_NAMES].map(
    (name) => name.toLowerCase()
  )
);

export function hasSessionCookie(cookieHeader: string | null | undefined): boolean {
  if (!cookieHeader) return false;
  for (const pair of cookieHeader.split(';')) {
    const eq = pair.indexOf('=');
    const name = (eq === -1 ? pair : pair.slice(0, eq)).trim().toLowerCase();
    if (name && SESSION_COOKIE_NAMES.has(name)) return true;
  }
  return false;
}

export type EdgeDecision = { cacheable: true } | { cacheable: false; reason: string };

export interface EdgeRequestFacts {
  method: string;
  /** The URL the browser asked for. */
  requestUrl: URL;
  /** `event.url`: SvelteKit rewrites it for data and remote-function requests. */
  routeUrl: URL;
  headers: Headers;
  isDataRequest: boolean;
  isSubRequest: boolean;
  isRemoteRequest: boolean;
  /** The visitor sent `Save-Data: on`; their HTML carries lighter images. */
  saveData: boolean;
  /** The CACHEABLE_ROUTES entry for the path, or null. */
  policy: EdgeCachePolicy | null;
}

/**
 * Whether a request may be served from, or contribute to, the shared cache.
 * Decided before anything renders, from what the request arrived with.
 */
export function edgeLookupDecision(f: EdgeRequestFacts): EdgeDecision {
  if (f.method !== 'GET') return { cacheable: false, reason: 'method' };
  // `/x/__data.json` arrives with event.url.pathname === '/x', so it would
  // match the page's policy; the HTML entry must never answer it.
  if (f.isDataRequest) return { cacheable: false, reason: 'data-request' };
  if (f.isSubRequest) return { cacheable: false, reason: 'sub-request' };
  if (f.isRemoteRequest) return { cacheable: false, reason: 'remote-request' };
  // Belt to the three braces above: anything whose route URL is not the URL
  // that was requested is some internal rewrite this module does not know.
  if (f.requestUrl.pathname !== f.routeUrl.pathname) {
    return { cacheable: false, reason: 'rewritten-path' };
  }
  if (hasSessionCookie(f.headers.get('cookie'))) return { cacheable: false, reason: 'auth-cookie' };
  if (f.headers.has('authorization')) return { cacheable: false, reason: 'authorization' };
  if (f.saveData) return { cacheable: false, reason: 'save-data' };
  if (!f.policy) return { cacheable: false, reason: 'route' };
  return { cacheable: true };
}

export interface EdgeRenderFacts {
  /** The post-refresh `isAnonymous` from hooks.server.ts. */
  isAnonymous: boolean;
  /** A token refresh ran during this request. */
  refreshed: boolean;
}

/** Whether a freshly rendered response may be written to the shared cache. */
export function edgeStoreDecision(response: Response, f: EdgeRenderFacts): EdgeDecision {
  if (!f.isAnonymous) return { cacheable: false, reason: 'signed-in' };
  if (f.refreshed) return { cacheable: false, reason: 'refreshed' };
  if (response.status !== 200) return { cacheable: false, reason: 'status' };
  if (response.headers.has('set-cookie')) return { cacheable: false, reason: 'set-cookie' };
  const type = (response.headers.get('content-type') || '').toLowerCase();
  if (!type.startsWith('text/html')) return { cacheable: false, reason: 'content-type' };
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (/\b(private|no-store)\b/.test(cacheControl)) {
    return { cacheable: false, reason: 'cache-control' };
  }
  if ((response.headers.get('vary') || '').includes('*')) return { cacheable: false, reason: 'vary' };
  return { cacheable: true };
}

/**
 * The cache key: origin, build version, path and the query string exactly as
 * sent.
 *
 * - The origin keeps staging, preview and production hostnames apart.
 * - The version keeps a deploy from serving HTML that references the previous
 *   build's /_app/immutable chunks, and covers per-deployment env such as
 *   CDN_IMAGE_RESIZE.
 * - The query string is not normalised or stripped: search, sort, page and
 *   role all change the render, and a page that echoes its own URL would make
 *   even parameter order visible. A split cache costs hit rate; a merged one
 *   could hand one visitor another's variant.
 * - Nothing else varies an anonymous render: Save-Data, the one header that
 *   does (image policy), bypasses the cache entirely, and auth cookies are
 *   excluded before lookup.
 */
export function edgeCacheKey(requestUrl: URL, version: string): string {
  const key = new URL(requestUrl.origin);
  key.pathname = `${KEY_PREFIX}/${encodeURIComponent(version)}${requestUrl.pathname}`;
  key.search = requestUrl.search;
  return key.toString();
}

export type EdgeFreshness = 'fresh' | 'stale' | 'expired';

export function edgeFreshness(
  storedAt: number,
  now: number,
  policy: Pick<EdgeCachePolicy, 'ttl' | 'swr'>
): EdgeFreshness {
  if (!Number.isFinite(storedAt) || storedAt > now) return 'expired';
  const age = (now - storedAt) / 1000;
  if (age < policy.ttl) return 'fresh';
  if (age < policy.ttl + policy.swr) return 'stale';
  return 'expired';
}

export function storedAtOf(cached: Response): number {
  return Number(cached.headers.get(STORED_AT_HEADER));
}

/**
 * The copy written to the cache. Kept for ttl + swr (the Cache API reads only
 * Cache-Control), tagged for purge-by-tag, and stamped so the stale window can
 * be measured on the way back out.
 */
export function toStoredResponse(
  response: Response,
  policy: EdgeCachePolicy,
  now: number
): Response {
  const stored = new Response(response.body, response);
  stored.headers.set('Cache-Control', `public, max-age=${policy.ttl + policy.swr}`);
  if (policy.tags.length) stored.headers.set('Cache-Tag', policy.tags.join(','));
  stored.headers.set(STORED_AT_HEADER, String(now));
  stored.headers.delete(EDGE_CACHE_HEADER);
  stored.headers.delete(EDGE_CACHE_REASON_HEADER);
  return stored;
}

/** A cached entry turned back into a response we may set headers on. */
export function fromStoredResponse(cached: Response, now: number): Response {
  const response = new Response(cached.body, cached);
  const storedAt = storedAtOf(cached);
  response.headers.delete(STORED_AT_HEADER);
  response.headers.delete('Cache-Tag');
  if (Number.isFinite(storedAt) && storedAt <= now) {
    response.headers.set('Age', String(Math.floor((now - storedAt) / 1000)));
  }
  return response;
}

/**
 * The response header for anything this path answers (HIT, STALE or MISS).
 * `private` stops adapter-cloudflare's worker from writing the response into
 * `caches.default` under the bare URL, where it would be served before this
 * hook runs — to signed-in visitors too. `no-cache` keeps browsers asking,
 * which is what they effectively did before (the HTML carried no validator).
 */
export const EDGE_CLIENT_CACHE_CONTROL = 'private, no-cache';

/** Minimal structural view of adapter-cloudflare's `platform`. */
interface CacheLike {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}

export interface EdgeCacheHandle {
  open(): Promise<CacheLike>;
  waitUntil(promise: Promise<unknown>): void;
}

/**
 * The Cache API and waitUntil from adapter-cloudflare's platform, or null on
 * any other platform (adapter-knative, vite dev without the Cloudflare
 * adapter, tests that pass nothing).
 */
export function edgeCacheFrom(platform: unknown): EdgeCacheHandle | null {
  const p = platform as
    | {
        caches?: { open?: (name: string) => Promise<CacheLike> };
        ctx?: { waitUntil?: (promise: Promise<unknown>) => void };
        context?: { waitUntil?: (promise: Promise<unknown>) => void };
      }
    | undefined;
  const caches = p?.caches;
  const ctx = p?.ctx ?? p?.context;
  if (typeof caches?.open !== 'function' || typeof ctx?.waitUntil !== 'function') return null;
  return {
    open: () => caches.open!(EDGE_CACHE_NAME),
    waitUntil: (promise) => ctx.waitUntil!(promise)
  };
}
