import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, pastSheet } from "./chrome";

/** Drag beside (docs/specs/drag-beside.md) on the real canvas, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E beside ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-beside-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const placed = (page: Page, n: number) => canvas(page).locator("[data-puck-dropzone] > *").nth(n);
const box = async (page: Page, n: number) => (await placed(page, n).boundingBox())!;
async function columnsOf(page: Page, n: number) {
  const [start, span] = await Promise.all(["data-start", "data-span"].map((name) => placed(page, n).getAttribute(name)));
  return { start: Number(start), span: Number(span) };
}
/** A point's key until the block keeps `span` columns. */
async function narrow(page: Page, n: number, span: number) {
  for (let guard = 0; guard < 12; guard += 1) {
    await placed(page, n).getByRole("button", { name: "Resize right edge" }).first().focus();
    await page.keyboard.press("ArrowLeft");
    await expect(placed(page, n)).toHaveAttribute("data-span", /\d+/);
    if ((await columnsOf(page, n)).span <= span) return;
  }
}
/** The selected block's handle, pressed at its outer edge (a corner point's hit area can lie over its middle). */
async function grab(page: Page) {
  const handle = (await canvas(page).getByRole("button", { name: "Move block" }).boundingBox())!;
  const at = { x: handle.x + 4, y: handle.y + handle.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  return at;
}

test("drag beside: the handle carries a picture beside the text, one undo step; Esc mid-drag writes nothing; Left and Right step a column", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(canvas(page).locator("[data-puck-dropzone] > *").first()).toBeAttached({ timeout: 20_000 });

  // A text and a picture, four columns each, each on a row of its own with the same start.
  await canvas(page).getByRole("button", { name: "Text", exact: true }).focus();
  await page.keyboard.press("Enter");
  await narrow(page, 0, 4);
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");
  await narrow(page, 1, 4);
  const text = await columnsOf(page, 0);
  const before = await columnsOf(page, 1);
  const [a, b] = [await box(page, 0), await box(page, 1)];
  expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 1);
  const seam = (await canvas(page).locator("[data-puck-dropzone]").boundingBox())!.width / 12;
  const beside = text.start + text.span;
  // Carried up into the text's row and right to the first free column.
  const [dx, dy] = [(beside - before.start) * seam, a.y + a.height / 2 - (b.y + b.height / 2)];
  await page.waitForTimeout(400);

  // Esc mid-drag: the strip shows, then nothing is written.
  let at = await grab(page);
  for (const part of [0.25, 0.5, 0.75, 1]) await page.mouse.move(at.x + dx * part, at.y + dy * part);
  await expect(canvas(page).locator(".editor-strip")).toContainText(`Columns ${beside} to ${beside + before.span - 1}`);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(canvas(page).locator(".editor-strip")).toHaveCount(0);
  expect(await columnsOf(page, 1)).toEqual(before);
  expect((await box(page, 1)).y).toBeGreaterThanOrEqual(a.y + a.height - 1);

  // The same carry, let go: the picture lands where the strip was, beside the text, in one row.
  await canvas(page).getByRole("button", { name: /^Image/ }).focus();
  await page.keyboard.press("Enter");
  await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");
  at = await grab(page);
  for (const part of [0.25, 0.5, 0.75, 1]) await page.mouse.move(at.x + dx * part, at.y + dy * part);
  const strip = (await canvas(page).locator(".editor-strip").boundingBox())!;
  await page.mouse.up();
  await expect(placed(page, 1)).toHaveAttribute("data-start", String(beside));
  expect(await columnsOf(page, 1)).toEqual({ start: beside, span: before.span });
  const [c, d] = [await box(page, 0), await box(page, 1)];
  expect(Math.abs(c.y - d.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(d.x - strip.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(d.width - strip.width)).toBeLessThanOrEqual(1);
  await expect(canvas(page).locator(".editor-strip")).toHaveCount(0);

  // Left and Right on the handle: one column each, the span kept.
  await page.waitForTimeout(400);
  await canvas(page).getByRole("button", { name: "Move block" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(placed(page, 1)).toHaveAttribute("data-start", String(beside + 1));
  await expect(canvas(page).getByRole("button", { name: "Move block" })).toBeFocused();
  await page.waitForTimeout(400);
  await page.keyboard.press("ArrowLeft");
  await expect(placed(page, 1)).toHaveAttribute("data-start", String(beside));
  expect((await columnsOf(page, 1)).span).toBe(before.span);
  await page.waitForTimeout(400);

  // Undo: the two key steps, then the drop as one step, back to its own row and columns.
  await fold(page);
  const tools = await pageTools(page);
  for (let step = 0; step < 3; step += 1) await tools.getByRole("button", { name: "Undo" }).click();
  await expect(placed(page, 1)).toHaveAttribute("data-start", String(before.start));
  expect((await box(page, 1)).y).toBeGreaterThanOrEqual((await box(page, 0)).y + (await box(page, 0)).height - 1);

  // A short window: a block held near its bottom edge scrolls the page under it, the strip still showing.
  await page.setViewportSize({ width: 1280, height: 420 });
  const scrolled = () => page.frames().find((frame) => frame.parentFrame())!.evaluate(() => window.scrollY);
  await page.frames().find((frame) => frame.parentFrame())!.evaluate(() => window.scrollTo(0, 0));
  await canvas(page).getByRole("button", { name: "Text", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(menu(page)).toHaveAttribute("aria-label", "Block tools");
  const frame = (await page.locator("iframe").boundingBox())!;
  at = await grab(page);
  for (const part of [0.5, 1]) await page.mouse.move(at.x, at.y + (frame.y + frame.height - 10 - at.y) * part);
  await expect.poll(scrolled).toBeGreaterThan(0);
  await expect(canvas(page).locator(".editor-strip")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await fold(page);

  // A carry keeps the block's size: a new text starts on columns 3 to 10, the strip shows those, and a sideways drop
  // stores the same eight columns at the new start (a block with none stored used to show and store 1 to 12).
  await page.setViewportSize({ width: 1280, height: 800 });
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Text", exact: true }).click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Block tools");
  await expect(placed(page, 2)).toHaveAttribute("data-span", "8");
  await page.waitForTimeout(400);
  at = await grab(page);
  for (const part of [0.5, 1]) await page.mouse.move(at.x, at.y - 30 * part);
  await expect(canvas(page).locator(".editor-strip")).toContainText("Columns 3 to 10");
  for (const part of [0.5, 1]) await page.mouse.move(at.x + seam * 2 * part, at.y - 30);
  await expect(canvas(page).locator(".editor-strip")).toContainText("Columns 5 to 12");
  await page.mouse.up();
  await expect(placed(page, 2)).toHaveAttribute("data-span", "8");
  await expect(placed(page, 2)).toHaveAttribute("data-start", "5");
  await fold(page);

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
