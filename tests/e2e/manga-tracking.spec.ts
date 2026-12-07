import { test, expect, type Page } from './account.fixture';
import { waitForShowPage } from './helpers';

/*
  Putting a manga on your list, and taking it off again.

  One account and one flow, deliberately: this registers against the shared
  staging endpoint, and every extra test here is another account and another
  verification email. The whole round trip -- set, reload, remove, reload -- is
  cheaper as one test than as four.

  The reloads are the point. Both bugs this covers were invisible without them:
  the control reported the work as untracked immediately after a successful write, and
  the page's data never refreshed because it is server-loaded and invalidating
  the query cache does nothing for it. A test that only checked the mutation
  response would have passed while the UI lied.
*/

const SEED_SLUGS = ['hellsing', 'detective-conan-the-movie-the-last-wizard-of-the-century'];

/** First seeded slug that resolves, or null when the store has no works yet. */
async function findWork(page: Page): Promise<string | null> {
  for (const slug of SEED_SLUGS) {
    const res = await page.request.get(`/manga/${slug}`);
    if (res.status() === 200) return `/manga/${slug}`;
  }

  return null;
}

/** The "Add to List" button, shown while the work is not on a shelf. */
function addButton(page: Page) {
  return page.locator('.th-action').getByRole('button', { name: 'Add to List' });
}

/** The status menu's trigger, shown once the work is on a shelf. */
function statusTrigger(page: Page) {
  return page.locator('.th-action .asd-btn').first();
}

function graphqlOp(page: Page, op: string) {
  return page.waitForResponse(
    (r) => r.url().includes('graphql') && (r.request().postData() || '').includes(op),
    { timeout: 30000 },
  );
}

/**
 * Open the status menu and pick a row by its text.
 *
 * Waits for the menu rather than trusting the click: the control is interactive
 * only once the page has hydrated, and a click that lands before then does
 * nothing at all -- which surfaces later as a mutation that never fires, with
 * nothing pointing at the real cause.
 */
async function chooseFromMenu(page: Page, row: string) {
  const trigger = statusTrigger(page);
  await expect(trigger).toBeVisible({ timeout: 20000 });

  const menu = page.locator('.asd-menu');
  await expect(async () => {
    await trigger.click();
    await expect(menu).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30000 });

  await menu.getByRole('button', { name: row, exact: true }).click();
  await expect(menu).toHaveCount(0, { timeout: 10000 });
}

/** Click "Add to List" once the page is live, and return the AddWork answer. */
async function addToList(page: Page) {
  const added = graphqlOp(page, 'AddWork');
  await expect(async () => {
    await addButton(page).click();
    await expect(statusTrigger(page)).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30000 });
  return (await added).json();
}

test.describe('Manga tracking (logged in)', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(180000);

  test('a reader can add a work, move it, and it survives a reload', async ({ page }) => {
    const workHref = await findWork(page);
    test.skip(workHref === null, 'no seeded work is in the read store yet');

    await page.goto(workHref!, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitForShowPage(page);

    // The account is shared by the specs on this worker; a previous one may
    // have left the work on a shelf. Start from "not tracked" either way.
    await expect(addButton(page).or(statusTrigger(page))).toBeVisible({ timeout: 20000 });
    if (await statusTrigger(page).isVisible()) {
      const cleared = graphqlOp(page, 'DeleteWork');
      await chooseFromMenu(page, 'Remove from list');
      await cleared;
    }
    await expect(addButton(page)).toBeVisible({ timeout: 15000 });

    // --- add it: the same first step as an anime, onto Plan to Read ---
    const addBody = await addToList(page);
    expect(addBody.data?.AddWork?.id).toBeTruthy();
    expect(addBody.data?.AddWork?.status).toBe('PLANTOREAD');
    await expect(statusTrigger(page)).toHaveText(/plan to read/i, { timeout: 15000 });

    // --- move it ---
    const moved = graphqlOp(page, 'AddWork');
    await chooseFromMenu(page, 'Reading');
    expect((await (await moved).json()).data?.AddWork?.status).toBe('READING');

    // The control must show the choice without waiting for a reload. It used to
    // revert here while the row existed in the database.
    await expect(statusTrigger(page)).toHaveText(/reading/i, { timeout: 15000 });

    // --- and it is really stored ---
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForShowPage(page);
    await expect(statusTrigger(page)).toHaveText(/reading/i, { timeout: 20000 });

    // --- take it off again ---
    const removed = graphqlOp(page, 'DeleteWork');
    await chooseFromMenu(page, 'Remove from list');
    expect((await (await removed).json()).data?.DeleteWork).toBe(true);

    await expect(addButton(page)).toBeVisible({ timeout: 15000 });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForShowPage(page);
    await expect(addButton(page)).toBeVisible({ timeout: 20000 });
  });

  test('logging a chapter starts the work, and the minus takes it back off', async ({ page }) => {
    const workHref = await findWork(page);
    test.skip(workHref === null, 'no seeded work is in the read store yet');

    await page.goto(workHref!, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitForShowPage(page);

    await expect(addButton(page).or(statusTrigger(page))).toBeVisible({ timeout: 20000 });
    if (await statusTrigger(page).isVisible()) {
      const cleared = graphqlOp(page, 'DeleteWork');
      await chooseFromMenu(page, 'Remove from list');
      await cleared;
    }
    await addToList(page);
    await expect(statusTrigger(page)).toHaveText(/plan to read/i, { timeout: 15000 });

    const progress = page.getByRole('group', { name: 'Chapters read' });

    // --- log the first chapter: Plan to Read becomes Reading, there and then ---
    const logged = graphqlOp(page, 'AddWork');
    await page.getByRole('button', { name: 'Read ch 1' }).click();
    const loggedRow = (await (await logged).json()).data?.AddWork;
    expect(loggedRow?.status).toBe('READING');
    await expect(statusTrigger(page)).toHaveText(/reading/i, { timeout: 15000 });
    await expect(progress).toContainText(/^\s*1 \//, { timeout: 15000 });

    // --- and it is stored that way ---
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForShowPage(page);
    await expect(statusTrigger(page)).toHaveText(/reading/i, { timeout: 20000 });
    await expect(progress).toContainText(/^\s*1 \//, { timeout: 20000 });

    // --- a chapter logged by mistake comes back off ---
    const undone = graphqlOp(page, 'AddWork');
    await expect(async () => {
      await progress.getByRole('button', { name: 'Mark ch 1 unread' }).click({ timeout: 2000 });
    }).toPass({ timeout: 20000 });
    await undone;
    await expect(page.getByRole('button', { name: 'Read ch 1' })).toBeVisible({ timeout: 15000 });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForShowPage(page);
    await expect(page.getByRole('button', { name: 'Read ch 1' })).toBeVisible({ timeout: 20000 });
    await expect(statusTrigger(page)).toHaveText(/reading/i);

    const removed = graphqlOp(page, 'DeleteWork');
    await chooseFromMenu(page, 'Remove from list');
    await removed;
  });
});

// Outside the shared account on purpose: this one is about a visitor who is
// not signed in, so it starts from an empty storage state.
test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the Add to List button is offered when signed out', async ({ page }) => {
    const workHref = await findWork(page);
    test.skip(workHref === null, 'no seeded work is in the read store yet');

    await page.goto(workHref!, { waitUntil: 'domcontentloaded' });
    await waitForShowPage(page);

    // Signed out, userWork resolves to null rather than erroring -- which it did
    // not always do: the Work entity reference panicked in list-service and took
    // the whole page query down with it. The control rendering at all is the
    // guard on that.
    await expect(addButton(page)).toBeVisible({ timeout: 20000 });
  });
});
