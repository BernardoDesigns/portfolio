import { devices, expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { chip, fold, menu, pageTools, pastSheet } from "./chrome";

/** A draft's unfilled media blocks on the real canvas, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E slots ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-slots-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const picker = (page: Page) => canvas(page).getByRole("dialog", { name: "Add block" });
const slots = (page: Page) => canvas(page).locator("[data-puck-dropzone] .empty-slot");

test("an unfilled media block is a named slot that still selects, and Publish walks to each thing to fill, one at a time", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  // One of each media block, picked by name: each lands as its slot, and no picture with no file behind it is drawn.
  let count = 1;
  for (const [find, name] of [["image", "Image"], ["video", "Video"], ["before", "Before / after"], ["figma", "Embed"]]) {
    await canvas(page).getByRole("button", { name: "Add block" }).last().click();
    await picker(page).getByRole("combobox", { name: "Filter block types" }).fill(find);
    await page.keyboard.press("Enter");
    await expect(blocks(page)).toHaveCount(++count);
    await expect(slots(page).last()).toContainText(name);
    await fold(page);
  }
  await expect(slots(page)).toHaveCount(4);
  await expect(canvas(page).locator('[data-puck-dropzone] img[src=""], [data-puck-dropzone] img:not([src])')).toHaveCount(0);
  // The slot holds the block's place: as wide as its block and a real height, not a line.
  const box = (await slots(page).first().boundingBox())!;
  expect(box.width).toBeGreaterThan(300);
  expect(box.height).toBeGreaterThan(150);

  // A press on the image's slot selects the block as a press on a picture does: its tools, with the way to a file.
  await slots(page).first().click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");
  // No picture yet, so the tool says Upload, not Replace (Bernardo, Dec 24, 2026).
  await expect(menu(page).getByRole("button", { name: "Upload image" })).toBeVisible();
  await expect(menu(page).getByRole("button", { name: "Replace image" })).toHaveCount(0);
  await fold(page);

  // Publish still refuses, and walks to each thing to fill, one at a time, by the block's name and place, never an id.
  // Five: the image, the video's link, the before and the after picture, the Figma link.
  await (await pageTools(page)).getByRole("button", { name: "Publish" }).click();
  const walk = chip(page).locator(".editor-walk");
  await expect(walk).toContainText("1 of 5 · Image, block 2", { timeout: 15_000 });
  await expect(walk).toContainText("No picture yet.");
  await expect(walk).not.toContainText("content[");
  // The walk chooses the image, as a click on it would, and focus stays in the walk.
  await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");
  await walk.getByRole("button", { name: "Next" }).click();
  await expect(walk).toContainText("2 of 5 · Video, block 3");
  await walk.getByRole("button", { name: "Back" }).click();
  await expect(walk).toContainText("1 of 5 · Image, block 2");

  // Show all lists the open ones, each a jump. The Figma link is pasted where the walk opened Settings: ticked, then on.
  await walk.getByRole("button", { name: "Show all" }).click();
  await expect(walk.locator(".editor-walk-row")).toHaveCount(5);
  await walk.getByRole("button", { name: /^Embed, block 5/ }).click();
  await expect(walk).toContainText("5 of 5 · Embed, block 5");
  const link = page.getByLabel("Link to embed");
  await expect(link).toBeVisible();
  await link.fill("https://www.figma.com/design/abc123/Walk");
  await expect(walk).toContainText("Fixed.");
  // A beat later the walk goes round to the first one still open.
  await expect(walk).toContainText("1 of 5 · Image, block 2", { timeout: 5_000 });
  await walk.getByRole("button", { name: "Show all" }).click();
  await expect(walk).toContainText("5 things to fix · 1 done");
  await expect(walk.locator(".editor-walk-row")).toHaveCount(4);

  // Esc ends the walk and stays in edit mode.
  await walk.getByRole("button", { name: "One at a time" }).click();
  await page.keyboard.press("Escape");
  await expect(walk).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});

test.describe("on a phone", () => {
  const { defaultBrowserType: _engine, ...iphone } = devices["iPhone 13"];
  test.use(iphone);
  const PHONE_TITLE = `E2E walk ${crypto.randomUUID().slice(0, 8)}`;
  const PHONE_SLUG = `e2e-walk-${PHONE_TITLE.split(" ").at(-1)}`;

  /** A tap where the control is drawn, after checking it's on screen: a tap that had to scroll would pass only here. */
  async function tap(page: Page, target: ReturnType<Page["locator"]>) {
    await expect(target).toBeVisible();
    const box = (await target.boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.y >= 0 && box.y + box.height <= view.height && box.x >= 0 && box.x + box.width <= view.width).toBe(true);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  }

  test("the walk's controls are in reach of a thumb, and a tap on the page's ground ends it", async ({ page }) => {
    await page.goto("/edit/sign-in");
    await page.getByLabel("Password").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Start editing" }).tap();
    await expect(page).toHaveURL("/edit", { timeout: 10_000 });
    await pastSheet(page);
    await page.getByRole("button", { name: "+ New case study" }).tap();
    await page.getByLabel("Case study title").fill(PHONE_TITLE);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`/edit/work/${PHONE_SLUG}`, { timeout: 10_000 });
    // Edit pages don't let iOS zoom in on a field: a zoom that outlives the keyboard leaves the bar under the screen.
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /maximum-scale=1/);

    // Something for Publish to ask for: an image block with no picture yet.
    await page.frameLocator("iframe").getByRole("button", { name: "Add block" }).last().tap();
    await page.frameLocator("iframe").getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).tap();
    await expect(page.frameLocator("iframe").locator(".empty-slot")).toHaveCount(1);

    const wrap = chip(page);
    if (!(await wrap.getByRole("group", { name: "Page tools" }).isVisible())) await wrap.locator(".editor-chip > button").tap();
    await tap(page, wrap.getByRole("group", { name: "Page tools" }).getByRole("button", { name: "Publish" }));
    const walk = wrap.locator(".editor-walk");
    await expect(walk).toContainText("1 of", { timeout: 15_000 });
    await expect(walk).toContainText("Image");
    await tap(page, walk.getByRole("button", { name: "Show all" }));
    await tap(page, walk.locator(".editor-walk-row").first());
    await expect(walk).toContainText("1 of");

    // The header's ground, beside the title: no element, so the walk ends.
    // The walk scrolled to the image block, so the header comes back into view first.
    const header = page.frameLocator("iframe").locator(".case-header");
    await header.locator(".case-eyebrow").scrollIntoViewIfNeeded();
    const box = (await header.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width - 8, box.y + 8);
    await expect(walk).toHaveCount(0);
    // Ended, not just hidden with a folded bar: opened again, the bar has no walk under it.
    const tools = wrap.getByRole("group", { name: "Page tools" });
    if (!(await tools.isVisible())) await wrap.locator(".editor-chip > button").tap();
    await expect(tools).toBeVisible();
    await expect(walk).toHaveCount(0);

    // Gone again: delete the throwaway.
    await tap(page, wrap.getByRole("group", { name: "Page tools" }).getByRole("button", { name: /^Page/ }));
    await tap(page, page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }));
    await tap(page, page.getByRole("button", { name: "Delete case study" }));
    await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  });
});
