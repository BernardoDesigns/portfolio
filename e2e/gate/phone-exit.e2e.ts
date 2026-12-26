import { pastSheet } from "./chrome";
import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

/**
 * Edit mode on a phone, by touch: every edit page can be left from its Page menu. Real taps at the finger's own spot,
 * never a click: a click scrolls its target into view first, which is how a Page button hidden past the bar's edge once
 * passed here and failed on a real phone. So each target must already be on screen, inside the bar, before the tap.
 */
const { defaultBrowserType: _engine, ...iphone } = devices["iPhone 13"];
const { defaultBrowserType: _tablet, ...ipad } = devices["iPad Pro 11 landscape"];
test.use(iphone);

/** A tap where the control is drawn. Fails if it is off screen or clipped by the bar's strip, as a thumb would. */
async function tapInPlace(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  let x = 0;
  let y = 0;
  // Asked again while the bar is still on its way up; at rest, what is drawn at the spot must be the control itself.
  await expect(async () => {
    const box = (await target.boundingBox())!;
    x = box.x + box.width / 2;
    y = box.y + box.height / 2;
    const view = page.viewportSize()!;
    expect(x > 0 && x < view.width && y > 0 && y < view.height, "the control is on screen").toBe(true);
    const under = await target.evaluate((el, [px, py]) => {
      const at = document.elementFromPoint(px, py);
      return el.contains(at) ? "" : `${at?.tagName}.${at?.className}`;
    }, [x, y]);
    expect(under, "the control is what a finger lands on").toBe("");
  }).toPass({ timeout: 3000 });
  await page.touchscreen.tap(x, y);
}

const PAGES = [
  { edit: "/edit/work/sample-field-notes", back: "/work/sample-field-notes" },
  { edit: "/edit", back: "/" },
  { edit: "/edit/photography", back: "/photography" },
];

test.beforeEach(async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await tapInPlace(page, page.getByRole("button", { name: "Start editing" }));
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
});

for (const { edit, back } of PAGES) {
  test(`on a phone, ${edit}: the dot opens the bar, Page is in reach, and Exit edit mode leaves`, async ({ page }) => {
    await page.goto(edit);
    const wrap = page.locator(".editor-chip-wrap");
    await tapInPlace(page, wrap.locator(".editor-chip > button"));
    const tools = wrap.getByRole("group", { name: "Page tools" });
    await expect(tools).toBeVisible();

    // No previews off a computer: a phone can't show a wider screen. Without them Page fits, so nothing hides behind an arrow.
    await expect(tools.getByRole("button", { name: /preview/i })).toHaveCount(0);
    await expect(tools.locator("button.editor-more")).toHaveCount(0);

    await tapInPlace(page, tools.getByRole("button", { name: /^Page/ }));
    const menu = page.getByRole("menu", { name: "Page menu" });
    await expect(menu).toBeVisible();
    // No keyboard, so no key hint: the item is its words alone.
    await tapInPlace(page, menu.getByRole("menuitem", { name: "Exit edit mode", exact: true }));
    await expect(page).toHaveURL(back, { timeout: 10_000 });
  });
}

test("on a phone, a bar too long for the screen: the arrow is a button, and a tap on it slides the bar to the tools it hid", async ({ page }) => {
  await page.goto("/edit/work/sample-clinic-scheduling");
  const image = page.frameLocator("iframe").locator(".rich-text ~ * img, figure img").first();
  await image.scrollIntoViewIfNeeded();
  await image.tap();
  const bar = page.locator(".editor-pointer:not([data-folded]) .editor-bar");
  await expect(bar).toBeVisible();
  const last = bar.locator(".editor-track .editor-btn").last();
  const inStrip = () =>
    last.evaluate((el) => {
      const strip = el.closest(".editor-scroll")!.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return box.left >= strip.left - 1 && box.right <= strip.right + 1;
    });
  expect(await inStrip()).toBe(false);
  // As many taps as it takes, each on the arrow where it is drawn, and never more than a few.
  for (let taps = 0; taps < 4 && !(await inStrip()); taps++) {
    await tapInPlace(page, bar.getByRole("button", { name: "More tools" }));
    await page.waitForTimeout(600);
  }
  expect(await inStrip()).toBe(true);
  await expect(bar.getByRole("button", { name: "Earlier tools" })).toBeVisible();
});

test.describe("on a tablet", () => {
  test.use(ipad);

  test("touch at any width: no previews (computers only), Page is in reach, and Exit edit mode leaves", async ({ page }) => {
    await page.goto("/edit/work/sample-field-notes");
    const wrap = page.locator(".editor-chip-wrap");
    await tapInPlace(page, wrap.locator(".editor-chip > button"));
    const tools = wrap.getByRole("group", { name: "Page tools" });
    await expect(tools).toBeVisible();
    await expect(tools.getByRole("button", { name: /preview/i })).toHaveCount(0);
    await expect(tools.getByRole("button", { name: "Undo" })).toBeVisible();
    await tapInPlace(page, tools.getByRole("button", { name: /^Page/ }));
    await tapInPlace(page, page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Exit edit mode", exact: true }));
    await expect(page).toHaveURL("/work/sample-field-notes", { timeout: 10_000 });
  });
});
