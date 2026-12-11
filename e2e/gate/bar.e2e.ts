import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

// Not a slug the other files edit, and nothing here publishes: it only leaves a draft in the test drafts folder.
const SLUG = "sample-field-notes";

// Recorded on every run: the film of the bar's modes.
test.use({ video: { mode: "on", size: { width: 1280, height: 800 } }, viewport: { width: 1280, height: 800 } });

const bar = (page: Page) => page.locator(".editor-bar");
const canvas = (page: Page) => page.frameLocator("iframe");

test("one bar: page mode → block mode → duplicate, undo, redo → devices", async ({ page }) => {
  await page.goto(`/edit/sign-in?next=%2Fedit%2Fwork%2F${SLUG}`);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(canvas(page).locator("body")).not.toBeEmpty({ timeout: 20_000 });

  // Page mode, and nothing of Puck's own chrome: no header, no sidebars, no per-block action bar.
  await expect(bar(page)).toHaveAttribute("aria-label", "Page tools");
  await expect(page.locator("header").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Toggle left sidebar" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo" })).toHaveAttribute("aria-disabled", "true");
  await page.waitForTimeout(600);

  // Block mode: duplicate, then undo and redo it through Puck's history.
  const blocks = canvas(page).locator("[data-puck-component]");
  const before = await blocks.count();
  await blocks.nth(1).click({ position: { x: 5, y: 5 } });
  await expect(bar(page)).toHaveAttribute("aria-label", /^(Block|Image) tools$/);
  await page.waitForTimeout(600);
  await bar(page).getByRole("button", { name: "Duplicate" }).click();
  await expect(blocks).toHaveCount(before + 1);
  await bar(page).getByRole("button", { name: "Done" }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Page tools");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(blocks).toHaveCount(before);
  // Each history step leaves the bar in page mode, so the next press finds Undo where it was.
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(blocks).toHaveCount(before + 1);
  await expect(bar(page)).toHaveAttribute("aria-label", "Page tools");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(blocks).toHaveCount(before);

  // Devices set Puck's viewport: the canvas narrows to a phone and back.
  await page.getByRole("button", { name: "Phone preview" }).click();
  await expect.poll(() => page.locator("iframe").evaluate((f) => Math.round(f.getBoundingClientRect().width))).toBe(375);
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Desktop preview" }).click();
  await expect.poll(() => page.locator("iframe").evaluate((f) => Math.round(f.getBoundingClientRect().width))).toBe(1280);
  await page.waitForTimeout(600);
});
