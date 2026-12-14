import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, pageTools, status } from "./chrome";

/** The hero's numbers: added in the study's settings, typed in place on the page, saved. On a throwaway, deleted at the end. */
const TITLE = `E2E metrics ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-metrics-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const hero = (page: Page) => canvas(page).locator("header.case-header");
const popover = (page: Page) => page.getByRole("dialog", { name: "Case study · Settings" });
const field = (page: Page, name: string) => popover(page).getByLabel(name, { exact: true });

async function openSettings(page: Page) {
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: /^Settings/ }).click();
  await expect(popover(page)).toBeVisible();
}

test("hero numbers: added in settings, typed in place, saved, removed", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 20_000 });
  await expect(hero(page)).toBeVisible({ timeout: 20_000 });

  // None yet: no rule, nothing drawn.
  await expect(hero(page).locator("dl")).toHaveCount(0);

  // Added in settings, up to 3.
  await openSettings(page);
  for (let i = 0; i < 3; i++) await popover(page).getByRole("button", { name: "Add a number" }).click();
  await expect(popover(page).getByRole("button", { name: "Add a number" })).toHaveCount(0);
  await popover(page).getByRole("button", { name: "Remove number 3" }).click();
  await popover(page).getByRole("button", { name: "Remove number 2" }).click();
  await field(page, "Number 1").fill("3.18x");
  await field(page, "Label 1").fill("Faster research");
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  await expect(hero(page).locator("dd")).toHaveText(/^3.18x$/i);
  await expect(hero(page).locator("dt")).toHaveText(/^Faster research$/i);

  // Typed in place on the page.
  const value = hero(page).locator("dd [contenteditable]");
  await value.click();
  await expect(value).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("4x");
  await expect(hero(page).locator("dd")).toHaveText(/^4x$/i);
  // The capitals stay on while typing; what's stored keeps the typed case (settings shows "4x" below).
  await expect(value).toBeFocused();
  await expect(value).toHaveCSS("text-transform", "uppercase");
  await fold(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  // Saved: a reload shows the same, in the page and in settings.
  await page.reload();
  await expect(hero(page).locator("dd")).toHaveText(/^4x$/i, { timeout: 20_000 });
  await openSettings(page);
  await expect(field(page, "Number 1")).toHaveValue("4x");
  await expect(field(page, "Label 1")).toHaveValue("Faster research");

  // The last one removed: nothing drawn again.
  await popover(page).getByRole("button", { name: "Remove number 1" }).click();
  await page.keyboard.press("Escape");
  await expect(hero(page).locator("dl")).toHaveCount(0);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
