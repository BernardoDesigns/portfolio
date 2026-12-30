import { chip, fold, menu, pageTools, status, pastSheet, publishesStudies } from "./chrome";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// A throwaway copy of a sample, under its own slug in the temp published folder, since this test publishes. Not the
// slug editor.e2e.ts edits: the files run side by side. The Vimeo link's cases are block-settings.e2e.ts's.
const SLUG = THROWAWAY.media;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const imageBlock = (page: Page) => page.getByRole("dialog", { name: "Image block · Settings" });
const publishButton = (page: Page) => chip(page).getByRole("button", { name: /^Publish(ing)?$/ });

async function toPage(page: Page) {
  await fold(page);
}
/** Autosave waits 2s after the last change: wait it out, then for the save, so a status left from before can't pass. */
async function saved(page: Page) {
  await toPage(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

publishesStudies(test);

test("upload an image: re-encoded, saved, private until published, then published along", async ({ page, browser }) => {
  test.slow();
  // Italics: the canvas's case study <main> carries Archivo Italic's variable, as the public page's does.
  const italic = (main: { evaluate: (f: (el: Element) => string) => Promise<string> }) =>
    main.evaluate((el) => getComputedStyle(el).getPropertyValue("--font-archivo-italic").trim());
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.goto(`/edit/work/${SLUG}`);
  await expect(canvas(page).locator("header h1")).toBeVisible({ timeout: 20_000 });
  expect(await italic(canvas(page).locator("main.case-study"))).not.toBe("");

  // An image block: image mode's file tool goes straight to the file chooser. A 4800px JPEG comes back capped at 3840 on
  // the long edge, as WebP. (The header's cover image, which this once uploaded too, left on Dec 25, 2026.)
  const big = await sharp({ create: { width: 4800, height: 3200, channels: 3, background: "#7a9e7e" } }).jpeg().toBuffer();
  await expect(canvas(page).locator("header.case-header img")).toHaveCount(0);
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  // The upload is held until alt text is typed: what's typed meanwhile survives the upload landing.
  let typed!: () => void;
  const altTyped = new Promise<void>((resolve) => (typed = resolve));
  await page.route("**/api/edit/media", async (route) => {
    await altTyped;
    await route.continue();
  });
  const chooser = page.waitForEvent("filechooser");
  // A new block has no picture, so the tool reads Upload image. Once one lands it reads Replace image.
  await expect(bar(page).getByRole("button", { name: "Replace image" })).toHaveCount(0);
  await bar(page).getByRole("button", { name: "Upload image" }).click();
  await (await chooser).setFiles({ name: "sketch.jpg", mimeType: "image/jpeg", buffer: big });
  // While it is held the image's row says how far the file has come, or that the server is at work, and the row's foot is
  // the progress line (Bernardo, Dec 24, 2026). The seat is still empty, and its alt text can already be typed.
  const under = /^(Uploading \d+%|Making web sizes)…?$/;
  await expect(imageBlock(page).getByText(under)).toBeVisible();
  await expect(imageBlock(page).locator(".editor-row .editor-progress")).toBeVisible();
  await expect(imageBlock(page).locator(".editor-row .editor-file-name")).toHaveText("No image");
  const alt = imageBlock(page).getByLabel("Alt text");
  await alt.fill("A sketch of the flow");
  typed();
  // Landed, the row has its small picture and name, and, open, Replace file with the file's size.
  await expect(imageBlock(page).getByText("Uploaded, 3840 × 2560.")).toBeVisible({ timeout: 15_000 });
  await expect(imageBlock(page).getByText("3840 × 2560", { exact: true })).toBeVisible();
  await expect(imageBlock(page).locator(".editor-row-thumb")).toHaveCount(1);
  await expect(imageBlock(page).locator(".editor-progress")).toHaveCount(0);
  await expect(canvas(page).locator(".editor-progress")).toHaveCount(0);
  await expect(alt).toHaveValue("A sketch of the flow");
  await page.unroute("**/api/edit/media");
  // The new block is the last (a repeat run finds the one an earlier run published above it). The canvas shows it
  // through the signed-in-only draft route, so the image really loads.
  const image = canvas(page).locator(`figure.block-image img[src^="/media/${SLUG}/"]`).last();
  await expect(image).toHaveAttribute("width", "3840");
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  const imageSrc = (await image.getAttribute("src"))!;
  expect(imageSrc).toMatch(/\.webp$/);
  await page.keyboard.press("Escape");
  await expect(bar(page).getByRole("button", { name: "Replace image" })).toBeFocused();
  // Opened again, it shows the image set and uploads nothing again.
  await bar(page).getByRole("button", { name: "Alt text" }).click();
  await expect(imageBlock(page).getByText("Replace file", { exact: true })).toBeVisible();
  await expect(imageBlock(page).getByText("sketch.jpg")).toBeVisible();
  await expect(imageBlock(page).getByText("3840 × 2560", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await saved(page);

  // Saved: a reload keeps it.
  await page.reload();
  await expect(canvas(page).locator(`figure.block-image img[src="${imageSrc}"]`).last()).toHaveAttribute("alt", "A sketch of the flow", { timeout: 20_000 });

  // Signed out, the draft's images aren't there: nothing unpublished is public.
  const stranger = await browser.newContext({ baseURL: "http://localhost:3200" });
  expect((await stranger.request.get(imageSrc)).status()).toBe(401);
  await stranger.close();

  // Publish, against the fake GitHub (fs, in a temp folder): the images go along.
  await pageTools(page);
  await publishButton(page).click();
  await expect(status(page)).toHaveText("Live", { timeout: 25_000 });
  const published = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${SLUG}.json`), "utf8"));
  expect(published.content.at(-1).props.image).toMatchObject({ src: imageSrc, alt: "A sketch of the flow", width: 3840 });
  expect((await sharp(path.join(PUBLISH_ROOT, "media", imageSrc.replace("/media/", ""))).metadata()).width).toBe(3840);
  // The larger file is for the enlarged view (Bernardo, Dec 29, 2026): a 2560 copy is published beside it for pages.
  expect((await sharp(path.join(PUBLISH_ROOT, "media", imageSrc.replace("/media/", "").replace(".webp", "-2560.webp"))).metadata()).width).toBe(2560);
});
