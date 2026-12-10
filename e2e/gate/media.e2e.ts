import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { TEST_PASSWORD } from "./playwright.config";

// Not the slug editor.e2e.ts edits: the two files run side by side against one drafts folder.
const SLUG = "sample-field-notes";

test("upload a cover: re-encoded, shown on the canvas, saved, and private until published", async ({ page, browser }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await page.goto(`/edit/work/${SLUG}`);

  // A 3000px JPEG: it comes back capped at 2560 on the long edge, as WebP.
  const buffer = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#7a9e7e" } }).jpeg().toBuffer();
  // Puck renders the side panel twice (one copy hidden for small screens): use the visible one.
  const panel = (locator: ReturnType<typeof page.getByText>) => locator.filter({ visible: true });
  // The upload is held until alt text is typed: what's typed meanwhile survives the upload landing.
  let typed!: () => void;
  const altTyped = new Promise<void>((resolve) => (typed = resolve));
  await page.route("**/api/edit/media", async (route) => {
    await altTyped;
    await route.continue();
  });
  await panel(page.getByLabel("Cover", { exact: true })).setInputFiles({ name: "cover.jpg", mimeType: "image/jpeg", buffer });
  await expect(panel(page.getByText("Uploading…"))).toBeVisible();
  const alt = panel(page.getByLabel("Alt text")).first();
  await alt.fill("A sage-green field, typed while uploading");
  typed();
  await expect(panel(page.getByText("Uploaded, 2560 × 1707."))).toBeVisible({ timeout: 15_000 });
  await expect(alt).toHaveValue("A sage-green field, typed while uploading");
  await page.unroute("**/api/edit/media");

  // The canvas shows it through the signed-in-only draft route, so the image really loads.
  const cover = page.frameLocator("iframe").locator(`header img[src^="/media/${SLUG}/"]`);
  await expect(cover).toHaveAttribute("width", "2560");
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(2560);
  const src = (await cover.getAttribute("src"))!;
  expect(src).toMatch(/\.webp$/);

  await page.keyboard.press("ControlOrMeta+S");
  await expect(page.locator("#save-status")).toHaveText(/^Saved at \d/, { timeout: 15_000 });
  await page.reload();
  await expect(page.frameLocator("iframe").locator(`header img[src="${src}"]`)).toBeVisible({ timeout: 20_000 });

  // Signed out, the draft's image isn't there: nothing unpublished is public.
  const stranger = await browser.newContext({ baseURL: "http://localhost:3200" });
  expect((await stranger.request.get(src)).status()).toBe(401);
  await stranger.close();
});
