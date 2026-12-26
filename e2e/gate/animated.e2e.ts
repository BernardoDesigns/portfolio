import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, pastSheet } from "./chrome";

/**
 * An animated GIF in an Image block (Bernardo, Dec 26, 2026: image blocks take animated GIFs). It is kept as an
 * animated WebP, plays on the page, cannot be cropped or adjusted, and a visitor who asked their device for less
 * motion gets its first frame. On a throwaway made with the New button and deleted at the end.
 */
const TITLE = `E2E gif ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-gif-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");

test("an animated GIF uploads, keeps moving, has no Edit, and stands still for reduced motion", async ({ page }) => {
  test.slow();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 20_000 });

  // Three frames, 900 by 600: red, green, blue.
  const frame = (background: string) => sharp({ create: { width: 900, height: 600, channels: 3, background } }).png().toBuffer();
  const gif = await sharp(await Promise.all(["#f00", "#0f0", "#00f"].map(frame)), { join: { animated: true } }).gif({ delay: [200, 200, 200], loop: 0 }).toBuffer();

  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");
  const chooser = page.waitForEvent("filechooser");
  await menu(page).getByRole("button", { name: "Upload image" }).click();
  await (await chooser).setFiles({ name: "loop.gif", mimeType: "image/gif", buffer: gif });

  const image = canvas(page).locator(`figure.block-image img[src^="/media/${SLUG}/"]`).last();
  await expect(image).toHaveAttribute("src", /[0-9a-f]{24}-anim\.webp$/, { timeout: 30_000 });
  await expect(image).toHaveAttribute("width", "900");
  await expect(image).toHaveAttribute("height", "600");
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  const src = (await image.getAttribute("src"))!;

  // The file the browser plays is an animated WebP of all three frames, at a width it has.
  const playing = await image.evaluate((img: HTMLImageElement) => img.currentSrc);
  expect(playing).toMatch(/-anim(-640)?\.webp$/);
  const bytes = await (await page.request.get(playing)).body();
  expect(await sharp(bytes).metadata()).toMatchObject({ format: "webp", pages: 3, delay: [200, 200, 200] });

  // No AVIF beside it, and its first frame for a visitor who asked for less motion.
  const sources = image.locator("xpath=preceding-sibling::source");
  await expect(sources).toHaveCount(1);
  await expect(sources).toHaveAttribute("media", "(prefers-reduced-motion: reduce)");
  await expect(sources).toHaveAttribute("srcset", src.replace("-anim.webp", "-anim-still.webp"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/-anim-still\.webp$/);
  const still = await (await page.request.get(await image.evaluate((img: HTMLImageElement) => img.currentSrc))).body();
  expect((await sharp(still).metadata()).pages ?? 1).toBe(1);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // An edit would bake one still image, so there is none to open.
  await page.keyboard.press("Escape");
  await expect(menu(page).getByRole("button", { name: "Edit", exact: true })).toBeDisabled();

  await fold(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
