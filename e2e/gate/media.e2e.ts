import { chip, fold, menu, pageTools, status } from "./chrome";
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
const study = (page: Page) => page.getByRole("dialog", { name: "Cover" });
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

test("upload a cover and replace an image: re-encoded, saved, private until published, then published along", async ({ page, browser }) => {
  test.slow();
  // Italics: the canvas's case study <main> carries Archivo Italic's variable, as the public page's does.
  const italic = (main: { evaluate: (f: (el: Element) => string) => Promise<string> }) =>
    main.evaluate((el) => getComputedStyle(el).getPropertyValue("--font-archivo-italic").trim());
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await page.goto(`/edit/work/${SLUG}`);
  await expect(canvas(page).locator("header h1")).toBeVisible({ timeout: 20_000 });
  expect(await italic(canvas(page).locator("main.case-study"))).not.toBe("");

  // The cover, from a click on it: Replace image goes straight to the file chooser. A 3000px JPEG comes back capped at
  // 2560 on the long edge, as WebP.
  const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#7a9e7e" } }).jpeg().toBuffer();
  await canvas(page).locator("header.case-header > img").click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  // The upload is held until alt text is typed: what's typed meanwhile survives the upload landing.
  let typed!: () => void;
  const altTyped = new Promise<void>((resolve) => (typed = resolve));
  await page.route("**/api/edit/media", async (route) => {
    await altTyped;
    await route.continue();
  });
  const coverChooser = page.waitForEvent("filechooser");
  await bar(page).getByRole("button", { name: "Replace image" }).click();
  await (await coverChooser).setFiles({ name: "cover.jpg", mimeType: "image/jpeg", buffer: big });
  // While it is held the field says how far the file has come, or that the server is at work, its row's rule is the
  // progress line, and the same line is drawn on the cover on the page (Bernardo, Dec 24, 2026).
  const under = /^(Uploading \d+%|Making web sizes)…?$/;
  await expect(study(page).getByText(under)).toBeVisible();
  await expect(study(page).locator(".editor-file-row .editor-progress")).toBeVisible();
  const line = canvas(page).getByRole("progressbar", { name: under });
  await expect(line).toBeVisible();
  // Along the top edge of the header's frame, slab weight (6px), and it takes no click.
  const [bar2, frame] = [(await line.locator(".editor-progress-track").boundingBox())!, (await canvas(page).locator(".editor-block").first().boundingBox())!];
  expect(Math.round(bar2.height)).toBe(6);
  expect(Math.abs(bar2.y - frame.y)).toBeLessThanOrEqual(1);
  expect(await line.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  const alt = study(page).getByLabel("Alt text");
  await alt.fill("A sage-green field, typed while uploading");
  typed();
  await expect(study(page).getByText("Uploaded, 2560 × 1707.")).toBeVisible({ timeout: 15_000 });
  // Landed: both lines are gone.
  await expect(canvas(page).getByRole("progressbar")).toHaveCount(0);
  await expect(study(page).locator(".editor-progress")).toHaveCount(0);
  await expect(alt).toHaveValue("A sage-green field, typed while uploading");
  await page.unroute("**/api/edit/media");
  await page.keyboard.press("Escape");
  await toPage(page);

  // The canvas shows it through the signed-in-only draft route, so the image really loads.
  const cover = canvas(page).locator(`header img[src^="/media/${SLUG}/"]`);
  await expect(cover).toHaveAttribute("width", "2560");
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(2560);
  const src = (await cover.getAttribute("src"))!;
  expect(src).toMatch(/\.webp$/);

  // An image block: image mode's file tool goes straight to the file chooser.
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  const small = await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#c2b8a3" } }).png().toBuffer();
  const chooser = page.waitForEvent("filechooser");
  // A new block has no picture, so the tool reads Upload image. Once one lands it reads Replace image.
  await expect(bar(page).getByRole("button", { name: "Replace image" })).toHaveCount(0);
  await bar(page).getByRole("button", { name: "Upload image" }).click();
  await (await chooser).setFiles({ name: "sketch.png", mimeType: "image/png", buffer: small });
  await expect(imageBlock(page).getByText("Uploaded, 1200 × 800.")).toBeVisible({ timeout: 15_000 });
  await expect(canvas(page).locator(".editor-progress")).toHaveCount(0);
  // The new block is the last (a repeat run finds the one an earlier run published above it).
  const image = canvas(page).locator(`figure.block-image img[src^="/media/${SLUG}/"]`).last();
  await expect(image).toHaveAttribute("width", "1200");
  const imageSrc = (await image.getAttribute("src"))!;
  await imageBlock(page).getByLabel("Alt text").fill("A sketch of the flow");
  await page.keyboard.press("Escape");
  await expect(bar(page).getByRole("button", { name: "Replace image" })).toBeFocused();
  // Opened again, it shows the image set and uploads nothing again.
  await bar(page).getByRole("button", { name: "Alt text" }).click();
  await expect(imageBlock(page).getByText("Replace file", { exact: true })).toBeVisible();
  await expect(imageBlock(page).getByText("sketch.png")).toBeVisible();
  await expect(imageBlock(page).getByText("1200 × 800", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await saved(page);

  // Saved: a reload keeps both.
  await page.reload();
  await expect(canvas(page).locator(`header img[src="${src}"]`)).toBeVisible({ timeout: 20_000 });
  await expect(canvas(page).locator(`figure.block-image img[src="${imageSrc}"]`).last()).toHaveAttribute("alt", "A sketch of the flow");

  // Signed out, the draft's images aren't there: nothing unpublished is public.
  const stranger = await browser.newContext({ baseURL: "http://localhost:3200" });
  expect((await stranger.request.get(src)).status()).toBe(401);
  expect((await stranger.request.get(imageSrc)).status()).toBe(401);
  await stranger.close();

  // Publish, against the fake GitHub (fs, in a temp folder): the images go along.
  await pageTools(page);
  await publishButton(page).click();
  await expect(status(page)).toHaveText("Live", { timeout: 25_000 });
  const published = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${SLUG}.json`), "utf8"));
  expect(published.root.props.cover).toMatchObject({ src, alt: "A sage-green field, typed while uploading" });
  expect(published.content.at(-1).props.image).toMatchObject({ src: imageSrc, alt: "A sketch of the flow", width: 1200 });
  expect((await sharp(path.join(PUBLISH_ROOT, "media", src.replace("/media/", ""))).metadata()).width).toBe(2560);
  expect(fs.existsSync(path.join(PUBLISH_ROOT, "media", imageSrc.replace("/media/", "")))).toBe(true);
});
