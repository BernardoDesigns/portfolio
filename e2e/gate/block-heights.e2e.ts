import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, status, pastSheet } from "./chrome";

/**
 * Every block's corner points set a height as well as a width (Bernardo, Dec 17 2026). A picture keeps a shape and is
 * cropped to it, text keeps room under its words. On a throwaway made with the New button and deleted at the end.
 */
const TITLE = `E2E block heights ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-block-heights-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const point = (page: Page, corner: string) => canvas(page).locator(`.editor-point[data-corner="${corner}"]`).first();
const tall = async (page: Page, part: string) => (await canvas(page).locator(part).first().boundingBox())!.height;

async function add(page: Page, type: string) {
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: type, exact: true }).click();
  await expect(canvas(page).getByText(`${type} selected`)).toBeAttached();
}
/** A key on a corner point of the selected block. */
async function step(page: Page, corner: string, key: string) {
  await point(page, corner).focus();
  await page.keyboard.press(key);
}

test("a video's box, text and a heading take a height from their points; it saves, and the way back clears it", async ({ page }) => {
  test.slow();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 20_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  // A video with no link yet is its slot, in the slot's own shape with none stored. Down on a bottom point makes it taller
  // and stores the shape; Up, back at its own height, takes the shape off again.
  await add(page, "Video");
  const SLOT = ".video .empty-slot";
  const own = await tall(page, SLOT);
  await step(page, "br", "ArrowDown");
  await expect.poll(() => tall(page, SLOT)).toBeGreaterThan(own + 4);
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => tall(page, SLOT)).toBeLessThan(own + 4);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => tall(page, SLOT)).toBeGreaterThan(own + 12);
  // The same point still sets the columns.
  await page.keyboard.press("ArrowLeft");
  await expect(canvas(page).getByText(/^Columns \d+ to \d+ of 12$/)).toBeAttached();
  await fold(page);

  // A heading: Down adds room under its words, and Up, back at the words' own height, clears it.
  await add(page, "Section heading");
  const heading = canvas(page).locator(".section-heading").last();
  await step(page, "bl", "ArrowDown");
  await step(page, "bl", "ArrowDown");
  await expect(heading).toHaveAttribute("style", /--min-height:\s*\d+px/);
  await fold(page);

  // Text the same: the block the study starts with.
  await canvas(page).getByRole("button", { name: "Text", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(canvas(page).getByText("Text selected")).toBeAttached();
  const text = canvas(page).locator("[data-puck-dropzone] .rich-text").first();
  const words = await tall(page, "[data-puck-dropzone] .rich-text");
  await step(page, "br", "ArrowDown");
  await step(page, "br", "ArrowDown");
  await expect(text).toHaveAttribute("style", /--min-height:\s*\d+px/);
  await expect.poll(() => tall(page, "[data-puck-dropzone] .rich-text")).toBeGreaterThan(words);
  await fold(page);

  // A drag that starts in the page and crosses a point is no press on the point: the block keeps its height (Bernardo,
  // Dec 31, 2026: selecting words to the end of a text block, it "opens up way more than it should").
  await canvas(page).getByRole("button", { name: /^Section heading/ }).last().focus();
  await page.keyboard.press("Enter");
  await expect(canvas(page).getByText(/^Section heading.* selected$/)).toBeAttached();
  const before = await tall(page, ".section-heading >> nth=-1");
  const corner = (await point(page, "br").boundingBox())!;
  const at = { x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 };
  await page.mouse.move(at.x - 200, at.y - 30);
  await page.mouse.down();
  await page.mouse.move(at.x - 100, at.y - 10, { steps: 4 });
  await page.mouse.move(at.x, at.y, { steps: 6 });
  await page.mouse.move(at.x + 2, at.y + 2, { steps: 3 });
  await page.mouse.up();
  expect(Math.abs((await tall(page, ".section-heading >> nth=-1")) - before)).toBeLessThan(2);
  await fold(page);

  // Saved: a reload keeps each.
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
  await page.reload();
  await expect(blocks(page)).toHaveCount(3, { timeout: 20_000 });
  // The slot keeps the stored shape: taller for its width than the 16:9 it starts at (its columns changed, so not by height).
  const kept = (await canvas(page).locator(SLOT).first().boundingBox())!;
  expect(kept.width / kept.height).toBeLessThan(16 / 9 - 0.02);
  await expect(canvas(page).locator(".section-heading").last()).toHaveAttribute("style", /--min-height:\s*\d+px/);
  await expect(canvas(page).locator("[data-puck-dropzone] .rich-text").first()).toHaveAttribute("style", /--min-height:\s*\d+px/);
  await expect(menu(page)).toHaveCount(0);

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
