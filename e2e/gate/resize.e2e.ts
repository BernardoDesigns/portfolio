import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, status, pastSheet } from "./chrome";

/** Resize (docs/specs/resize.md) on the real canvas, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E resize ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-resize-${TITLE.split(" ").at(-1)}`;
const PAIR = `E2E pair ${crypto.randomUUID().slice(0, 8)}`;
const PAIR_SLUG = `e2e-pair-${PAIR.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
/** The drop zone's child around the nth block: it carries the stored columns. */
const placed = (page: Page, n: number) => canvas(page).locator("[data-puck-dropzone] > *").nth(n);

async function toPage(page: Page) {
  await fold(page);
  await expect(menu(page)).toHaveCount(0);
}
async function selectText(page: Page) {
  await canvas(page).getByRole("button", { name: "Text", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
}

test("resize: a point's key and a point's drag write the columns, one undo step each; image presets write theirs; saved", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(placed(page, 0)).toBeAttached({ timeout: 20_000 });
  // A new block starts on columns of its own (layout.ts): a text on 3 to 10.
  await expect(placed(page, 0)).toHaveAttribute("data-start", "3");
  await expect(placed(page, 0)).toHaveAttribute("data-span", "8");

  // Keyboard: the right edge one seam in. The block now has columns of its own, starting where it sat.
  await selectText(page);
  await canvas(page).getByRole("button", { name: "Resize right edge" }).first().focus();
  await page.keyboard.press("ArrowLeft");
  // The columns line speaks only after a resize step (editor polish 1): it names where the edge is now.
  const columns = (await canvas(page).getByText(/^Columns \d+ to \d+ of 12$/).textContent())!;
  // Where an unplaced block starts is the site's layout to say, so the test reads it and doesn't assume column 1.
  const [start, to] = [Number(columns.split(" ")[1]), Number(columns.split(" ")[3])];
  const span = to - start + 1;
  await expect(placed(page, 0)).toHaveAttribute("data-start", String(start));
  await expect(placed(page, 0)).toHaveAttribute("data-span", String(span));

  // Puck keeps the last of any steps taken within 250ms of each other: a person's two gestures are never that close.
  await page.waitForTimeout(400);

  // Pointer: the left edge dragged two columns right, in several moves, is one step: Undo takes it back whole.
  const zone = (await canvas(page).locator("[data-puck-dropzone]").boundingBox())!;
  const point = (await canvas(page).getByRole("button", { name: "Resize left edge" }).first().boundingBox())!;
  const [x, y] = [point.x + point.width / 2, point.y + point.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Each move further apart than Puck's 250ms: were every move its own step, Undo would land one column short.
  for (const part of [1, 2]) {
    await page.mouse.move(x + (zone.width / 12) * part, y);
    await expect(placed(page, 0)).toHaveAttribute("data-start", String(start + part));
    await page.waitForTimeout(400);
  }
  await page.mouse.up();
  await expect(placed(page, 0)).toHaveAttribute("data-span", String(span - 2));
  await page.waitForTimeout(400);
  await toPage(page);
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(placed(page, 0)).toHaveAttribute("data-start", String(start));
  await expect(placed(page, 0)).toHaveAttribute("data-span", String(span));

  // Image: no size presets. The corner points are the one way to size it, from the columns a new image starts on.
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  for (const gone of ["Inline", "Wide", "Full"]) await expect(bar(page).getByRole("button", { name: gone })).toHaveCount(0);
  await canvas(page).getByRole("button", { name: "Resize right edge" }).first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(placed(page, 1)).toHaveAttribute("data-start", "3");
  await expect(placed(page, 1)).toHaveAttribute("data-span", "7");

  // Every content block takes a size: a section heading has its points, and a key on one writes its columns.
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Section heading", exact: true }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  const edge = canvas(page).getByRole("button", { name: "Resize right edge" }).first();
  await expect(edge).toBeVisible();
  const headed = canvas(page).locator("[data-puck-dropzone] > *").nth(2);
  // An empty title still has a box to click into (its placeholder), and takes typing.
  const title = headed.locator("h2 [contenteditable]");
  await expect(title).toHaveAttribute("data-placeholder", "Heading");
  await title.click();
  await page.keyboard.type("Outcome");
  await expect(headed.locator("h2")).toHaveText("Outcome");
  await expect(headed).toHaveAttribute("data-span", "10");
  await edge.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(headed).toHaveAttribute("data-span", /^\d+$/);
  const headSpan = await headed.getAttribute("data-span");

  // Saved: a reload keeps both.
  await toPage(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
  await page.reload();
  await expect(placed(page, 1)).toHaveAttribute("data-span", "7", { timeout: 20_000 });
  await expect(canvas(page).locator("[data-puck-dropzone] > *").nth(2)).toHaveAttribute("data-span", headSpan!);
  await expect(placed(page, 0)).toHaveAttribute("data-span", String(span));

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});

/** The columns the nth block keeps, read off the drop zone's child. */
async function columnsOf(page: Page, n: number) {
  const [start, span] = await Promise.all(["data-start", "data-span"].map((name) => placed(page, n).getAttribute(name)));
  return { start: Number(start), end: Number(start) + Number(span) - 1 };
}
/** One seam step on a point of the selected block, waited for: the stored columns change. */
async function step(page: Page, n: number, point: "Resize left edge" | "Resize right edge", key: "ArrowLeft" | "ArrowRight") {
  const before = await columnsOf(page, n);
  await canvas(page).locator("[data-puck-dropzone] > *").nth(n).getByRole("button", { name: point }).first().focus();
  await page.keyboard.press(key);
  await expect.poll(async () => JSON.stringify(await columnsOf(page, n))).not.toBe(JSON.stringify(before));
  return columnsOf(page, n);
}

// The editor canvas grid (docs/specs/editor-canvas-grid.md) in the real canvas iframe, under Puck's own stylesheet:
// the spec's core task, "Put the text beside the picture", then the drop back to a row of its own.
test("canvas grid: text and picture pulled onto one row sit side by side on the canvas, and an overlap drops the later one", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(PAIR);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${PAIR_SLUG}`, { timeout: 10_000 });
  await expect(placed(page, 0)).toBeAttached({ timeout: 20_000 });

  // The drop zone is the grid, on the article's own columns.
  const zone = canvas(page).locator("[data-puck-dropzone]");
  await expect(zone).toHaveCSS("display", "grid");

  // Two blocks, each on a row of its own: the text, then a picture under it.
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await step(page, 1, "Resize right edge", "ArrowLeft");
  await selectText(page);
  let text = await step(page, 0, "Resize right edge", "ArrowLeft");
  const box = async (n: number) => (await placed(page, n).boundingBox())!;
  expect((await box(1)).y).toBeGreaterThanOrEqual((await box(0)).y + (await box(0)).height - 1);

  // The text's right point pulled in until it keeps four columns.
  while (text.end - text.start + 1 > 4) text = await step(page, 0, "Resize right edge", "ArrowLeft");
  // The picture's left point pulled over until it starts past the text, and its right point in until four columns.
  await canvas(page).getByRole("button", { name: /^Image/ }).focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  let image = await columnsOf(page, 1);
  while (image.start <= text.end) image = await step(page, 1, "Resize left edge", "ArrowRight");
  while (image.end - image.start + 1 > 4) image = await step(page, 1, "Resize right edge", "ArrowLeft");

  // One row: the same top, the picture to the text's right, each as wide as its columns.
  const seam = (await zone.boundingBox())!.width / 12;
  const [a, b] = [await box(0), await box(1)];
  expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
  expect(b.x).toBeGreaterThanOrEqual(a.x + a.width - 1);
  expect(Math.abs(a.width - seam * (text.end - text.start + 1))).toBeLessThanOrEqual(1);
  expect(Math.abs(b.x - a.x - seam * (image.start - text.start))).toBeLessThanOrEqual(1);

  // Back over the text's last column: the later block drops to a row of its own, still on its columns.
  await page.waitForTimeout(400);
  while (image.start > text.end) image = await step(page, 1, "Resize left edge", "ArrowLeft");
  const [c, d] = [await box(0), await box(1)];
  expect(d.y).toBeGreaterThanOrEqual(c.y + c.height - 1);
  expect(Math.abs(d.x - c.x - seam * (image.start - text.start))).toBeLessThanOrEqual(1);

  await toPage(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
