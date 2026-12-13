import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, status } from "./chrome";

/** Block settings in the kit's popover, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E block settings ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-block-settings-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const popover = (page: Page, name: string) => page.getByRole("dialog", { name: `${name} block · Settings` });

/** Adds a block of this type under the last one; it comes in selected. */
async function add(page: Page, type: string) {
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: type, exact: true }).click();
  await expect(canvas(page).getByText(`${type} selected`)).toBeAttached();
}
/** Autosave waits 2s after the last change: wait it out, then for the save, so a status left from before can't pass. */
async function saved(page: Page) {
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}
async function toPage(page: Page) {
  await fold(page);
  await expect(menu(page)).toHaveCount(0);
}

test("block settings: Video link fills from Vimeo, Image alt and caption from image mode, Metrics method; all saved", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  // A block with nothing to set says so.
  await canvas(page).getByRole("button", { name: "Text", exact: true }).focus();
  await page.keyboard.press("Enter");
  await bar(page).getByRole("button", { name: "Settings" }).click();
  await expect(popover(page, "Text")).toContainText("Nothing to set for this block yet.");
  await page.keyboard.press("Escape");
  await expect(popover(page, "Text")).toHaveCount(0);
  await expect(bar(page).getByRole("button", { name: "Settings" })).toBeFocused();
  await toPage(page);

  // Video: a found link is stored in full and fills the poster; a refused one leaves the block as it was.
  await add(page, "Video");
  await bar(page).getByRole("button", { name: "Settings" }).click();
  const link = popover(page, "Video").getByLabel("Vimeo link");
  await link.click();
  await expect(link).toBeFocused();
  await page.keyboard.type("76979871");
  await page.keyboard.press("Enter");
  await expect(popover(page, "Video").getByText("Found: “Second sample (faked)”")).toBeVisible();
  await expect(link).toHaveValue("https://vimeo.com/76979871");
  await expect(canvas(page).locator('img[src="https://i.vimeocdn.com/video/76979871_800x600"]')).toBeAttached();
  await link.fill("https://vimeo.com/1");
  await page.keyboard.press("Enter");
  await expect(popover(page, "Video").getByText(/^Couldn't use that link: No public Vimeo video has that link/)).toBeVisible();
  await expect(canvas(page).locator('img[src="https://i.vimeocdn.com/video/76979871_800x600"]')).toBeAttached();
  await link.fill("https://vimeo.com/76979871");
  await page.keyboard.press("Enter");
  await popover(page, "Video").getByLabel("Loop quietly (plays on scroll in)").check();
  await page.keyboard.press("Escape");
  await toPage(page);

  // Image: image mode's Caption and Alt text open the popover at that field.
  await add(page, "Image");
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await bar(page).getByRole("button", { name: "Caption" }).click();
  await expect(popover(page, "Image").getByLabel("Caption")).toBeFocused();
  await page.keyboard.type("A caption");
  await expect(canvas(page).locator("figcaption")).toHaveText("A caption");
  await page.keyboard.press("Escape");
  // Focus goes back to the control that opened it.
  await expect(bar(page).getByRole("button", { name: "Caption" })).toBeFocused();
  await bar(page).getByRole("button", { name: "Alt text" }).click();
  await expect(popover(page, "Image").getByLabel("Alt text")).toBeFocused();
  await page.keyboard.type("A sketch of the flow");
  await page.keyboard.press("Escape");
  await toPage(page);

  // The popover is about its block: choosing another puts it away (focus stays on that block), and so does Done.
  await canvas(page).getByRole("button", { name: /^Image(: .+)?$/ }).focus();
  await page.keyboard.press("Enter");
  await bar(page).getByRole("button", { name: "Alt text" }).click();
  // Settled first: the asked field takes focus a frame after the popover opens.
  await expect(popover(page, "Image").getByLabel("Alt text")).toBeFocused();
  const video = canvas(page).getByRole("button", { name: "Video", exact: true });
  await video.focus();
  await page.keyboard.press("Enter");
  await expect(canvas(page).getByText("Video selected")).toBeAttached();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(video).toBeFocused();
  await bar(page).getByRole("button", { name: "Settings" }).click();
  await expect(popover(page, "Video")).toBeVisible();
  await fold(page);
  await expect(menu(page)).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Metrics: the method footnote.
  await add(page, "Metrics");
  await bar(page).getByRole("button", { name: "Settings" }).click();
  await popover(page, "Metrics").getByLabel("How these were measured").fill("Counted by hand");
  await expect(canvas(page).getByText("Counted by hand")).toBeVisible();
  await page.keyboard.press("Escape");
  await toPage(page);
  await saved(page);

  // Saved: a reload keeps every setting.
  await page.reload();
  await expect(blocks(page)).toHaveCount(4, { timeout: 20_000 });
  await canvas(page).getByRole("button", { name: "Video", exact: true }).focus();
  await page.keyboard.press("Enter");
  await bar(page).getByRole("button", { name: "Settings" }).click();
  await expect(popover(page, "Video").getByLabel("Vimeo link")).toHaveValue("https://vimeo.com/76979871");
  await expect(popover(page, "Video").getByLabel("Loop quietly (plays on scroll in)")).toBeChecked();
  await page.keyboard.press("Escape");
  await toPage(page);
  await canvas(page).getByRole("button", { name: /^Image(: .+)?$/ }).focus();
  await page.keyboard.press("Enter");
  await bar(page).getByRole("button", { name: "Alt text" }).click();
  // Settled first, as above: a fill that starts before the asked field takes focus lands in that field.
  await expect(popover(page, "Image").getByLabel("Alt text")).toBeFocused();
  await expect(popover(page, "Image").getByLabel("Alt text")).toHaveValue("A sketch of the flow");
  // The frame is named by its alt text, so two images are told apart.
  await expect(canvas(page).getByRole("button", { name: "Image: A sketch of the flow", exact: true })).toBeAttached();
  // Emptied optional values never block a draft save.
  await popover(page, "Image").getByLabel("Caption").fill("");
  await expect(canvas(page).locator("figcaption")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await toPage(page);
  await canvas(page).getByRole("button", { name: "Metrics", exact: true }).focus();
  await page.keyboard.press("Enter");
  await bar(page).getByRole("button", { name: "Settings" }).click();
  await popover(page, "Metrics").getByLabel("How these were measured").fill("");
  await page.keyboard.press("Escape");
  await toPage(page);
  await saved(page);
  // And they stay empty after a reload.
  await page.reload();
  await expect(blocks(page)).toHaveCount(4, { timeout: 20_000 });
  await expect(canvas(page).locator("figcaption")).toHaveCount(0);
  await expect(canvas(page).getByText("Counted by hand")).toHaveCount(0);

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
