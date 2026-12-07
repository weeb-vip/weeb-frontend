import { test, expect, type Page } from './account.fixture';
import { waitForShowPage } from './helpers';

/*
  A manga on the profile's reading list.

  The reading list is the anime watchlist's counterpart, reached through the
  Anime | Manga switch on /profile/anime. This proves the whole path end to end:
  a work set to Reading on its own page shows up under the manga medium, on the
  Reading tab, linking back to itself -- which only works if UserWorks resolves
  the federated `work` behind each entry. A list that rendered workIDs with no
  titles or links would pass a mutation check and fail here.

  One account and one flow, like the other logged-in specs: every test is another
  registration against shared staging and another verification email.
*/

const SEED_SLUGS = ['hellsing', 'berserk', 'detective-conan-the-movie-the-last-wizard-of-the-century'];

async function firstResolvingSlug(page: Page): Promise<string | null> {
  for (const slug of SEED_SLUGS) {
    const res = await page.request.get(`/manga/${slug}`);
    if (res.status() === 200) return slug;
  }
  return null;
}

/**
 * Put the work on the Reading shelf from its page: "Add to List" if it is not
 * on one yet, then the status menu. Each step waits for the control to answer
 * rather than trusting the click, because a click before hydration does nothing.
 */
async function setReading(page: Page) {
  const track = page.locator('.th-action');
  const add = track.getByRole('button', { name: 'Add to List' });
  const trigger = track.locator('.asd-btn').first();
  await expect(add.or(trigger)).toBeVisible({ timeout: 20000 });

  if (await add.isVisible()) {
    await expect(async () => {
      await add.click();
      await expect(trigger).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30000 });
  }

  const added = page.waitForResponse(
    (r) => r.url().includes('graphql') && (r.request().postData() || '').includes('AddWork') &&
      (r.request().postData() || '').includes('READING'),
    { timeout: 30000 },
  );
  const menu = page.locator('.asd-menu');
  await expect(async () => {
    await trigger.click();
    await expect(menu).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30000 });
  await menu.getByRole('button', { name: 'Reading', exact: true }).click();
  return (await added).json();
}

test.describe('Profile reading list (logged in)', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(180000);

  test('a manga set to Reading appears on the reading list', async ({ page }) => {
    const slug = await firstResolvingSlug(page);
    test.skip(slug === null, 'no seeded work is in the read store yet');


    // Put the work on the Reading shelf from its own page.
    await page.goto(`/manga/${slug}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitForShowPage(page);
    expect((await setReading(page)).data?.AddWork?.status).toBe('READING');

    // The reading list, manga medium, Reading tab.
    await page.goto('/profile/anime?medium=manga&status=READING', {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });

    // The medium switch is the whole point of the shared page.
    await expect(page.getByRole('tab', { name: 'Manga' })).toHaveAttribute('aria-selected', 'true', {
      timeout: 20000,
    });

    // The work is there and links back to itself -- proof the federated `work`
    // resolved, not just that a UserWork row exists.
    const cardLink = page.locator(`a[href="/manga/${slug}"]`).first();
    await expect(cardLink).toBeVisible({ timeout: 20000 });
  });
});
