import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, pastSheet, settle } from "./chrome";

/**
 * Bernardo, Dec 30, 2026, on his phone in the editor: an embedded page still drew its short desktop strip there after
 * the public page had its phone height. The editor on a phone draws what visitors see, and the block has no height to
 * set while it does, so the phone's box is never stored as the one shape. On a throwaway made with the New button and
 * deleted at the end.
 */
const TITLE = `E2E phone sized ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-phone-sized-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const box = async (page: Page) => (await canvas(page).locator(".embed-box").boundingBox())!;
const heightPoints = (page: Page) => canvas(page).locator(".editor-point[data-height]");

async function select(page: Page) {
  await canvas(page).getByRole("button", { name: "Embed", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(canvas(page).getByText("Embed selected")).toBeAttached();
}

test("an embedded page is drawn at its phone height on a narrow canvas, with no height to set there, and its shape is as it was back on a wide one", async ({ page }) => {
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

  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Embed", exact: true }).click();
  await expect(canvas(page).getByText("Embed selected")).toBeAttached();
  await menu(page).getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog", { name: "Embed block · Settings" }).getByLabel("Link to embed").fill("https://demo.invalid/page");
  await page.keyboard.press("Escape");
  await settle(page);

  // Wide: the block's own shape, and its points set a height.
  await expect(canvas(page).locator(".embed-box")).toHaveAttribute("data-phone-tall", "");
  const wide = await box(page);
  expect(wide.width / wide.height).toBeGreaterThan(1.5);
  await expect(heightPoints(page)).toHaveCount(4);
  await fold(page);

  // A phone held upright: as tall as the box stands on a desktop, up to 85% of the canvas, and nothing sets a height.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await box(page)).height).toBeGreaterThan(500);
  const phone = await box(page);
  expect(phone.width).toBeLessThan(390);
  await select(page);
  // Stacked, a block's points set a height alone, so with none to set there are no points.
  await expect(canvas(page).locator(".editor-point")).toHaveCount(0);
  await fold(page);

  // Wide again: the same box as before, so nothing of the phone's was stored, and the points set a height again.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(async () => Math.round((await box(page)).height)).toBe(Math.round(wide.height));
  await select(page);
  await expect(heightPoints(page)).toHaveCount(4);
  await fold(page);

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
