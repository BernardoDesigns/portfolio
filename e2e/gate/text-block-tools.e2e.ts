import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { menu, pastSheet } from "./chrome";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";

/**
 * A text block can be copied and deleted by pointer. A click in a text block always lands in its text, so its bar is
 * the text tools; Duplicate and Delete ride at the end of that bar. Before, they sat only in the block tools, which a
 * text block showed from its grip tab or Esc and nowhere else. Edits a throwaway study's draft only.
 */
const EDIT = `/edit/work/${THROWAWAY.tools}`;
const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const firstText = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror").first();

// Both tests count the same draft's blocks: one after the other.
test.describe.configure({ mode: "serial" });

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

test("with the caret in a text block, its bar ends with Move up, Move down, Duplicate and Delete, and the last two act on that block", async ({ page }) => {
  await signIn(page);
  await page.goto(EDIT);
  await expect(blocks(page).first()).toBeVisible();
  const before = await blocks(page).count();

  await firstText(page).click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  const names = await menu(page).getByRole("button").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label") ?? b.textContent));
  // His ask, Dec 28, 2026: every block's menu moves it, as a section heading's does.
  expect(names.slice(-4)).toEqual(["Move up", "Move down", "Duplicate", "Delete"]);

  await menu(page).getByRole("button", { name: "Duplicate" }).click();
  await expect(blocks(page)).toHaveCount(before + 1);

  await firstText(page).click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  await menu(page).getByRole("button", { name: "Delete" }).click();
  await expect(blocks(page)).toHaveCount(before);
});

test.describe("on a phone, by touch", () => {
  const { defaultBrowserType: _engine, ...iphone } = devices["iPhone 13"];
  test.use(iphone);

  test("a tap in a text block, then Delete from its bar: reached with the bar's arrow, tapped where it is drawn", async ({ page }) => {
    await signIn(page);
    await page.goto(EDIT);
    await expect(blocks(page).first()).toBeVisible();
    const before = await blocks(page).count();
    const text = firstText(page);
    await text.scrollIntoViewIfNeeded();
    const at = (await text.boundingBox())!;
    await page.touchscreen.tap(at.x + 40, at.y + 12);
    await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");

    const del = menu(page).getByRole("button", { name: "Delete" });
    const inStrip = () =>
      del.evaluate((el) => {
        const strip = el.closest(".editor-scroll")!.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return box.left >= strip.left - 1 && box.right <= strip.right + 1;
      });
    const tapAt = async (target: Locator) => {
      let [x, y] = [0, 0];
      // Asked again while the strip is still sliding; at rest, what is drawn at the spot must be the control itself.
      await expect(async () => {
        const box = (await target.boundingBox())!;
        [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        expect(await target.evaluate((el, [px, py]) => el.contains(document.elementFromPoint(px, py)), [x, y]), "what a finger lands on").toBe(true);
      }).toPass({ timeout: 3000 });
      await page.touchscreen.tap(x, y);
    };
    // As many taps on the arrow as it takes, each where it is drawn, and never more than a few.
    for (let taps = 0; taps < 4 && !(await inStrip()); taps++) {
      await tapAt(menu(page).getByRole("button", { name: "More tools" }));
      await page.waitForTimeout(600);
    }
    expect(await inStrip(), "Delete is in reach").toBe(true);
    await tapAt(del);
    await expect(blocks(page)).toHaveCount(before - 1);
  });
});

test("in the header's summary, which is no block, the text bar offers no Duplicate or Delete", async ({ page }) => {
  await signIn(page);
  await page.goto(EDIT);
  await expect(blocks(page).first()).toBeVisible();
  const before = await blocks(page).count();
  // A block's text first, so a block was selected a moment ago: the summary must not inherit its tools.
  await firstText(page).click();
  await expect(menu(page).getByRole("button", { name: "Delete" })).toBeVisible();

  await canvas(page).locator(".case-header .tiptap.ProseMirror").first().click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  await expect(menu(page).getByRole("button", { name: "Bold" })).toBeVisible();
  await expect(menu(page).getByRole("button", { name: "Delete" })).toHaveCount(0);
  await expect(menu(page).getByRole("button", { name: "Duplicate" })).toHaveCount(0);
  await expect(blocks(page)).toHaveCount(before);
});

// Bernardo, Dec 30, 2026: "Using the left and right arrows on my keyboard skips past the first character". The caret
// at a link's end sat inside the link, so a letter typed there joined it, and the next place to type was a letter on.
test("a letter typed right after a link is plain text, and the arrow keys step one letter at a time around it", async ({ page }) => {
  await signIn(page);
  await page.goto(EDIT);
  const text = firstText(page);
  await text.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("the live buildlease");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 10; i++) await page.keyboard.press("Shift+ArrowLeft");
  await menu(page).getByRole("button", { name: "Link" }).click();
  await page.keyboard.type("https://example.com");
  await page.getByRole("button", { name: "Set link" }).click();
  const link = text.locator("a");
  await expect(link).toHaveText("live build");

  // From the paragraph's end, five steps left is the link's end: the missing letter goes in there, outside the link.
  await text.click();
  await page.keyboard.press("End");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("p");
  await expect(link).toHaveText("live build");
  await expect(text.locator("p").first()).toHaveText("the live buildplease");

  // One step right is one letter on, and one step back from the link's end is inside the link.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type("1");
  await expect(text.locator("p").first()).toHaveText("the live buildpl1ease");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("s");
  await expect(link).toHaveText("live builsd");

  // A typed address still becomes a link on its own.
  await page.keyboard.press("End");
  await page.keyboard.type(" www.example.org ");
  await expect(text.locator("a")).toHaveCount(2);
});
