import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

const SLUG = "sample-clinic-scheduling";
const PUBLISHED = "Front desks were booking by memory";

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
}

/** Replaces the text of the canvas heading that currently reads `from`. Puck makes it editable on hover/focus. */
async function retype(page: Page, from: string, to: string) {
  const field = page.frameLocator("iframe").locator("h2", { hasText: from }).locator("[contenteditable]");
  await field.click();
  await expect(field).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(to);
}

const heading = (page: Page, text: string) => page.frameLocator("iframe").locator("h2", { hasText: text });
const saved = (page: Page) => expect(page.locator("#save-status")).toHaveText(/^Saved at \d/, { timeout: 15_000 });

test("type → autosave → reload keeps it → a second tab saves first → no overwrite, load the newer draft", async ({ page, context }) => {
  await signIn(page);
  await page.getByRole("link", { name: SLUG }).click();
  await expect(page.locator("#save-status")).toHaveText("No changes yet. Opened from the published page.");

  // The next/font classes reach the iframe's <html>, so the canvas has the site's fonts.
  await expect(heading(page, PUBLISHED)).toBeVisible({ timeout: 20_000 });
  const fonts = (await page.locator("html").getAttribute("class"))!.split(" ").filter(Boolean);
  expect(fonts.length).toBeGreaterThan(0);
  for (const name of fonts) await expect(page.frameLocator("iframe").locator("html")).toHaveClass(new RegExp(`\\b${name}\\b`));

  // Type, wait: autosave about 2s after the last key.
  // Right after the last key the line says it isn't saved yet; then it saves by itself, no key pressed.
  await retype(page, PUBLISHED, "Saved by autosave");
  await expect(page.locator("#save-status")).toHaveText("Not saved yet.");
  await saved(page);

  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("No changes yet. Opened from the draft.");
  await expect(heading(page, "Saved by autosave")).toBeVisible({ timeout: 20_000 });

  // A second tab saves first. This tab's next save must not overwrite it.
  const other = await context.newPage();
  await other.goto(`/edit/work/${SLUG}`);
  await retype(other, "Saved by autosave", "Saved by the other tab");
  await other.keyboard.press("ControlOrMeta+S");
  await saved(other);

  await retype(page, "Saved by autosave", "Saved by this tab");
  await page.keyboard.press("ControlOrMeta+S");
  await expect(page.locator("#save-status")).toHaveText(/^The stored draft changed since this page opened.*Nothing was overwritten\.$/);
  await page.getByRole("button", { name: "Load the newer draft" }).click();
  await expect(heading(page, "Saved by the other tab")).toBeVisible({ timeout: 20_000 });

  // Nothing reached the public page: drafts stay drafts.
  const visitor = await page.context().browser()!.newPage();
  await visitor.goto(`http://localhost:3200/work/${SLUG}`);
  await expect(visitor.locator("h2", { hasText: PUBLISHED })).toBeVisible();
  await visitor.close();
});
