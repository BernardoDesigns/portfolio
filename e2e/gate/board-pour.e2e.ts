import { expect, test, type Page } from "@playwright/test";

// The board pour behind a case study that opens from a row (docs/specs/page-arrival-pour.md). The row is whichever open
// study home lists first, so no test here names a study or what it holds.
const rows = (page: Page) => page.locator("main a.index-row:not([data-locked])");
// The page's own seams, not the lightbox's: the layer the pour stands beside.
const seams = (page: Page) => page.locator(".seams:has(~ .pour)");
const marked = (page: Page) => page.evaluate(() => document.documentElement.hasAttribute("data-pouring"));

/** Home, hydrated, with the first open row in view: its box, and how many such rows there are. */
async function home(page: Page) {
  await page.goto("/");
  const count = await rows(page).count();
  if (count === 0) return { count, box: { x: 0, y: 0, width: 0, height: 0 } };
  await rows(page).first().scrollIntoViewIfNeeded();
  return { count, box: (await rows(page).first().boundingBox())! };
}

test("a study opened from a row pours 14 boards from under the press, then leaves the seams as they were", async ({ page }) => {
  const { count, box } = await home(page);
  test.skip(count === 0, "home lists no open study to press");
  const seamsAtRest = await seams(page).evaluate((layer) => getComputedStyle(layer).backgroundImage);
  expect(await marked(page)).toBe(false);
  expect(await page.locator(".pour").evaluate((layer) => getComputedStyle(layer).visibility)).toBe("hidden");
  const x = box.x + box.width * 0.3;
  // The page answers a press once it has hydrated: press until it leaves.
  await expect(async () => {
    await page.mouse.click(x, box.y + box.height / 2);
    await expect(page).toHaveURL(/\/work\//, { timeout: 3000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.locator("html")).toHaveAttribute("data-pouring", "");
  const boards = await page.locator(".pour > i").evaluateAll((all) =>
    all.map((board) => {
      const at = board.getBoundingClientRect();
      return { turn: Number((board as HTMLElement).style.getPropertyValue("--turn")), left: at.left, right: at.right };
    }),
  );
  expect(boards.map((board) => board.turn).sort((a, b) => a - b)).toEqual(Array.from({ length: 14 }, (_, k) => k));
  const first = boards.find((board) => board.turn === 0)!;
  expect(first.left).toBeLessThanOrEqual(x);
  expect(first.right).toBeGreaterThanOrEqual(x);
  // Side by side from edge to edge, with no gap a pour would leave bare.
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  expect(boards[0].left).toBe(0);
  expect(boards[13].right).toBeCloseTo(width, 0);
  for (let k = 1; k < boards.length; k++) expect(boards[k].left).toBeCloseTo(boards[k - 1].right, 0);
  expect(await seams(page).evaluate((layer) => getComputedStyle(layer).backgroundImage)).toBe("none");
  // Down by 1125ms, dry by 1695ms: then the mark is off and the seams are their own drawing again.
  await expect(page.locator("html")).not.toHaveAttribute("data-pouring", "", { timeout: 6000 });
  expect(await seams(page).evaluate((layer) => getComputedStyle(layer).backgroundImage)).toBe(seamsAtRest);
  expect(await page.locator(".pour").evaluate((layer) => getComputedStyle(layer).visibility)).toBe("hidden");
  await expect(page.locator(".case-header > h1")).toBeVisible();
});

test.describe("under reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing pours", async ({ page }) => {
    const { count, box } = await home(page);
    test.skip(count === 0, "home lists no open study to press");
    let seen = false;
    await page.exposeFunction("sawPour", () => {
      seen = true;
    });
    await page.evaluate(() => new MutationObserver(() => document.documentElement.hasAttribute("data-pouring") && (window as unknown as { sawPour(): void }).sawPour()).observe(document.documentElement, { attributes: true }));
    await expect(async () => {
      await page.mouse.click(box.x + box.width * 0.3, box.y + box.height / 2);
      await expect(page).toHaveURL(/\/work\//, { timeout: 3000 });
    }).toPass({ timeout: 20_000 });
    // A pour is marked in the frame the study mounts, so a study that is up with no mark seen never poured.
    await expect(page.locator(".case-header > h1")).toBeVisible();
    expect(seen).toBe(false);
    expect(await marked(page)).toBe(false);
  });
});

test("a study loaded by its address, and a link that is no row, pour nothing", async ({ page }) => {
  let seen = false;
  await page.exposeFunction("sawPour", () => {
    seen = true;
  });
  await page.addInitScript(() => {
    new MutationObserver(() => document.documentElement.hasAttribute("data-pouring") && (window as unknown as { sawPour(): void }).sawPour()).observe(document.documentElement, { attributes: true });
  });
  await page.goto("/work/sample-field-notes");
  await expect(page.locator(".case-header > h1")).toBeVisible();
  await expect(page.locator(".pour > i")).toHaveCount(14);
  // The bar's way home is a plain link: no drain, no pour.
  await page.locator(".site-nav a.site-nav-link").first().click();
  await expect(page).toHaveURL(/:\d+\/(#.*)?$/);
  // The study may be kept, hidden, for a way back: it is off the page once its headline no longer shows.
  await expect(page.locator(".case-header > h1")).toBeHidden();
  expect(seen).toBe(false);
});
