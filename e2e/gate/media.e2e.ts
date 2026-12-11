import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// Not the slug editor.e2e.ts edits: the two files run side by side against one drafts folder. A throwaway, since this
// test publishes.
const SLUG = THROWAWAY.media;

// The cover upload and the Vimeo link live in Puck's field panel, which the chromeless editor (W1 part 1) removes. Part
// 2's settings popover and click-to-replace bring them back; this test moves onto those then. The upload, re-encode and
// lookup mechanisms stay covered by lib/media and lib/puck unit tests meanwhile.
test.fixme("upload a cover (re-encoded, saved, private until published), then fill a Video from its Vimeo link", async ({ page, browser }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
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

  // Vimeo: the Video block's link shows the video's title; a pasted id fills the link, aspect and poster.
  const canvas = page.frameLocator("iframe");
  await canvas.getByText("Sample video. Poster and aspect").click();
  const link = panel(page.getByLabel("Vimeo link"));
  await expect(panel(page.getByText("Found: “Sample video (faked)”"))).toBeVisible({ timeout: 15_000 });
  // Selecting the block changed nothing: the hand-set poster is still there.
  await expect(canvas.locator('figure img[src="/samples/notes-video-poster.png"]')).toBeVisible();
  // Another video's bare id (the fake knows two):
  const poster = canvas.locator('figure img[src="https://i.vimeocdn.com/video/76979871_800x600"]');
  await link.fill("76979871");
  await link.press("Enter");
  await expect(poster).toHaveAttribute("width", "800");
  await expect(link).toHaveValue("https://vimeo.com/76979871");
  await expect(panel(page.getByText("Found: “Second sample (faked)”"))).toBeVisible();
  // The filled block passes the draft schema: it saves.
  await page.keyboard.press("ControlOrMeta+S");
  await expect(page.locator("#save-status")).toHaveText(/^Saved at \d/, { timeout: 15_000 });
  // A video that isn't public (the fake doesn't know it) says so, and leaves the block as it was.
  await link.fill("https://vimeo.com/1");
  await link.press("Enter");
  await expect(panel(page.getByText(/^Couldn't use that link: No public Vimeo video has that link/))).toBeVisible();
  await expect(poster).toBeVisible();
  // The refused link stays in the field only: the block is unchanged, so it still saves, and a reload shows the old link.
  await expect(link).toHaveValue("https://vimeo.com/1");
  await page.keyboard.press("ControlOrMeta+S");
  await expect(page.locator("#save-status")).toHaveText(/^Saved at \d/, { timeout: 15_000 });
  await page.reload();
  await canvas.getByText("Sample video. Poster and aspect").click();
  await expect(link).toHaveValue("https://vimeo.com/76979871");
  await expect(panel(page.getByText("Found: “Second sample (faked)”"))).toBeVisible({ timeout: 15_000 });
  await expect(poster).toBeVisible();

  // A lookup still out when the person moves to another block lands nowhere: not on that block, not on this one.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/edit/vimeo**", async (route) => {
    await held;
    await route.continue();
  });
  await link.fill("201476928");
  const asked = page.waitForRequest("**/api/edit/vimeo**");
  await canvas.locator("header h1").click(); // blur commits, and the Video block is no longer selected
  await asked;
  release();
  await page.waitForResponse("**/api/edit/vimeo**");
  await page.unroute("**/api/edit/vimeo**");
  // Nothing was written anywhere: the draft has no changes since the reload.
  await page.waitForTimeout(500);
  await expect(page.locator("#save-status")).toHaveText(/^No changes yet/);
  await canvas.getByText("Sample video. Poster and aspect").click();
  await expect(link).toHaveValue("https://vimeo.com/76979871");
  await expect(poster).toBeVisible();

  // Backing out of a link while its lookup is out: the abandoned link never lands.
  let releaseAgain!: () => void;
  const heldAgain = new Promise<void>((resolve) => (releaseAgain = resolve));
  await page.route("**/api/edit/vimeo**", async (route) => {
    await heldAgain;
    await route.continue();
  });
  const askedAgain = page.waitForRequest("**/api/edit/vimeo**");
  await link.fill("https://vimeo.com/201476928/abc123"); // not looked up yet this session, so it goes out
  await link.press("Enter");
  await askedAgain;
  await link.fill("https://vimeo.com/76979871");
  await link.press("Enter");
  releaseAgain();
  await page.waitForResponse("**/api/edit/vimeo**");
  await page.unroute("**/api/edit/vimeo**");
  await page.waitForTimeout(500);
  await expect(link).toHaveValue("https://vimeo.com/76979871");
  await expect(poster).toBeVisible();
  await expect(page.locator("#save-status")).toHaveText(/^No changes yet/);

  // Signed out, the draft's image isn't there: nothing unpublished is public.
  const stranger = await browser.newContext({ baseURL: "http://localhost:3200" });
  expect((await stranger.request.get(src)).status()).toBe(401);
  await stranger.close();

  // Publish, against the fake GitHub (fs, in a temp folder): the cover goes along, the draft goes away.
  await expect(page.locator("#publish-status")).toHaveText("Unpublished changes");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator("#publish-check")).toHaveText("Published. Building…", { timeout: 20_000 });
  await expect(page.locator("#publish-status")).toHaveText("Published");
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
  const published = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${SLUG}.json`), "utf8"));
  expect(published.root.props.cover).toMatchObject({ src, alt: "A sage-green field, typed while uploading" });
  expect(published).not.toHaveProperty("baseSha");
  const file = path.join(PUBLISH_ROOT, "media", src.replace("/media/", ""));
  expect((await sharp(file).metadata()).width).toBe(2560);
  // A reload opens the published version: no draft left.
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("No changes yet. Opened from the published page.");
});
