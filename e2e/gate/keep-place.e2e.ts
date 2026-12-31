import { chip, pageTools } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

// Edit mode opens where the page was, and leaves where the editor was (lib/shortcut/keep-place.ts). Bernardo, Dec 30,
// 2026: "when I am in scroll down a page and enter edit mode I want my scroll position to be tracked so it doesnt send
// me back up to the page". Nothing is typed, so nothing is saved.
const STUDY = "sample-field-notes";
const sheet = (page: Page) => page.locator(".draft-sheet");
const canvasY = (page: Page) => page.frameLocator("iframe").locator("html").evaluate(() => Math.round(scrollY));

test("the editor opens as far down as the public page was, and Exit puts the public page where the editor was", async ({ page }) => {
  // This browser has edited before, so the key lowers the sheet.
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit");
  await expect(sheet(page)).toHaveCount(0, { timeout: 10_000 });

  // A study, part way down.
  await page.goto(`/work/${STUDY}`);
  await expect(page.locator("html")).toHaveAttribute("data-edit-key", "on");
  const tall = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  expect(tall).toBeGreaterThan(900);
  await page.evaluate(() => scrollTo({ top: 700, behavior: "instant" }));
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL(`/edit/work/${STUDY}`, { timeout: 10_000 });
  await expect(chip(page)).toBeVisible({ timeout: 20_000 });
  // The canvas is where the page was, before the sheet has cleared and after.
  await expect.poll(() => canvasY(page)).toBe(700);
  await expect(sheet(page)).toHaveCount(0, { timeout: 10_000 });
  expect(await canvasY(page)).toBe(700);

  // It has let go: a scroll stays where he puts it.
  await page.frameLocator("iframe").locator("html").evaluate(() => scrollTo({ top: 300, behavior: "instant" }));
  await page.waitForTimeout(400);
  expect(await canvasY(page)).toBe(300);

  // Out: the public page opens where the editor was.
  await pageTools(page);
  await chip(page).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menuitem", { name: /Exit edit mode/ }).click();
  await expect(page).toHaveURL(`/work/${STUDY}`, { timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(300);
  await expect(sheet(page)).toHaveCount(0, { timeout: 10_000 });
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(300);

  // A reload of the editor, or the editor opened cold, starts at the top: the place was used once.
  await page.goto(`/edit/work/${STUDY}`);
  await expect(chip(page)).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(500);
  expect(await canvasY(page)).toBe(0);

  // Home keeps no place: its editor holds the opening story still, so the same distance down is somewhere else.
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-edit-key", "on");
  await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await expect(chip(page)).toBeVisible({ timeout: 20_000 });
  await expect(sheet(page)).toHaveCount(0, { timeout: 10_000 });
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(0);
});
