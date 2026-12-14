# Deployment Guide

## Cloudflare Pages Deployment with SSR

This project supports automated deployment to Cloudflare Pages with Server-Side Rendering (SSR) using GitHub Actions.

### Prerequisites

Before deploying, ensure you have the following secrets configured in your GitHub repository:

1. **CLOUDFLARE_API_TOKEN**: Your Cloudflare API token with the following permissions:
   - Zone:Zone:Read
   - Account:Cloudflare Pages:Edit

2. **CLOUDFLARE_ACCOUNT_ID**: Your Cloudflare Account ID

### Setting up Secrets

1. Go to your GitHub repository
2. Navigate to `Settings` → `Secrets and variables` → `Actions`
3. Add the following repository secrets:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`

### Deployment Process

#### 1. Manual Deployment via GitHub Actions

1. Go to your repository on GitHub
2. Navigate to `Actions` → `Deploy to Cloudflare Pages`
3. Click `Run workflow`
4. Select:
   - **Tag**: Choose from available Git tags (e.g., v1.74.1)
   - **Environment**: Choose `staging` or `production`
5. Click `Run workflow`

#### 2. Updating Available Tags

The workflow includes a predefined list of Git tags. To update this list with the latest tags:

```bash
# Run the update script
yarn update-deployment-tags

# Or run directly
node scripts/update-deployment-tags.js
```

This script will:
- Fetch the latest Git tags from your repository
- Update the GitHub Action workflow file with the newest tags
- Show up to 15 most recent version tags

#### 3. Environments

- **Staging**: Deploys to `weeb-frontend-staging.pages.dev`
- **Production**: Deploys to `weeb-frontend-production.pages.dev`

### Configuration Files

- **astro.config.mjs**: Default configuration (Node.js adapter for local development)
- **astro.config.cloudflare.mjs**: Cloudflare-specific configuration with Cloudflare adapter
- **scripts/update-deployment-tags.js**: Script to refresh available deployment tags

### Environment Variables

The deployment process sets the following environment variables:

- `APP_CONFIG`: Set to the selected environment (`staging` or `production`)
- `VITE_APP_VERSION`: Set to the selected Git tag

### Cloudflare Pages Setup

Your Cloudflare Pages projects should be configured as:

- **Staging Project**: `weeb-frontend-staging`
- **Production Project**: `weeb-frontend-production`

### SSR Configuration

The project uses Astro's SSR capabilities with the Cloudflare adapter, providing:

- Server-side rendering for better SEO and performance
- Edge computing capabilities
- Automatic static asset optimization
- Dynamic route handling

### Signed-out HTML cache and Smart Placement

The Cloudflare build caches signed-out HTML for the routes in
`CACHEABLE_ROUTES` (`src/hooks.server.ts`). Where it caches is the Pages
environment variable `EDGE_HTML_CACHE`, read at request time:

| Value | Store | Notes |
| --- | --- | --- |
| unset / `cache-api` | Workers Cache API, named cache `weeb-anon-html`, looked up inside the function | Default. Lives in the data center the function runs in, so it **must not** be combined with Smart Placement: hits would be served from near the gateway. |
| `cdn` | The weeb.vip zone cache, in front of Pages | Hits never start the function, are served from the visitor's colo, and are unaffected by placement. **Requires the two zone cache rules below.** |
| `off` | Nothing | Pre-cache behaviour. |

Any other value falls back to `cache-api`. Pages environment variables apply
to the next deployment, so a change needs a redeploy (or "Retry deployment").

In `cdn` mode a cacheable anonymous render carries:

- `Cloudflare-CDN-Cache-Control: public, max-age=<ttl>, stale-while-revalidate=<swr>`
  (the zone cache reads it ahead of `Cache-Control` and strips it before the browser),
- `Cache-Control: private, no-cache` (browsers revalidate; adapter-cloudflare's
  in-function `caches.default` refuses it -- it would otherwise replay the page
  to signed-in visitors before our hook runs),
- `Cache-Tag: <route tags>,anon-html`,
- `x-weeb-cache: CDN`. Whether a given copy came from the cache is
  `cf-cache-status` (HIT / MISS / EXPIRED / UPDATING / REVALIDATED). A hit
  replays the stored headers, so it still reads `x-weeb-cache: CDN`.

Signed-in, Save-Data, Authorization and Set-Cookie renders get
`Cache-Control: private, no-store` and never a CDN directive; other
non-cacheable responses (POST, `__data.json`, unlisted routes, 404s) keep
their own `Cache-Control`.

#### Zone cache rules for `cdn` mode (weeb.vip zone -> Caching -> Cache Rules)

The CDN key is the URL alone; it cannot see cookies. The bypass rule is the
only thing that keeps a signed-in visitor from being served the anonymous
page on a hit, because on a hit no code of ours runs. Create both rules
**before** setting `EDGE_HTML_CACHE=cdn`, and keep rule 2 below rule 1 (for
conflicting settings the last matching rule wins).

1. **weeb.vip HTML: eligible, origin-controlled**
   - Expression:
     `(http.host eq "weeb.vip" and not starts_with(http.request.uri.path, "/_app/"))`
   - Cache eligibility: **Eligible for cache**
   - Edge TTL: **Use cache-control header if present, bypass cache if not**
     (never "Ignore cache-control header": that would cache every page,
     including signed-in ones, and override `Cloudflare-CDN-Cache-Control`)
   - Browser TTL: **Respect origin TTL**
   - Serve stale content while revalidating: leave on (default)
   - Cache key: defaults (query string included)
2. **weeb.vip: bypass for sessions, Save-Data, Authorization** (placed after rule 1)
   - Expression:
     ```
     (http.host eq "weeb.vip" and (
       http.cookie contains "auth" or http.cookie contains "token" or
       http.cookie contains "Token" or http.cookie contains "session" or
       http.cookie contains "user" or
       len(http.request.headers["save-data"]) > 0 or
       len(http.request.headers["authorization"]) > 0))
     ```
     The substrings cover every name in `src/lib/utils/auth-cookie-names.ts`
     (`auth_token`, `access_token`, `authToken`, `refresh_token`,
     `refreshToken`, `session`, `auth`, `user`). They over-match on purpose:
     a false bypass costs one render, a false hit shows a signed-in visitor the
     anonymous page. If a cookie name is added there, add it here.
   - Cache eligibility: **Bypass cache**

Rule 1 also makes the already-public responses (sitemaps, `robots.txt`,
`/og/<id>`) cacheable at the zone by their own `s-maxage`; they are the same
for every visitor.

#### Purging on deploy

The zone cache does not know about deployments, and HTML from the previous
build references `/_app/immutable` chunks the new deployment no longer
serves. The deploy workflow purges the `anon-html` tag after a production
deploy when the repository secret `CLOUDFLARE_ZONE_ID` is set, using
`CLOUDFLARE_PURGE_TOKEN` if present, otherwise `CLOUDFLARE_API_TOKEN`; the
token needs **Zone -> Cache Purge -> Purge** on weeb.vip. Without the secret
the step only warns, which is harmless in `cache-api` mode (that store is
keyed by version) but not in `cdn` mode. To purge by hand: Caching ->
Configuration -> Custom Purge -> Tag -> `anon-html`; or one route's tag
(`home`, `airing`, `show:<slug>`, ...).

#### Smart Placement

Pages Smart Placement (beta) moves where the function runs -- next to the
gateway in Helsinki, so each GraphQL call stops paying the visitor-colo to
Helsinki round trip. Zone cache hits are served before the function and
placement, so it only helps once anonymous pages are in the zone cache. It
is set in `wrangler.toml`, which `wrangler pages deploy` reads from the repo
root. The dashboard toggle (Settings -> Runtime ->
Placement) failed with "An unknown error occurred" on every save, which is why
the setting moved into the file.

`wrangler.toml` is the source of truth for weeb-production once a deployment
has used it: the dashboard shows placement, the compatibility date and plain
variables read-only, and a plain variable set only in the dashboard is dropped
on the next deploy. Every runtime variable (today only `EDGE_HTML_CACHE`) lives
in its `[vars]`. Secrets are separate and unaffected (`OG_PROBE_SECRET` is
synced by the workflow). Its `name` is `weeb-production`; a staging Pages
project would need its own `[env.preview]`/name handling. The adapter's
`_routes.json` excludes every static file, so assets stay at the edge under
placement; only requests that reach the function move.

Rollout order: zone rules 1 and 2 -> `CLOUDFLARE_ZONE_ID` (and a purge-capable
token) -> deploy this build -> `EDGE_HTML_CACHE=cdn` + redeploy -> check
`cf-cache-status` and signed-in pages -> Smart Placement (`wrangler.toml`).
Smart Placement needs up to 15 minutes of traffic before it moves the function.

`mode = "smart"` never visibly moved it here: after 30+ minutes there was no
`cf-placement` header and signed-in renders stayed in the visitor's colo with
unchanged timings. Smart learns from the function's subrequests, and
gateway.weeb.vip is proxied by Cloudflare, so it likely looks equally close
from every colo.

An explicit hint was tried in v1.137.0: `[placement] region =
"gcp:europe-north1"` (Hamina, Finland, next to the Helsinki cluster). Pages
honoured it (Settings -> Runtime -> Placement showed the region), but signed-in
pages measured from Miami got slower, not faster: `/` 501ms -> 1,132ms,
`/airing` 696ms -> 2,376ms, `/profile` 544ms -> 1,290ms, `/feed` 278ms ->
980ms. The API itself was also slow at the time, so the regression is not
proven to be placement's, but it was reverted to `mode = "smart"` rather than
left to find out. Re-measure signed-in pages before trying a region again.

Rollback, in reverse: remove `[placement]` from `wrangler.toml` (or delete the
file to hand settings back to the dashboard) + deploy; `EDGE_HTML_CACHE` set to
`cache-api` + deploy; purge tag `anon-html`; the rules can stay (with no
`Cloudflare-CDN-Cache-Control` from the origin nothing HTML is cached by them).

### Troubleshooting

#### Common Issues

1. **Build Failures**:
   - Check that all environment variables are properly set
   - Ensure the selected tag exists in the repository
   - Verify dependencies are compatible with Cloudflare Workers runtime

2. **Deployment Failures**:
   - Verify Cloudflare API token has correct permissions
   - Check that the Cloudflare Pages project exists
   - Ensure account ID is correct

3. **Runtime Errors**:
   - Check Cloudflare Workers logs for detailed error information
   - Verify compatibility with Cloudflare Workers runtime limitations

#### Logs and Monitoring

- GitHub Actions logs: Available in the Actions tab of your repository
- Cloudflare Pages logs: Available in your Cloudflare dashboard under Pages
- Runtime logs: Check Cloudflare Workers logs for SSR-related issues

### Next Steps

After successful deployment:

1. Set up custom domains in Cloudflare Pages
2. Configure environment-specific DNS records
3. Set up monitoring and alerts
4. Configure branch-based deployments if needed