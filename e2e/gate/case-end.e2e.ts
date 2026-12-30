import { pastSheet } from "./chrome";
import { devices, expect, test, type FrameLocator, type Page } from "@playwright/test";
import { HIDDEN_TITLE, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

/**
 * The end of a case study in edit mode: the rows that lead to other studies and the back-to-top dot, as the public page
 * ends. The rows stay in edit mode and walk the editor's index less its hidden studies. Read-only: nothing is typed or saved.
 */
const STUDY = "/edit/work/sample-clinic-scheduling";

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** The study's canvas: Puck's iframe. */
const canvas = (page: Page): FrameLocator => page.frameLocator("iframe").first();
const scrolled = (page: Page) => canvas(page).locator("html").evaluate(() => window.scrollY);

test.describe("on a computer", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test.beforeEach(({ page }) => signIn(page));

  test("a case study in edit mode ends with rows to other studies: they stay in edit mode and are no blocks", async ({ page }) => {
    await page.goto(STUDY);
    const end = canvas(page).locator(".case-neighbours");
    const rows = end.getByRole("link");
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThanOrEqual(1);
    for (const href of await rows.evaluateAll((links) => links.map((a) => a.getAttribute("href")))) {
      expect(href, "each row leads to an edit page").toMatch(/^\/edit\/work\/(?!sample-clinic-scheduling$)[a-z0-9-]+$/);
    }

    // A press on the rows' ground selects nothing: no frame, no menu, nothing to type in or drag.
    await end.scrollIntoViewIfNeeded();
    await end.click({ position: { x: 4, y: 4 } });
    await expect(canvas(page).locator(".editor-frame")).toHaveCount(0);
    await expect(page.locator(".editor-pointer:not([data-folded]) .editor-bar")).toHaveCount(0);
    expect(await end.evaluate((el) => !!el.closest("[contenteditable], .editor-block, [draggable='true']"))).toBe(false);

    // Over a row the edit dot makes way for the hand a visitor gets.
    const first = rows.first();
    const box = (await first.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator(".pointer-dot")).toBeHidden();

    const to = (await first.getAttribute("href"))!;
    await first.click();
    await expect(page).toHaveURL(to, { timeout: 15_000 });
    await expect(page.locator(".editor-chip-wrap")).toBeVisible();
    await expect(canvas(page).locator(".case-neighbours")).toBeVisible();
  });

  // Bernardo, Dec 30, 2026: "when in edit mode, hidden case studies still show in the bottom index rows on the case
  // study pages". The rows are the public page's: picked from the studies visitors see.
  test("no row leads to the hidden study, and the hidden study ends with no rows, as its public page does", async ({ page }) => {
    await page.goto("/edit");
    // Not the studies other test files make with New and delete while this one walks (their slugs end in eight
    // random characters): one would be gone, or still have no rows, by the time it is opened.
    const made = /-[0-9a-f]{8}$/;
    const hidden = `/edit/work/${THROWAWAY.hidden}`;
    const slugs = (await page.locator('a[href^="/edit/work/"]').evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute("href")!))])).filter((href) => !made.test(href));
    expect(slugs).toContain(hidden);
    expect(slugs.length).toBeGreaterThanOrEqual(3);
    for (const href of slugs.filter((href) => href !== hidden)) {
      await page.goto(href);
      const rows = canvas(page).locator(".case-neighbours").getByRole("link");
      await expect(rows.first(), `${href} ends with rows`).toBeVisible();
      await expect(rows.filter({ hasText: HIDDEN_TITLE }), `${href} has no row to the hidden study`).toHaveCount(0);
      expect(await rows.evaluateAll((links) => links.map((a) => a.getAttribute("href"))), `${href} has no link to the hidden study`).not.toContain(hidden);
    }
    await page.goto(hidden);
    await expect(canvas(page).locator("header h1")).toHaveText(HIDDEN_TITLE, { timeout: 15_000 });
    await expect(canvas(page).locator(".case-neighbours")).toHaveCount(0);
  });

  test("the back-to-top dot rides the canvas back to its top", async ({ page }) => {
    await page.goto(STUDY);
    const top = canvas(page).getByRole("button", { name: "Top" });
    await top.scrollIntoViewIfNeeded();
    await expect.poll(() => scrolled(page)).toBeGreaterThan(200);
    await top.click();
    await expect.poll(() => scrolled(page), { timeout: 10_000 }).toBe(0);
    // The dot is no block either.
    await expect(canvas(page).locator(".editor-frame")).toHaveCount(0);
  });
});

test.describe("on a phone, by touch", () => {
  const { defaultBrowserType: _engine, ...iphone } = devices["iPhone 13"];
  test.use(iphone);

  test("a tap on a row at the end of a case study opens that study in edit mode", async ({ page }) => {
    await signIn(page);
    await page.goto(STUDY);
    const row = canvas(page).locator(".case-neighbours").getByRole("link").first();
    await row.scrollIntoViewIfNeeded();
    const to = (await row.getAttribute("href"))!;
    // A real tap where the row is drawn, never a click: it must be on screen, as it is for a thumb.
    const box = (await row.boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.y >= 0 && box.y + box.height <= view.height, "the row is on screen").toBe(true);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL(to, { timeout: 15_000 });
    await expect(page.locator(".editor-chip-wrap")).toBeVisible();
  });
});
