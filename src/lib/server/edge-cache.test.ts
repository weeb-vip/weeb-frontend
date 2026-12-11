/**
 * @vitest-environment node
 *
 * The decisions behind the Cloudflare edge cache, without a Workers runtime.
 * hooks.server.test.ts drives the same code through `handle`; this file pins
 * each rule on its own so a regression names the rule it broke.
 */
import { describe, it, expect } from 'vitest';
import {
  ACCESS_TOKEN_COOKIE_NAMES,
  LEGACY_SESSION_COOKIE_NAMES,
  REFRESH_TOKEN_COOKIE_NAMES
} from '$lib/utils/auth-cookie-names';
import {
  ANON_HTML_CACHE_TAG,
  CDN_CACHE_CONTROL_HEADER,
  applyCdnCacheHeaders,
  cdnCacheHeaders,
  edgeCacheFrom,
  edgeCacheMode,
  edgeCacheKey,
  edgeFreshness,
  edgeLookupDecision,
  edgeStoreDecision,
  fromStoredResponse,
  hasSessionCookie,
  storedAtOf,
  toStoredResponse,
  type EdgeRequestFacts
} from './edge-cache';

const POLICY = { ttl: 600, swr: 3600, tags: ['home'] };

function facts(overrides: Partial<EdgeRequestFacts> & { cookie?: string; path?: string } = {}): EdgeRequestFacts {
  const { cookie, path = '/', ...rest } = overrides;
  const url = new URL(`https://weeb.vip${path}`);
  const headers = new Headers(cookie ? { cookie } : {});
  return {
    method: 'GET',
    requestUrl: url,
    routeUrl: new URL(url),
    headers,
    isDataRequest: false,
    isSubRequest: false,
    isRemoteRequest: false,
    saveData: false,
    policy: POLICY,
    ...rest
  };
}

function html(init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has('content-type')) headers.set('content-type', 'text/html; charset=utf-8');
  return new Response('<html>anon</html>', { status: 200, ...init, headers });
}

const ANON = { isAnonymous: true, refreshed: false };

const ALL_SESSION_NAMES = [
  ...ACCESS_TOKEN_COOKIE_NAMES,
  ...REFRESH_TOKEN_COOKIE_NAMES,
  ...LEGACY_SESSION_COOKIE_NAMES
];

describe('hasSessionCookie', () => {
  it.each(ALL_SESSION_NAMES)('sees %s', (name) => {
    expect(hasSessionCookie(`ph_id=abc; ${name}=x`)).toBe(true);
  });

  it('counts a present but empty value', () => {
    expect(hasSessionCookie('auth_token=')).toBe(true);
  });

  it('ignores case', () => {
    expect(hasSessionCookie('Refresh_Token=x')).toBe(true);
  });

  it('is false for no cookies and for unrelated ones', () => {
    expect(hasSessionCookie(null)).toBe(false);
    expect(hasSessionCookie('')).toBe(false);
    expect(hasSessionCookie('ph_posthog=1; theme=dark')).toBe(false);
  });

  it('does not match a name that merely contains a session name', () => {
    expect(hasSessionCookie('my_auth_token_hint=1; users=2')).toBe(false);
  });
});

describe('edgeLookupDecision', () => {
  it('a signed-out GET of a cacheable route is cacheable', () => {
    expect(edgeLookupDecision(facts())).toEqual({ cacheable: true });
  });

  it('unrelated cookies (analytics) do not prevent caching', () => {
    expect(edgeLookupDecision(facts({ cookie: 'ph_phc_x_posthog=%7B%7D' }))).toEqual({ cacheable: true });
  });

  it.each(ALL_SESSION_NAMES)('any auth cookie (%s) bypasses', (name) => {
    expect(edgeLookupDecision(facts({ cookie: `${name}=whatever` }))).toEqual({
      cacheable: false,
      reason: 'auth-cookie'
    });
  });

  it('an Authorization header bypasses', () => {
    const f = facts();
    f.headers.set('authorization', 'Bearer x');
    expect(edgeLookupDecision(f)).toMatchObject({ cacheable: false, reason: 'authorization' });
  });

  it.each(['POST', 'HEAD', 'PUT', 'DELETE'])('%s bypasses', (method) => {
    expect(edgeLookupDecision(facts({ method }))).toMatchObject({ cacheable: false, reason: 'method' });
  });

  it('a route outside CACHEABLE_ROUTES bypasses', () => {
    expect(edgeLookupDecision(facts({ path: '/profile', policy: null }))).toMatchObject({
      cacheable: false,
      reason: 'route'
    });
  });

  it('Save-Data bypasses', () => {
    expect(edgeLookupDecision(facts({ saveData: true }))).toMatchObject({
      cacheable: false,
      reason: 'save-data'
    });
  });

  it('a __data.json request bypasses even though its route URL matches the page', () => {
    const f = facts({ path: '/anime/frieren/__data.json', isDataRequest: true });
    f.routeUrl = new URL('https://weeb.vip/anime/frieren');
    expect(edgeLookupDecision(f)).toMatchObject({ cacheable: false, reason: 'data-request' });
  });

  it('sub-requests and remote-function requests bypass', () => {
    expect(edgeLookupDecision(facts({ isSubRequest: true }))).toMatchObject({ reason: 'sub-request' });
    expect(edgeLookupDecision(facts({ isRemoteRequest: true }))).toMatchObject({ reason: 'remote-request' });
  });

  it('a route URL that differs from the requested URL bypasses', () => {
    const f = facts({ path: '/x' });
    f.routeUrl = new URL('https://weeb.vip/');
    expect(edgeLookupDecision(f)).toMatchObject({ cacheable: false, reason: 'rewritten-path' });
  });
});

describe('edgeStoreDecision', () => {
  it('stores an anonymous 200 HTML render', () => {
    expect(edgeStoreDecision(html(), ANON)).toEqual({ cacheable: true });
  });

  it('never stores a response that sets a cookie', () => {
    const response = html({ headers: { 'set-cookie': 'auth_token=; Max-Age=0' } });
    expect(edgeStoreDecision(response, ANON)).toMatchObject({ cacheable: false, reason: 'set-cookie' });
  });

  it('never stores a signed-in render', () => {
    expect(edgeStoreDecision(html(), { isAnonymous: false, refreshed: false })).toMatchObject({
      cacheable: false,
      reason: 'signed-in'
    });
  });

  it('never stores a render that followed a token refresh', () => {
    expect(edgeStoreDecision(html(), { isAnonymous: true, refreshed: true })).toMatchObject({
      cacheable: false,
      reason: 'refreshed'
    });
  });

  it.each([301, 302, 404, 500])('does not store a %i', (status) => {
    expect(edgeStoreDecision(html({ status }), ANON)).toMatchObject({ cacheable: false, reason: 'status' });
  });

  it('does not store non-HTML', () => {
    const response = new Response('{}', { headers: { 'content-type': 'application/json' } });
    expect(edgeStoreDecision(response, ANON)).toMatchObject({ reason: 'content-type' });
  });

  it.each(['private, no-store', 'no-store', 'private'])('respects Cache-Control: %s', (cc) => {
    expect(edgeStoreDecision(html({ headers: { 'cache-control': cc } }), ANON)).toMatchObject({
      reason: 'cache-control'
    });
  });

  it('does not store Vary: *', () => {
    expect(edgeStoreDecision(html({ headers: { vary: '*' } }), ANON)).toMatchObject({ reason: 'vary' });
  });
});

describe('edgeCacheKey', () => {
  const key = (u: string, v = 'v1.2.3') => edgeCacheKey(new URL(u), v);

  it('keeps the path and the exact query string', () => {
    expect(key('https://weeb.vip/search?q=frieren&page=2')).toBe(
      'https://weeb.vip/__weeb-anon-html/v1.2.3/search?q=frieren&page=2'
    );
  });

  it('separates query variants, including parameter order', () => {
    const a = key('https://weeb.vip/search?q=a');
    expect(key('https://weeb.vip/search?q=b')).not.toBe(a);
    expect(key('https://weeb.vip/search')).not.toBe(a);
    expect(key('https://weeb.vip/search?q=a&page=1')).not.toBe(key('https://weeb.vip/search?page=1&q=a'));
  });

  it('separates hosts and build versions', () => {
    const a = key('https://weeb.vip/');
    expect(key('https://staging.weeb.vip/')).not.toBe(a);
    expect(key('https://weeb.vip/', 'v1.2.4')).not.toBe(a);
  });

  it('drops the fragment and never equals the URL a visitor requests', () => {
    expect(key('https://weeb.vip/about#team')).toBe('https://weeb.vip/__weeb-anon-html/v1.2.3/about');
    expect(key('https://weeb.vip/about')).not.toBe('https://weeb.vip/about');
  });

  it('cannot be escaped by a version containing a slash', () => {
    expect(key('https://weeb.vip/', 'a/../b')).toBe('https://weeb.vip/__weeb-anon-html/a%2F..%2Fb/');
  });
});

describe('edgeFreshness', () => {
  const t0 = 1_000_000_000_000;

  it('is fresh within ttl, stale within ttl + swr, expired after', () => {
    expect(edgeFreshness(t0, t0 + 599_000, POLICY)).toBe('fresh');
    expect(edgeFreshness(t0, t0 + 600_000, POLICY)).toBe('stale');
    expect(edgeFreshness(t0, t0 + 4_199_000, POLICY)).toBe('stale');
    expect(edgeFreshness(t0, t0 + 4_200_000, POLICY)).toBe('expired');
  });

  it('treats a missing or future timestamp as expired', () => {
    expect(edgeFreshness(NaN, t0, POLICY)).toBe('expired');
    expect(edgeFreshness(t0 + 1, t0, POLICY)).toBe('expired');
  });
});

describe('stored response round trip', () => {
  it('stores for ttl + swr with tags and a timestamp, and strips them on the way out', async () => {
    const stored = toStoredResponse(html({ headers: { 'x-weeb-cache': 'MISS' } }), POLICY, 5_000);
    expect(stored.headers.get('cache-control')).toBe('public, max-age=4200');
    expect(stored.headers.get('cache-tag')).toBe('home');
    expect(storedAtOf(stored)).toBe(5_000);
    expect(stored.headers.has('x-weeb-cache')).toBe(false);

    const served = fromStoredResponse(stored, 65_000);
    expect(served.headers.get('age')).toBe('60');
    expect(served.headers.has('x-weeb-cache-stored-at')).toBe(false);
    expect(served.headers.has('cache-tag')).toBe(false);
    expect(await served.text()).toBe('<html>anon</html>');
  });
});

describe('edgeCacheFrom', () => {
  it('is null without the Cloudflare platform', () => {
    expect(edgeCacheFrom(undefined)).toBeNull();
    expect(edgeCacheFrom({ cache: {} })).toBeNull();
    expect(edgeCacheFrom({ caches: { open: async () => ({}) } })).toBeNull();
  });

  it('uses ctx, falling back to the deprecated context', () => {
    const waitUntil = () => {};
    const caches = { open: async () => ({}) as any };
    expect(edgeCacheFrom({ caches, ctx: { waitUntil } })).not.toBeNull();
    expect(edgeCacheFrom({ caches, context: { waitUntil } })).not.toBeNull();
  });
});

describe('edgeCacheMode', () => {
  it.each(['cdn', 'CDN', ' cdn '])('reads %j as cdn', (raw) => {
    expect(edgeCacheMode(raw)).toBe('cdn');
  });

  it.each(['off', 'cache-api'])('reads %s as itself', (raw) => {
    expect(edgeCacheMode(raw)).toBe(raw);
  });

  it.each([undefined, null, '', 'yes', 'cdn-ish', 'true'])(
    'falls back to cache-api for %j, never to cdn',
    (raw) => {
      expect(edgeCacheMode(raw)).toBe('cache-api');
    }
  );
});

describe('cdnCacheHeaders', () => {
  const ok = { cacheable: true } as const;

  function plan(f: EdgeRequestFacts, response: Response = html(), render = ANON) {
    const lookup = edgeLookupDecision(f);
    return cdnCacheHeaders({
      lookup,
      store: lookup.cacheable ? edgeStoreDecision(response, render) : lookup,
      policy: f.policy
    });
  }

  it('makes an anonymous GET of a listed route shareable at the CDN only', () => {
    expect(plan(facts())).toEqual({
      cacheControl: 'private, no-cache',
      cdnCacheControl: 'public, max-age=600, stale-while-revalidate=3600',
      cacheTag: `home,${ANON_HTML_CACHE_TAG}`,
      status: 'CDN',
      reason: null
    });
  });

  it('takes ttl and swr from the policy it is given', () => {
    const result = cdnCacheHeaders({
      lookup: ok,
      store: ok,
      policy: { ttl: 43200, swr: 86400, tags: ['airing'] }
    });
    expect(result.cdnCacheControl).toBe('public, max-age=43200, stale-while-revalidate=86400');
    expect(result.cacheTag).toBe(`airing,${ANON_HTML_CACHE_TAG}`);
  });

  it('never tells the browser or the adapter the page is public', () => {
    // adapter-cloudflare stores anything whose Cache-Control lacks
    // private/no-cache/no-store in caches.default and replays it to everyone.
    expect(plan(facts()).cacheControl).toMatch(/\bprivate\b/);
  });

  it('does not repeat a tag the route already carries', () => {
    const result = cdnCacheHeaders({
      lookup: ok,
      store: ok,
      policy: { ttl: 1, swr: 1, tags: [ANON_HTML_CACHE_TAG] }
    });
    expect(result.cacheTag).toBe(ANON_HTML_CACHE_TAG);
  });

  it.each(ALL_SESSION_NAMES)('pins a request carrying %s to private, no-store', (name) => {
    expect(plan(facts({ cookie: `${name}=x` }))).toMatchObject({
      cacheControl: 'private, no-store',
      cdnCacheControl: null,
      cacheTag: null,
      status: 'BYPASS',
      reason: 'auth-cookie'
    });
  });

  it.each([
    ['Authorization', { headers: new Headers({ authorization: 'Bearer x' }) }, 'authorization'],
    ['Save-Data', { saveData: true }, 'save-data']
  ] as const)('pins %s to private, no-store', (_label, overrides, reason) => {
    expect(plan(facts(overrides))).toMatchObject({
      cacheControl: 'private, no-store',
      cdnCacheControl: null,
      status: 'BYPASS',
      reason
    });
  });

  it.each([
    ['signed in after all', { isAnonymous: false, refreshed: false }, 'signed-in'],
    ['refreshed on this request', { isAnonymous: true, refreshed: true }, 'refreshed']
  ] as const)('pins a render %s to private, no-store', (_label, render, reason) => {
    expect(plan(facts(), html(), render)).toMatchObject({
      cacheControl: 'private, no-store',
      cdnCacheControl: null,
      reason
    });
  });

  it('pins a render that sets a cookie to private, no-store', () => {
    const response = html({ headers: { 'set-cookie': 'a=b' } });
    expect(plan(facts(), response)).toMatchObject({
      cacheControl: 'private, no-store',
      cdnCacheControl: null,
      reason: 'set-cookie'
    });
  });

  it.each([
    ['a POST', { method: 'POST' }, 'method'],
    ['a __data.json request', { isDataRequest: true }, 'data-request'],
    ['a sub-request', { isSubRequest: true }, 'sub-request'],
    ['a remote-function request', { isRemoteRequest: true }, 'remote-request'],
    ['an unlisted route', { policy: null }, 'route']
  ] as const)(
    'leaves %s with its own Cache-Control and no CDN directive',
    (_label, overrides, reason) => {
      expect(plan(facts(overrides))).toEqual({
        cacheControl: null,
        cdnCacheControl: null,
        cacheTag: null,
        status: 'BYPASS',
        reason
      });
    }
  );

  it.each([
    ['a 404', html({ status: 404 }), 'status'],
    ['JSON', new Response('{}', { headers: { 'content-type': 'application/json' } }), 'content-type'],
    ['a response that is already private', html({ headers: { 'cache-control': 'private' } }), 'cache-control'],
    ['Vary: *', html({ headers: { vary: '*' } }), 'vary']
  ] as const)('does not share %s', (_label, response, reason) => {
    expect(plan(facts(), response)).toMatchObject({
      cdnCacheControl: null,
      status: 'BYPASS',
      reason
    });
  });
});

describe('applyCdnCacheHeaders', () => {
  it('writes a shareable plan onto the response', () => {
    const response = applyCdnCacheHeaders(
      html(),
      cdnCacheHeaders({ lookup: { cacheable: true }, store: { cacheable: true }, policy: POLICY })
    );
    expect(response.headers.get('cache-control')).toBe('private, no-cache');
    expect(response.headers.get(CDN_CACHE_CONTROL_HEADER)).toBe(
      'public, max-age=600, stale-while-revalidate=3600'
    );
    expect(response.headers.get('cache-tag')).toBe(`home,${ANON_HTML_CACHE_TAG}`);
    expect(response.headers.get('x-weeb-cache')).toBe('CDN');
    expect(response.headers.has('x-weeb-cache-reason')).toBe(false);
  });

  it('strips any CDN directive and tag a bypassed response arrived with', () => {
    const response = applyCdnCacheHeaders(
      html({
        headers: {
          'cache-control': 'public, max-age=60',
          [CDN_CACHE_CONTROL_HEADER]: 'public, max-age=60',
          'cdn-cache-control': 'public, max-age=60',
          'cache-tag': 'home'
        }
      }),
      cdnCacheHeaders({
        lookup: { cacheable: false, reason: 'auth-cookie' },
        store: { cacheable: false, reason: 'auth-cookie' },
        policy: POLICY
      })
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.has(CDN_CACHE_CONTROL_HEADER)).toBe(false);
    expect(response.headers.has('cdn-cache-control')).toBe(false);
    expect(response.headers.has('cache-tag')).toBe(false);
    expect(response.headers.get('x-weeb-cache')).toBe('BYPASS');
    expect(response.headers.get('x-weeb-cache-reason')).toBe('auth-cookie');
  });

  it('keeps a public endpoint\'s own Cache-Control when it is not personal', () => {
    const response = applyCdnCacheHeaders(
      new Response('<urlset/>', { headers: { 'cache-control': 'public, max-age=3600, s-maxage=21600' } }),
      cdnCacheHeaders({
        lookup: { cacheable: false, reason: 'route' },
        store: { cacheable: false, reason: 'route' },
        policy: null
      })
    );
    expect(response.headers.get('cache-control')).toBe('public, max-age=3600, s-maxage=21600');
  });
});
