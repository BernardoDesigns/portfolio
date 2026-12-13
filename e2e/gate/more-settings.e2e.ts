import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, status } from "./chrome";

/** Settings for Divider, Spacer and Before / after, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E more settings ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-more-settings-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const popover = (page: Page, name: string) => page.getByRole("dialog", { name: `${name} block · Settings` });

async function add(page: Page, type: string) {
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: type, exact: true }).click();
  await expect(canvas(page).getByText(`${type} selected`)).toBeAttached();
}
async function settings(page: Page, type: string) {
  await bar(page).getByRole("button", { name: "Settings" }).click();
  await expect(popover(page, type)).toBeVisible();
  return popover(page, type);
}
async function select(page: Page, name: string) {
  await canvas(page).getByRole("button", { name, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(canvas(page).getByText(`${name} selected`)).toBeAttached();
}
async function saved(page: Page) {
  await fold(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

test("Divider and Spacer sizes, Before / after images, labels and start: set, saved, reloaded", async ({ page }) => {
  // Three reloads, an upload and three autosaves: about 20s locally, and CI runs up to three times slower.
  test.slow();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 20_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  await add(page, "Divider");
  await (await settings(page, "Divider")).getByLabel("Size").selectOption("lg");
  await expect(canvas(page).locator("hr.divider-lg")).toBeAttached();
  await page.keyboard.press("Escape");
  await fold(page);

  await add(page, "Spacer");
  await (await settings(page, "Spacer")).getByLabel("Size").selectOption("sm");
  await expect(canvas(page).locator(".spacer-sm")).toBeAttached();
  await page.keyboard.press("Escape");
  await fold(page);

  await add(page, "Before / after");
  const pair = await settings(page, "Before / after");
  const png = await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#c2b8a3" } }).png().toBuffer();
  await pair.locator('input[data-field="replace"]').first().setInputFiles({ name: "old.png", mimeType: "image/png", buffer: png });
  await expect(pair.getByText("old.png")).toBeVisible({ timeout: 15_000 });
  await pair.getByLabel("Before label").fill("Then");
  await pair.getByLabel("After label").fill("Now");
  await pair.getByLabel("Slider starts at (%)").fill("30");
  await page.keyboard.press("Escape");
  await expect(canvas(page).locator(`img[src^="/media/${SLUG}/"]`)).toHaveCount(1);
  await saved(page);

  // Saved: a reload keeps every setting.
  await page.reload();
  await expect(blocks(page)).toHaveCount(4, { timeout: 20_000 });
  await expect(canvas(page).locator("hr.divider-lg")).toBeAttached();
  await expect(canvas(page).locator(".spacer-sm")).toBeAttached();
  await select(page, "Before / after");
  const again = await settings(page, "Before / after");
  await expect(again.getByText("old.png")).toBeVisible();
  await expect(again.getByLabel("Before label")).toHaveValue("Then");
  await expect(again.getByLabel("After label")).toHaveValue("Now");
  await expect(again.getByLabel("Slider starts at (%)")).toHaveValue("30");
  // Out of range never lands: the stored start stays.
  await again.getByLabel("Slider starts at (%)").fill("140");
  await page.keyboard.press("Escape");
  await fold(page);
  // Nothing changed, so nothing saves: the draft stands as it was.
  await expect(status(page)).toHaveText("Unpublished changes");
  await page.reload();
  await expect(blocks(page)).toHaveCount(4, { timeout: 20_000 });
  await select(page, "Before / after");
  await expect((await settings(page, "Before / after")).getByLabel("Slider starts at (%)")).toHaveValue("30");
  await page.keyboard.press("Escape");
  await fold(page);
  await select(page, "Divider");
  await expect((await settings(page, "Divider")).getByLabel("Size")).toHaveValue("lg");
  await page.keyboard.press("Escape");
  await fold(page);

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
