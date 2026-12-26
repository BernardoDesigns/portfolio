import { expect, test, type Locator, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { menu, pageTools, status, pastSheet } from "./chrome";

/** The hero's numbers: added, typed and removed in place on the page, saved. On a throwaway, deleted at the end. */
const TITLE = `E2E metrics ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-metrics-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const hero = (page: Page) => canvas(page).locator("header.case-header");
const add = (page: Page) => hero(page).getByRole("button", { name: "Add a highlight" });
const remove = (page: Page, n: number) => hero(page).getByRole("button", { name: `Remove highlight ${n}` });
const said = (page: Page) => canvas(page).locator("[data-hero-status]");

test("hero numbers: added on the page, typed in place, saved, removed", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 20_000 });
  await expect(hero(page)).toBeVisible({ timeout: 20_000 });

  // A new study's company and role are empty: each shows a faint stand-in, wide enough to click and type into.
  const eyebrow = hero(page).locator(".case-eyebrow [contenteditable]");
  for (const field of [eyebrow.nth(0), eyebrow.nth(1)]) expect((await field.boundingBox())!.width).toBeGreaterThan(20);

  // None yet: the row holds only "Add a highlight".
  await expect(hero(page).locator("dd")).toHaveCount(0);
  await expect(add(page)).toBeVisible();

  // The edit dot is on the header's words, and makes way for the hand over the numbers' own controls.
  const dot = page.locator(".pointer-dot");
  const givesWay = async (control: Locator) => {
    await hero(page).locator("h1").hover();
    await expect(dot).toBeVisible();
    await control.hover();
    await expect(dot).toBeHidden();
    await expect(control).toHaveCSS("cursor", "pointer");
  };
  await givesWay(add(page));

  // Added on the page, up to 3: each is said aloud and takes the caret in its number, and at 3 the control is gone.
  for (let n = 1; n <= 3; n++) {
    await add(page).click();
    await expect(said(page)).toHaveText(`Highlight ${n} added`);
    await expect(hero(page).locator("dd [contenteditable]").nth(n - 1)).toBeFocused();
  }
  await expect(add(page)).toHaveCount(0);
  await givesWay(remove(page, 2));
  // Removed by its own small control: said aloud, and focus goes to the next number's control, or to "Add a highlight".
  await remove(page, 2).click();
  await expect(said(page)).toHaveText("Highlight 2 removed");
  await expect(hero(page).locator("dd")).toHaveCount(2);
  await expect(remove(page, 2)).toBeFocused();
  await remove(page, 2).click();
  await expect(hero(page).locator("dd")).toHaveCount(1);
  await expect(add(page)).toBeFocused();

  // Typed in place, with no menu. Empty, a number and its label show their stand-ins.
  const value = hero(page).locator("dd [contenteditable]");
  const label = hero(page).locator("dt [contenteditable]");
  expect(await value.evaluate((el) => getComputedStyle(el, "::before").content)).toBe('"0"');
  expect(await label.evaluate((el) => getComputedStyle(el, "::before").content)).toBe('"Label"');
  await value.click();
  await expect(value).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.type("4x");
  await expect(hero(page).locator("dd [contenteditable]")).toHaveText(/^4x$/i);
  await expect(menu(page)).toHaveCount(0);
  // The capitals stay on while typing; what's stored keeps the typed case.
  await expect(value).toBeFocused();
  await expect(value).toHaveCSS("text-transform", "uppercase");
  await label.click();
  await page.keyboard.type("Faster research");
  await expect(hero(page).locator("dt")).toHaveText(/^Faster research$/i);
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  // Saved: a reload shows the same.
  await page.reload();
  await expect(hero(page).locator("dd [contenteditable]")).toHaveText(/^4x$/i, { timeout: 20_000 });
  await expect(hero(page).locator("dt")).toHaveText(/^Faster research$/i);

  // The last one removed: only "Add a highlight" again.
  await remove(page, 1).click();
  await expect(hero(page).locator("dd")).toHaveCount(0);
  await expect(add(page)).toBeFocused();
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
