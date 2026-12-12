import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

/** An Image's link (docs/specs/image-link.md), on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E image link ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-image-link-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = (page: Page) => page.locator(".editor-bar");
const canvas = (page: Page) => page.frameLocator("iframe");
const status = (page: Page) => page.locator(".editor-bar .editor-save");
const popover = (page: Page) => page.getByRole("dialog", { name: "Image block · Settings" });
const link = (page: Page) => popover(page).getByLabel("Link");
const refusal = (page: Page) => popover(page).getByRole("alert");

/**
 * Back to page mode, where the bar shows the save status. Autosave waits 2s after the last change: wait it out, then
 * for the save, so a status left from before can't pass.
 */
async function saved(page: Page) {
  await toPage(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}
async function toPage(page: Page) {
  if (await popover(page).isVisible()) await page.keyboard.press("Escape");
  const done = bar(page).getByRole("button", { name: "Done" });
  if (await done.isVisible()) await done.click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Page tools");
}
/** The image's popover, from image mode's Caption. */
async function openImage(page: Page) {
  await canvas(page).getByRole("button", { name: "Image", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await bar(page).getByRole("button", { name: "Caption" }).click();
  // Settled first: the asked field takes focus a frame after the popover opens, and a fill under way when that
  // happens types into the field that took focus, not the one it aimed at.
  await expect(popover(page).getByLabel("Caption")).toBeFocused();
}

test("image link: a bad address is refused in words and never stored; a good one saves; emptied it's gone", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await page.getByLabel("Title").fill(TITLE);
  await page.getByRole("button", { name: "New case study" }).click();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await canvas(page).getByRole("button", { name: "Add block" }).last().click({ timeout: 20_000 });
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await saved(page);

  // A script address: refused in words, nothing stored, and the draft still saves.
  await openImage(page);
  await link(page).fill("javascript:alert(1)");
  await expect(refusal(page)).toHaveText("Use an http or https address, a mailto: address, or a path on this site.");
  await expect(link(page)).toHaveAttribute("aria-invalid", "true");
  await saved(page);
  await page.reload();
  await openImage(page);
  await expect(link(page)).toHaveValue("");

  // A path on this site: stored, kept after a reload.
  await link(page).fill("/work/elsewhere");
  await expect(refusal(page)).toHaveCount(0);
  await saved(page);
  await page.reload();
  await openImage(page);
  await expect(link(page)).toHaveValue("/work/elsewhere");
  // On the canvas a linked image draws no anchor, so a click selects the block and follows nothing.
  await expect(canvas(page).locator("figure.block-image img")).toHaveCount(1);
  await expect(canvas(page).locator("figure.block-image a")).toHaveCount(0);

  // A bad address typed over a good link: refused, and the block keeps the link it had.
  await link(page).fill("//other.site/x");
  await expect(refusal(page)).toBeVisible();
  // Nothing changed on the block, so nothing new to save: the status settles on the draft as it was.
  await toPage(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText(/^(Saved · draft|Unpublished changes)$/, { timeout: 15_000 });
  await page.reload();
  await openImage(page);
  await expect(link(page)).toHaveValue("/work/elsewhere");

  // Emptied: the image is no link again, after a reload too.
  await link(page).fill("");
  await saved(page);
  await page.reload();
  await openImage(page);
  await expect(link(page)).toHaveValue("");

  // Gone again: delete the throwaway.
  await toPage(page);
  await bar(page).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
