import { chip, pageTools } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// The draft sheet (components/sheet/draft-sheet.ts), wired: down on the way into edit mode, frosted on the way out.
const SLUG = THROWAWAY.hidden;
const sheet = (page: Page) => page.locator(".draft-sheet");

test("sign-in lowers the sheet over the loading editor, and it clears; a reload or another edit page shows none", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(sheet(page)).toContainText("You’re on the draft.");
  // His logo stands over the words, drawn from a picture that loaded.
  const logo = sheet(page).locator(".draft-sheet-logo");
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((el) => fetch(getComputedStyle(el).backgroundImage.slice(5, -2)).then((r) => r.ok && (r.headers.get("content-type") ?? "").startsWith("image/")))).toBe(true);
  expect(await logo.evaluate((el) => el.getBoundingClientRect().bottom <= el.parentElement!.querySelector("strong")!.getBoundingClientRect().top)).toBe(true);
  await expect(sheet(page)).toContainText("Changes save as you type. The public page stays as it is until you press Publish.");
  await expect(page).toHaveURL("/edit");
  // Its 3 seconds, then it clears and the page under it takes a press.
  await expect(sheet(page)).toHaveCount(0, { timeout: 10_000 });
  await page.reload();
  await expect(chip(page)).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  await page.goto(`/edit/work/${SLUG}`);
  await expect(chip(page)).toBeVisible({ timeout: 20_000 });
  await expect(sheet(page)).toHaveCount(0);
});

test("the edit key lowers the sheet over the public page once this browser has edited, and Exit frosts back out", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit");
  await expect(sheet(page)).toHaveCount(0, { timeout: 10_000 });

  // Out: the sheet frosts over the editor, says where the work stands, and lifts off the public page.
  await pageTools(page);
  await chip(page).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menuitem", { name: /Exit edit mode/ }).click();
  await expect(sheet(page)).toHaveAttribute("data-way", "out");
  await expect(sheet(page).locator(".draft-sheet-logo")).toBeVisible();
  await expect(sheet(page)).toContainText(/Your draft is saved\.|You’re back on the public page\./);
  expect(new URL(page.url()).pathname).toBe("/edit");
  await expect(page).toHaveURL("/", { timeout: 10_000 });
  await expect(sheet(page)).toHaveCount(0, { timeout: 10_000 });

  // In, by the key: the sheet comes down here first, then the editor loads under it and clears it.
  await expect(page.locator("html")).toHaveAttribute("data-edit-key", "on");
  await page.mouse.move(300, 300);
  await page.mouse.move(420, 360, { steps: 4 });
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(sheet(page)).toHaveAttribute("data-way", "in");
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await expect(sheet(page)).toContainText("You’re on the draft.");
  // The pointer that turned into the edit dot is still drawn where the mouse rests: the editor's document has heard
  // nothing of the mouse yet, so the sheet brings the spot with it.
  const pointer = sheet(page).locator(".draft-sheet-pointer");
  await expect(pointer).toHaveCSS("translate", "420px 360px");
  await expect(pointer.locator("b")).toBeVisible();
  await expect(sheet(page)).toHaveCount(0, { timeout: 10_000 });
});

test("with no edit page opened in this browser yet, the key goes straight to sign-in with no sheet", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-edit-key", "on");
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL(/\/edit\/sign-in/);
  await expect(sheet(page)).toHaveCount(0);
});
