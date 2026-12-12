import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

/** Resize (docs/specs/resize.md) on the real canvas, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E resize ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-resize-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = (page: Page) => page.locator(".editor-bar");
const canvas = (page: Page) => page.frameLocator("iframe");
/** The drop zone's child around the nth block: it carries the stored columns. */
const placed = (page: Page, n: number) => canvas(page).locator("[data-puck-dropzone] > *").nth(n);
const status = (page: Page) => page.locator(".editor-bar .editor-save");

async function toPage(page: Page) {
  await bar(page).getByRole("button", { name: "Done" }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Page tools");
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
  await page.getByLabel("Title").fill(TITLE);
  await page.getByRole("button", { name: "New case study" }).click();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(placed(page, 0)).toBeAttached({ timeout: 20_000 });
  // A new block keeps the default placement: nothing stored.
  await expect(placed(page, 0)).not.toHaveAttribute("data-span");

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
  await bar(page).getByRole("button", { name: "Undo" }).click();
  await expect(placed(page, 0)).toHaveAttribute("data-start", String(start));
  await expect(placed(page, 0)).toHaveAttribute("data-span", String(span));

  // Image: the size presets write their columns, and the bar shows the one it sits on.
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await expect(bar(page).getByRole("button", { name: "Inline" })).toHaveAttribute("aria-pressed", "true");
  await bar(page).getByRole("button", { name: "Wide" }).click();
  await expect(placed(page, 1)).toHaveAttribute("data-span", "10");
  await expect(bar(page).getByRole("button", { name: "Wide" })).toHaveAttribute("aria-pressed", "true");
  // A span no preset has: none reads pressed.
  await canvas(page).getByRole("button", { name: "Resize right edge" }).first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(placed(page, 1)).toHaveAttribute("data-span", "9");
  await expect(bar(page).getByRole("button", { name: "Wide" })).toHaveAttribute("aria-pressed", "false");
  await bar(page).getByRole("button", { name: "Full" }).click();
  await expect(placed(page, 1)).toHaveAttribute("data-span", "12");

  // Saved: a reload keeps both.
  await toPage(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
  await page.reload();
  await expect(placed(page, 1)).toHaveAttribute("data-span", "12", { timeout: 20_000 });
  await expect(placed(page, 0)).toHaveAttribute("data-span", String(span));

  // Gone again: delete the throwaway.
  await bar(page).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
