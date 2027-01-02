import { devices, expect, test, type FrameLocator, type Locator, type Page } from "@playwright/test";
import { drafted, pastSheet } from "./chrome";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";

/**
 * Edit mode keeps the site's frame (docs/specs/edit-frame.md): the bar and the footer stay on every edit page, their
 * links move between edit pages without leaving edit mode, and the edit dot gives the pointer back over each of them,
 * as it does over everything else a click would not edit.
 * Read-only but for one typed word in a throwaway study.
 */
const STUDY = "/edit/work/sample-clinic-scheduling";
/** Every way to move on: a link a click would follow, outside the blocks being edited and the editor's own chrome. */
const PATHWAYS = ":is(.site-nav, .home-top, .site-footer, footer, .home-index, .index-list) a[href]:not(.editor-block *, [contenteditable] *)";

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** The study's canvas: Puck's iframe. */
const canvas = (page: Page): FrameLocator => page.frameLocator("iframe").first();

const middle = async (target: Locator) => {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};

/** The cursor the browser draws at a place: the one set on whatever lies under its top left corner, 4px in. */
const cursorAt = (place: Locator) =>
  place.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return getComputedStyle(el.ownerDocument.elementFromPoint(box.left + 4, box.top + 4) ?? el).cursor;
  });

/**
 * The dot is the mouse all over the page (Bernardo, Dec 28, 2026), the ground included. Over every pathway the hand a
 * visitor gets comes back: never no pointer at all, and never two.
 */
async function yieldsOverEach(page: Page, root: Page | FrameLocator, ground: Locator, edited: Locator[]) {
  const dot = page.locator(".pointer-dot");
  const links = root.locator(PATHWAYS);
  const count = await links.count();
  expect(count, "the page has pathways to check").toBeGreaterThan(3);
  for (let i = 0; i < count; i++) {
    const link = links.nth(i);
    if (!(await link.isVisible())) continue;
    const name = `${(await link.getAttribute("aria-label")) ?? (await link.textContent())?.trim()} (${await link.getAttribute("href")})`;
    await page.mouse.move(...(await middle(link)));
    await expect(dot, `the dot makes way over ${name}`).toBeHidden();
    // Home's index rows (Bernardo, Jan 1, 2027): the "Click to open" pill is the pointer there, as on the public home.
    // Still one pointer: the pill is drawn, and the browser's own is hidden under it.
    if (await link.evaluate((el) => el.matches(".index-edit-list .index-row"))) {
      await expect(page.locator(".row-dot .home-dot"), `the pill is the pointer over ${name}`).toHaveAttribute("data-over", "row");
      await expect.poll(() => link.evaluate((el) => getComputedStyle(el).cursor), { message: `no second pointer over ${name}` }).toBe("none");
      continue;
    }
    await expect.poll(() => link.evaluate((el) => getComputedStyle(el).cursor), { message: `a hand over ${name}` }).toBe("pointer");
  }
  await root.locator("html").evaluate(() => window.scrollTo(0, 0));
  for (const target of edited) {
    await target.scrollIntoViewIfNeeded();
    await target.hover();
    await expect(dot, "over what a click would edit, the dot is on the pointer").toBeVisible();
    expect(await target.evaluate((el) => getComputedStyle(el).cursor), "and the cursor under it is hidden").toBe("none");
  }
  await ground.scrollIntoViewIfNeeded();
  await ground.hover({ position: { x: 4, y: 4 } });
  await expect(dot, "on ground that can't be edited, the dot is still the mouse").toBeVisible();
  expect(await cursorAt(ground), "and the browser's own pointer is hidden under it").toBe("none");
}

test.describe("on a computer", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test.beforeEach(({ page }) => signIn(page));

  test("a case study in edit mode wears the site's bar and footer, and neither can be picked up as a block", async ({ page }) => {
    await page.goto(STUDY);
    const bar = canvas(page).locator(".site-nav");
    const foot = canvas(page).locator("footer").last();
    await expect(bar).toBeVisible();
    await expect(bar.getByRole("link", { name: "Work" })).toHaveAttribute("href", "/edit#work");
    await expect(foot).toContainText("©");

    // A press on the bar's or the footer's ground selects nothing: no frame, no menu, nothing to type in.
    for (const part of [bar, foot]) {
      await part.scrollIntoViewIfNeeded();
      await part.click({ position: { x: 4, y: 4 } });
      await expect(canvas(page).locator(".editor-frame")).toHaveCount(0);
      await expect(page.locator(".editor-pointer:not([data-folded]) .editor-bar")).toHaveCount(0);
      expect(await part.evaluate((el) => !!el.closest("[contenteditable], .editor-block, [draggable='true']"))).toBe(false);
    }
  });

  test("the edit dot is the mouse all over the page and gives the hand back over every pathway: case study, home and photography", async ({ page }) => {
    await page.goto(STUDY);
    await expect(canvas(page).locator(".site-nav")).toBeVisible();
    // A case study: the title and a block are edited by a click; the bar's ground and the header's own are not.
    const study = canvas(page);
    await yieldsOverEach(page, study, study.locator(".site-nav"), [study.locator(".case-header h1"), study.locator(".editor-block > .editor-pick + :not(.case-header)").first()]);
    await study.locator(".case-header").hover({ position: { x: 4, y: 4 } });
    await expect(page.locator(".pointer-dot"), "the header's own ground wears it too").toBeVisible();
    expect(await cursorAt(study.locator(".case-header"))).toBe("none");

    await page.goto("/edit");
    await expect(page.locator(".home-top")).toBeVisible();
    await yieldsOverEach(page, page, page.locator(".home-mast"), [page.getByRole("textbox", { name: "Home sentence" })]);

    await page.goto("/edit/photography");
    await expect(page.locator(".site-nav")).toBeVisible();
    await yieldsOverEach(page, page, page.locator(".site-nav"), [page.getByRole("textbox", { name: "Photography heading" }), page.locator(".photo-block > .editor-block > .editor-pick + *")]);
  });

  test("the bar moves between edit pages without leaving edit mode", async ({ page }) => {
    await page.goto(STUDY);
    await canvas(page).locator(".site-nav").getByRole("link", { name: "Work" }).click();
    await expect(page).toHaveURL("/edit#work", { timeout: 10_000 });

    // An index row opens that study's editor; its bar's name returns to home in edit mode.
    await page.locator(`.home a[href="/edit/work/sample-field-notes"]`).first().click();
    await expect(page).toHaveURL("/edit/work/sample-field-notes", { timeout: 10_000 });
    await canvas(page).locator(".site-nav a").first().click();
    await expect(page).toHaveURL("/edit", { timeout: 10_000 });

    // Photography's bar: the public page's links, kept in edit mode.
    await page.goto("/edit/photography");
    await page.locator(".site-nav").getByRole("link", { name: "Work" }).click();
    await expect(page).toHaveURL("/edit#work", { timeout: 10_000 });
    await page.goto("/edit/photography");
    await page.locator(".site-nav a").first().click();
    await expect(page).toHaveURL("/edit", { timeout: 10_000 });
    await expect(page.locator(".editor-chip-wrap")).toBeVisible();

    // The footer's photography link, from home, stays in edit mode too; one that leaves the site opens beside it.
    await page.locator('footer a[href="/photography"]').click();
    await expect(page).toHaveURL("/edit/photography", { timeout: 10_000 });
    await expect(page.locator('footer a[href^="https://github.com"]')).toHaveAttribute("target", "_blank");
  });

  test("leaving by the bar waits for the save: the word typed just before the click is there on return", async ({ page }) => {
    const edit = `/edit/work/${THROWAWAY.hidden}`;
    const word = `frame${Date.now() % 100000}`;
    await page.goto(edit);
    const field = canvas(page).locator("h2 [contenteditable]").first();
    await field.click();
    await expect(field).toHaveAttribute("contenteditable", "plaintext-only");
    await page.keyboard.type(` ${word}`);
    await canvas(page).locator(".site-nav a").first().click();
    await expect(page).toHaveURL("/edit", { timeout: 15_000 });
    await page.goto(edit);
    await expect(canvas(page).locator("h2").first()).toContainText(word);
    await drafted(page);
  });

  test("the theme switch in the bar turns the whole page, canvas included", async ({ page }) => {
    await page.goto(STUDY);
    const root = canvas(page).locator("html");
    const before = await root.getAttribute("data-theme");
    await canvas(page).locator('.site-nav [role="switch"]').click();
    await expect.poll(() => page.locator("html").getAttribute("data-theme")).not.toBe(before);
    await expect.poll(() => root.getAttribute("data-theme")).toBe(await page.locator("html").getAttribute("data-theme"));
  });
});

test.describe("on a phone, by touch", () => {
  const { defaultBrowserType: _engine, ...iphone } = devices["iPhone 13"];
  test.use(iphone);

  test("a tap on Work in a case study's bar lands on the index in edit mode", async ({ page }) => {
    await signIn(page);
    await page.goto(STUDY);
    const work = canvas(page).locator(".site-nav").getByRole("link", { name: "Work" });
    await expect(work).toBeVisible();
    // A real tap where the link is drawn, never a click: it must already be on screen, as it is for a thumb.
    const box = (await work.boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.x >= 0 && box.x + box.width <= view.width && box.y >= 0 && box.y + box.height <= view.height, "Work is on screen").toBe(true);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL("/edit#work", { timeout: 10_000 });
    await expect(page.locator(".editor-chip-wrap")).toBeVisible();
  });
});
