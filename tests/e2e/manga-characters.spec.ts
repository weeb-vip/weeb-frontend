import { readFileSync } from 'node:fs';
import { test, expect, type APIRequestContext } from '@playwright/test';

// CI builds with APP_CONFIG=staging, so the page and this check read the same
// gateway. Read rather than imported: Playwright's loader wants an import
// attribute on JSON that the app's TypeScript setup does not.
const stagingConfig = JSON.parse(
  readFileSync(new URL('../../src/config/static/staging/index.json', import.meta.url), 'utf8'),
) as { graphql_host: string };

/*
  The Characters section on /manga/<slug>.

  Like manga.spec.ts, these run against staging's real data and skip with a
  reason when it is not there, rather than failing a build over absent data.
  Whether a work has a cast is asked of the gateway directly, so a skip means
  "staging has no cast for this work" and never "the page failed to show one"
  -- the second is exactly what these exist to catch.

  As of 2026-12-18 staging holds Berserk's cast (82 characters, synced from a
  production scrape) and no cast for One Piece, which is what the two seeds
  below lean on. A seed that changes state degrades to a skip.
*/

const WITH_CAST = 'berserk';
const WITHOUT_CAST = 'one-piece';

/** The work's cast size per the gateway, or null if no work has the slug. */
async function castSize(request: APIRequestContext, slug: string): Promise<number | null> {
  const res = await request.post(stagingConfig.graphql_host, {
    data: {
      query: 'query($slug: String!) { workBySlug(slug: $slug) { characterPage(perPage: 1) { total } } }',
      variables: { slug },
    },
  });
  if (!res.ok()) return null;
  const body = await res.json();
  return body?.data?.workBySlug?.characterPage?.total ?? null;
}

test('a manga with a cast shows its characters, main roles first', async ({ page, request }) => {
  const total = await castSize(request, WITH_CAST);
  test.skip(!total, `staging has no cast for ${WITH_CAST}`);

  await page.goto(`/manga/${WITH_CAST}`);

  const section = page.locator('section[aria-labelledby="characters-heading"]');
  await expect(section.getByRole('heading', { name: 'Characters' })).toBeVisible();

  // The cards load client-side as the section nears the viewport.
  await section.scrollIntoViewIfNeeded();
  const cards = section.locator('.char-card');
  await expect(cards.first()).toBeVisible({ timeout: 15000 });

  // Main roles lead: the first card is a main character.
  await expect(cards.first().locator('.char-role')).toHaveText(/main/i);

  // A manga has no full cast page, so a long cast says how much is not shown
  // instead of offering a "View all" link that would lead nowhere.
  if (total! > (await cards.count())) {
    await expect(section.getByText(new RegExp(`of ${total} characters`))).toBeVisible();
    await expect(section.getByRole('link', { name: /view all/i })).toHaveCount(0);
  }
});

test('the role filter narrows the cast in place', async ({ page, request }) => {
  const total = await castSize(request, WITH_CAST);
  test.skip(!total, `staging has no cast for ${WITH_CAST}`);

  await page.goto(`/manga/${WITH_CAST}`);
  const section = page.locator('section[aria-labelledby="characters-heading"]');
  await section.scrollIntoViewIfNeeded();
  const cards = section.locator('.char-card');
  await expect(cards.first()).toBeVisible({ timeout: 15000 });

  await section.getByRole('group', { name: /filter characters by role/i }).getByText('Main', { exact: true }).click();

  // Still on the manga page -- the filter refetches here, it does not navigate.
  await expect(page).toHaveURL(new RegExp(`/manga/${WITH_CAST}`));
  // Retrying assertions, not a one-off read: the refetch replaces the grid a
  // moment after the click, and reading the roles straight away caught the
  // unfiltered cast (a "Supporting" card) on CI. The unfiltered cast always has
  // supporting cards, so this cannot pass before the filter has applied.
  const roles = cards.locator('.char-role');
  await expect(roles.filter({ hasNotText: /main/i })).toHaveCount(0, { timeout: 10000 });
  await expect(roles.first()).toHaveText(/main/i);
});

test('a manga without a cast has no Characters section at all', async ({ page, request }) => {
  const total = await castSize(request, WITHOUT_CAST);
  test.skip(total === null, `no work ${WITHOUT_CAST} on staging`);
  test.skip(total! > 0, `${WITHOUT_CAST} has a cast on staging now; pick another seed`);

  await page.goto(`/manga/${WITHOUT_CAST}`);
  await expect(page.locator('h1.th-title')).toBeVisible();

  // Hidden, not an empty box: most works have no cast yet.
  await expect(page.locator('#characters-heading')).toHaveCount(0);
  await expect(page.getByText(/no character data available/i)).toHaveCount(0);
});
