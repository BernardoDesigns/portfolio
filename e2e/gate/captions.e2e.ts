import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, status, pastSheet } from "./chrome";

/**
 * A caption is typed under its block, the slide show's way (Bernardo, Dec 29, 2026): once an image is uploaded an empty
 * field with a placeholder is under it, what is typed there is the caption, centered, and there is no other place to
 * type one. On a throwaway made with the New button and deleted at the end. The video's is in block-settings.e2e.ts.
 */
const TITLE = `E2E captions ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-captions-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const caption = (page: Page) => canvas(page).locator("figure.block-image figcaption");
const field = (page: Page) => caption(page).locator("[contenteditable]");
/** What the empty field says: the stylesheet's words on its one line, or "none" once it holds any. */
const placeholder = (page: Page) => field(page).locator("p").first().evaluate((line) => getComputedStyle(line, "::before").content);
const settings = (page: Page) => page.getByRole("dialog", { name: "Image block · Settings" });

/** Autosave waits 2s after the last change: wait it out, then for the save, so a status left from before can't pass. */
async function saved(page: Page) {
  await fold(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

test("captions: typed under an uploaded image, centered, kept by a reload, and gone again when emptied", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });

  // A new image has no file, and so no caption to type yet.
  await canvas(page).getByRole("button", { name: "Add block" }).last().click({ timeout: 20_000 });
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await expect(caption(page)).toHaveCount(0);

  // Uploaded: the empty field is under it, saying what it is for. Settings has no Caption of its own.
  const file = await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#7a9e7e" } }).png().toBuffer();
  const chooser = page.waitForEvent("filechooser");
  await bar(page).getByRole("button", { name: "Upload image" }).click();
  await (await chooser).setFiles({ name: "sketch.png", mimeType: "image/png", buffer: file });
  await expect(settings(page).getByText("Uploaded, 1200 × 800.")).toBeVisible({ timeout: 15_000 });
  await expect(settings(page).getByLabel("Caption")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(canvas(page).locator(`figure.block-image img[src^="/media/${SLUG}/"]`)).toHaveCount(1);
  await expect(field(page)).toHaveText("");
  expect(await placeholder(page)).toBe('"Add caption here (optional)"');

  // Typed there, it is the caption: centered under the image, across its width.
  await field(page).click();
  await page.keyboard.type("A sketch of the flow");
  expect(await placeholder(page)).toBe("none");
  // The text menu is the caption's: the marks that fit a line under a picture and the link, no heading, list or quote.
  await expect(bar(page)).toHaveAttribute("aria-label", "Text tools");
  for (const name of ["Bold", "Italic", "Underline", "Link"]) await expect(bar(page).getByRole("button", { name, exact: true })).toBeVisible();
  for (const name of ["H2", "H3", "List", "Quote"]) await expect(bar(page).getByRole("button", { name, exact: true })).toHaveCount(0);
  await expect(caption(page)).toHaveText("A sketch of the flow");
  await expect(caption(page)).toHaveCSS("text-align", "center");
  // The field's own line is set as the caption is: the same face, size and line height the page draws.
  const type = (el: Element) => [getComputedStyle(el).fontFamily, getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight, getComputedStyle(el).letterSpacing].join(" ");
  expect(await field(page).locator("p").first().evaluate(type)).toBe(await caption(page).evaluate(type));
  // The words themselves, not their full-width line: their middle is the image's middle, and they are below it.
  const image = await canvas(page).locator("figure.block-image img").boundingBox();
  const words = await caption(page).evaluate((el) => {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el.querySelector("p") ?? el);
    const { x, y, width } = range.getBoundingClientRect();
    return { x, y, width };
  });
  const frame = await page.locator("iframe").boundingBox();
  expect(words.width).toBeLessThan(image!.width / 2);
  expect(Math.abs(image!.x + image!.width / 2 - (frame!.x + words.x + words.width / 2))).toBeLessThan(2);
  expect(frame!.y + words.y).toBeGreaterThan(image!.y + image!.height - 1);
  // A press on the picture brings the image's own tools back.
  await canvas(page).locator("figure.block-image img").click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await saved(page);

  // A reload keeps it.
  await page.reload();
  await expect(caption(page)).toHaveText("A sketch of the flow", { timeout: 20_000 });

  // A word made bold and a word made a link (Bernardo, Dec 30, 2026), kept by a reload too.
  await field(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await bar(page).getByRole("button", { name: "Bold", exact: true }).click();
  await expect(caption(page).locator("strong")).toHaveText("A sketch of the flow");
  await bar(page).getByRole("button", { name: "Link", exact: true }).click();
  await page.getByLabel("Link address").fill("https://example.com/flow");
  await page.getByRole("button", { name: "Set link" }).click();
  await expect(caption(page).locator('a[href="https://example.com/flow"]')).toHaveText("A sketch of the flow");
  await expect(caption(page).locator("[contenteditable]")).toHaveAttribute("aria-label", "Caption (optional)");
  // No blue line of Puck's around the field with the caret in it.
  expect(await caption(page).locator("[data-puck-overlay-portal]").evaluate((portal) => getComputedStyle(portal).outlineStyle)).toBe("none");
  await saved(page);
  await page.reload();
  await expect(caption(page).locator('strong a[href="https://example.com/flow"], a[href="https://example.com/flow"] strong')).toHaveText("A sketch of the flow", { timeout: 20_000 });

  // Emptied, the draft still saves, and the field is back with its placeholder.
  await field(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await expect(caption(page)).toHaveText("");
  await saved(page);
  await page.reload();
  await expect(field(page)).toHaveText("", { timeout: 20_000 });
  expect(await placeholder(page)).toBe('"Add caption here (optional)"');

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
