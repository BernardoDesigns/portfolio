import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fold, pageTools, pastSheet, status } from "./chrome";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";

/**
 * A block as wide as the page (docs/specs/edge-to-edge-blocks.md; Bernardo, Dec 30, 2026). On a throwaway copy of a
 * sample: its draft only. The window is wider than the frame, so the gutters are real.
 */
const SLUG = THROWAWAY.edge;
const SHOTS = process.env.EDGE_SHOTS;

test.use({ viewport: { width: 1600, height: 900 } });

const canvas = (page: Page) => page.frameLocator("iframe");
/** The drop zone's child around the first image: it carries the stored columns. */
const placed = (page: Page) => canvas(page).locator("[data-puck-dropzone] > *:has(figure.block-image)").first();
const point = (page: Page, side: "left" | "right") => canvas(page).getByRole("button", { name: new RegExp(`^Resize ${side} edge`) }).first();
const line = (page: Page) => canvas(page).locator('p[role="status"]').last();
const width = (page: Page) => canvas(page).locator("html").evaluate((html) => html.clientWidth);

async function select(page: Page, name: RegExp) {
  await canvas(page).getByRole("button", { name }).first().focus();
  await page.keyboard.press("Enter");
}
async function presses(page: Page, side: "left" | "right", key: string, times: number) {
  await point(page, side).focus();
  for (let i = 0; i < times; i++) await page.keyboard.press(key);
}

test("an image goes edge to edge by key and by drag and comes back, text cannot, and the page shows it at every width, nothing wider than the window", async ({ page, context }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.goto(`/edit/work/${SLUG}`);
  await expect(placed(page)).toBeAttached({ timeout: 20_000 });

  // Text stops at the columns: every key it has, and one more each way.
  await select(page, /^Text 1 of/);
  await presses(page, "left", "ArrowLeft", 13);
  await presses(page, "right", "ArrowRight", 13);
  await expect(line(page)).toHaveText("Columns 1 to 12 of 12");
  await expect(canvas(page).locator("[data-puck-dropzone] > [data-edge]")).toHaveCount(0);
  await page.waitForTimeout(400);

  // The image, out to columns 1 to 12 first, and it is not edge to edge yet.
  await select(page, /^Image: Warm/);
  // The left point's key never takes it past the grid while the right side is short of column 12.
  await presses(page, "left", "ArrowLeft", 12);
  await expect(placed(page)).toHaveAttribute("data-start", "1");
  await expect(placed(page)).not.toHaveAttribute("data-edge");
  await point(page, "right").focus();
  for (let i = 0; i < 12 && (await placed(page).getAttribute("data-span")) !== "12"; i++) await page.keyboard.press("ArrowRight");
  await expect(placed(page)).toHaveAttribute("data-span", "12");
  await expect(placed(page)).not.toHaveAttribute("data-edge");
  const onColumns = (await placed(page).locator("figure").boundingBox())!;
  expect(onColumns.width).toBeCloseTo(1280, 0);

  // One more press past the grid: edge to edge, said so, as wide as the canvas.
  await page.keyboard.press("ArrowRight");
  await expect(placed(page)).toHaveAttribute("data-edge", "");
  await expect(line(page)).toHaveText("Edge to edge");
  const view = await width(page);
  const full = (await placed(page).locator("figure").boundingBox())!;
  expect(full.x).toBeCloseTo(0, 0);
  expect(full.width).toBeCloseTo(view, 0);
  // Every point and the handle can be pressed: their marks are inside the window.
  for (const control of await canvas(page).locator(".editor-frame :is(.editor-point, .editor-handle)").all()) {
    const box = (await control.boundingBox())!;
    expect(box.x, "a control's left").toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, "a control's right").toBeLessThanOrEqual(view);
  }
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "editor-edge.png") });

  // The opposite key brings that side in a column, and the block is on columns again.
  await page.waitForTimeout(400);
  await presses(page, "right", "ArrowLeft", 1);
  await expect(placed(page)).not.toHaveAttribute("data-edge");
  await expect(placed(page)).toHaveAttribute("data-span", "11");
  await expect(line(page)).toHaveText("Columns 1 to 11 of 12");

  // By pointer: the right point dragged to the window's edge. Half a column past the grid is not far enough: it takes more
  // than half the gutter. Back in, it stays edge to edge until the pointer is on the grid again: then columns 1 to 12.
  await page.waitForTimeout(400);
  const grid = (await canvas(page).locator("[data-puck-dropzone]").boundingBox())!;
  const frame = (await page.locator("iframe").boundingBox())!;
  const grab = async () => {
    const box = (await point(page, "right").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    return box.y + box.height / 2;
  };
  const gutter = frame.x + view - (grid.x + grid.width);
  expect(gutter).toBeGreaterThan(120);
  let y = await grab();
  await page.mouse.move(grid.x + grid.width + gutter / 2 - 10, y, { steps: 8 });
  await expect(placed(page)).toHaveAttribute("data-span", "12");
  await expect(placed(page)).not.toHaveAttribute("data-edge");
  await page.mouse.move(frame.x + view - 6, y, { steps: 8 });
  await expect(placed(page)).toHaveAttribute("data-edge", "");
  await page.mouse.up();
  await page.waitForTimeout(400);
  y = await grab();
  await page.mouse.move(grid.x + grid.width + 8, y, { steps: 8 });
  await expect(placed(page)).toHaveAttribute("data-edge", "");
  await page.mouse.move(grid.x + grid.width - 8, y, { steps: 8 });
  await expect(placed(page)).not.toHaveAttribute("data-edge");
  await expect(placed(page)).toHaveAttribute("data-span", "12");
  await page.mouse.up();
  await page.waitForTimeout(400);
  y = await grab();
  await page.mouse.move(frame.x + view - 6, y, { steps: 8 });
  await page.mouse.up();
  await expect(placed(page)).toHaveAttribute("data-edge", "");

  // A point pulled up to set the height, the pointer wandering in over the grid on the way: shorter, still edge to edge.
  await page.waitForTimeout(400);
  const tall = (await placed(page).locator("img").boundingBox())!.height;
  // Mid window, clear of the editor's own buttons in the window's corner.
  await canvas(page).locator('.editor-point[data-corner="br"]').evaluate((el) => el.scrollIntoView({ block: "center" }));
  const low = (await canvas(page).locator('.editor-point[data-corner="br"]').boundingBox())!;
  await page.mouse.move(low.x + low.width / 2, low.y + low.height / 2);
  await page.mouse.down();
  await page.mouse.move(grid.x + grid.width - 60, low.y + low.height / 2 - 260, { steps: 10 });
  await page.mouse.up();
  await expect(placed(page)).toHaveAttribute("data-edge", "");
  expect((await placed(page).locator("img").boundingBox())!.height).toBeLessThan(tall - 100);

  // Saved. Preview is the public page drawing the saved draft: wider than the frame, at the frame, on a tablet and on a
  // phone the figure and its picture are the window's width, the other images keep their columns,
  // and nothing is wider than the window.
  await fold(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  const [pub] = await Promise.all([context.waitForEvent("page"), page.locator(".editor-layer").getByRole("menuitem", { name: "Preview" }).click()]);
  await expect(pub.getByText("Draft preview.")).toBeVisible();
  for (const size of [{ width: 1600, height: 900 }, { width: 1280, height: 800 }, { width: 744, height: 1133 }, { width: 390, height: 844 }]) {
    await pub.setViewportSize(size);
    await pub.reload();
    const figure = pub.locator("article > figure.block-image[data-edge]");
    await expect(figure).toHaveCount(1);
    const wide = await pub.evaluate(() => document.documentElement.clientWidth);
    const box = (await figure.boundingBox())!;
    expect(box.x, `left at ${size.width}`).toBeCloseTo(0, 0);
    expect(box.width, `width at ${size.width}`).toBeCloseTo(wide, 0);
    const img = (await figure.locator("img").boundingBox())!;
    expect(img.width, `picture at ${size.width}`).toBeCloseTo(wide, 0);
    // The other images keep their columns.
    const other = (await pub.locator("article > figure.block-image:not([data-edge])").first().boundingBox())!;
    expect(other.x, `the next image at ${size.width}`).toBeGreaterThan(10);
    // Nothing is wider than the window (the body clips sideways overflow, so a scroll test would prove nothing).
    expect(await pub.evaluate(() => Math.max(...[...document.querySelectorAll("article *")].map((el) => el.getBoundingClientRect().right))), `right edge at ${size.width}`).toBeLessThanOrEqual(wide + 1);
    if (SHOTS) {
      await figure.scrollIntoViewIfNeeded();
      await figure.locator("img").evaluate((img: HTMLImageElement) => img.decode().catch(() => {}));
      await pub.evaluate(() => window.scrollBy(0, -120));
      await pub.screenshot({ path: path.join(SHOTS, `public-${size.width}.png`) });
    }
  }
});
