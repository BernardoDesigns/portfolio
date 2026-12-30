import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, settle, status, pastSheet } from "./chrome";

/**
 * A Divider and a Spacer sized by their corner points (no Settings of their own), an Embed and Before / after set
 * in Settings, on a throwaway made with the New button and deleted at the end.
 */
const TITLE = `E2E more settings ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-more-settings-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const popover = (page: Page, name: string) => page.getByRole("dialog", { name: `${name} block · Settings` });

async function add(page: Page, type: string) {
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: type, exact: true }).click();
  await expect(canvas(page).getByText(`${type} selected`)).toBeAttached();
}
/** A corner point of the selected block. */
const point = (page: Page, corner: string) => canvas(page).locator(`.editor-point[data-corner="${corner}"]`).first();
async function settings(page: Page, type: string) {
  await bar(page).getByRole("button", { name: "Settings" }).click();
  await expect(popover(page, type)).toBeVisible();
  return popover(page, type);
}
async function select(page: Page, name: string) {
  await canvas(page).getByRole("button", { name, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(canvas(page).getByText(`${name} selected`)).toBeAttached();
}
async function saved(page: Page) {
  await fold(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

test("Divider and Spacer sized by their points, an Embed, Before / after images, labels and start: set, saved, reloaded", async ({ page }) => {
  // Three reloads, an upload and three autosaves: about 20s locally, and CI runs up to three times slower.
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
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  // A divider has nothing to set, so its bar has no Settings. A bottom point's Down gives it 8px more above and below.
  await add(page, "Divider");
  await expect(bar(page).getByRole("button", { name: "Settings" })).toHaveCount(0);
  await expect(canvas(page).locator("hr.divider")).toHaveAttribute("style", /--divider-space:\s*48px/);
  await point(page, "br").focus();
  await page.keyboard.press("ArrowDown");
  await expect(canvas(page).locator("hr.divider")).toHaveAttribute("style", /--divider-space:\s*56px/);
  await expect(canvas(page).getByText("56 pixels above and below")).toBeAttached();
  // The same point's Left takes a column off the rule and the room around it.
  await page.keyboard.press("ArrowLeft");
  await expect(canvas(page).getByText(/^Columns \d+ to 11 of 12$/)).toBeAttached();
  await fold(page);

  // A spacer the same: a bottom point's Up takes 8px off.
  await add(page, "Spacer");
  await expect(bar(page).getByRole("button", { name: "Settings" })).toHaveCount(0);
  await point(page, "bl").focus();
  await page.keyboard.press("ArrowUp");
  await expect(canvas(page).locator(".spacer")).toHaveAttribute("style", /--spacer-height:\s*40px/);
  await fold(page);

  // An Embed: what it can't frame stays in the field with the reason, and a Figma link is framed from embed.figma.com.
  await add(page, "Embed");
  await expect(canvas(page).getByText("Paste a link in Settings")).toBeVisible();
  const embed = await settings(page, "Embed");
  await embed.getByLabel("Link to embed").fill("http://example.com/proto/abc/Demo");
  await expect(embed.getByRole("alert")).toContainText("This block can't frame that. Paste an https link");
  // A Make link is a poster card: Settings offers a poster for it, and nothing of it is framed at rest.
  await embed.getByLabel("Link to embed").fill("https://www.figma.com/site/AbC123/Home");
  await expect(embed.getByRole("alert")).toContainText("Publish it in Figma, then paste its figma.site link");
  await embed.getByLabel("Link to embed").fill("https://www.figma.com/make/AbC123/Demo?t=x");
  await expect(embed.getByRole("alert")).toHaveCount(0);
  await expect(embed.getByText("Open in Figma Make button")).toBeVisible();
  await expect(embed.getByRole("list", { name: "Poster image" }).locator(".editor-file-name")).toHaveText("Poster · No image");
  await expect(embed.getByLabel("Choose file for the poster")).toHaveCount(1);
  await expect(canvas(page).locator(".embed iframe")).toHaveCount(0);
  await expect(canvas(page).locator(".embed").getByText("Open in Figma Make")).toBeVisible();
  await embed.getByLabel("Link to embed").fill("https://quiet-river-1234.figma.site/?ref=x");
  await expect(embed.getByText("Run it here button")).toBeVisible();
  await expect(canvas(page).locator(".embed iframe")).toHaveCount(0);
  await expect(canvas(page).locator(".embed").getByText("Run it here")).toBeVisible();
  // A prototype link has no poster to pick, and is framed as ever.
  await embed.getByLabel("Link to embed").fill("https://www.figma.com/proto/AbC123/Demo?node-id=1-2&t=xyz");
  await expect(embed.getByRole("list", { name: "Poster image" })).toHaveCount(0);
  await expect(embed.getByRole("alert")).toHaveCount(0);
  await expect(canvas(page).locator(".embed iframe")).toHaveAttribute("src", /^https:\/\/embed\.figma\.com\/proto\/AbC123\/Demo\?.*scaling=contain/);
  await page.keyboard.press("Escape");
  // Closing the settings hands focus back a frame later, which would take it from the point: let that land first.
  await settle(page);
  // Its bottom point's Down makes the frame taller: the shape it stores gets narrower.
  const before = (await canvas(page).locator(".embed-box").boundingBox())!.height;
  await point(page, "br").focus();
  await expect(point(page, "br")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => (await canvas(page).locator(".embed-box").boundingBox())!.height).toBeGreaterThan(before + 4);
  await fold(page);

  await add(page, "Before / after");
  const pair = await settings(page, "Before / after");
  const png = await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#c2b8a3" } }).png().toBuffer();
  await pair.locator('input[data-field="replace"]').first().setInputFiles({ name: "old.png", mimeType: "image/png", buffer: png });
  await expect(pair.getByText("Before · old.png", { exact: true })).toBeVisible({ timeout: 15_000 });
  // The x takes the image out and leaves its seat: the row says so, Publish's ask shows, and Choose file fills it again.
  // The upload is a history step of its own once Puck has recorded it, 250ms after it lands.
  await page.waitForTimeout(400);
  await pair.getByRole("button", { name: "Remove old.png" }).click();
  await expect(pair.locator(".editor-slides li .editor-file-name")).toHaveText(["Before · No image", "After · No image"]);
  await expect(pair.getByText("Publish asks for this image.")).toHaveCount(2);
  await expect(pair.getByLabel("Choose file for the before image")).toBeFocused();
  if (process.env.ROW_SHOTS) await pair.screenshot({ path: `${process.env.ROW_SHOTS}/before-after-empty.png` });
  // Undo brings it back, as it does any edit; then it is taken out again and chosen anew.
  await page.keyboard.press("Escape");
  await fold(page);
  // Puck records a history step 250ms after the change.
  await page.waitForTimeout(400);
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await select(page, "Before / after");
  const back = await settings(page, "Before / after");
  await expect(back.getByText("Before · old.png", { exact: true })).toBeVisible();
  await back.getByRole("button", { name: "Remove old.png" }).click();
  await back.getByLabel("Choose file for the before image").setInputFiles({ name: "old.png", mimeType: "image/png", buffer: png });
  await expect(back.getByText("Before · old.png", { exact: true })).toBeVisible({ timeout: 15_000 });
  // Choose file had focus (the x left it there) and is gone now: focus is on the row's name, still in the menu.
  await expect(back.getByRole("button", { name: "Before · old.png", exact: true })).toBeFocused();
  await expect(back.getByText("Uploaded, 1200 × 800.")).toBeVisible();
  if (process.env.ROW_SHOTS) await back.screenshot({ path: `${process.env.ROW_SHOTS}/before-after-one.png` });
  await pair.getByLabel("Before label").fill("Then");
  await pair.getByLabel("After label").fill("Now");
  await pair.getByLabel("Slider starts at (%)").fill("30");
  await page.keyboard.press("Escape");
  // One picture of the two: nothing to compare yet, so the block is still its slot, and no half slider is drawn.
  await expect(canvas(page).locator(".before-after .empty-slot, figure:has(> .empty-slot)").filter({ hasText: "Before / after" })).toHaveCount(1);
  await expect(canvas(page).locator(`img[src^="/media/${SLUG}/"]`)).toHaveCount(0);
  await saved(page);

  // Saved: a reload keeps every setting.
  await page.reload();
  await expect(blocks(page)).toHaveCount(5, { timeout: 20_000 });
  await expect(canvas(page).locator("hr.divider")).toHaveAttribute("style", /--divider-space:\s*56px/);
  await expect(canvas(page).locator(".spacer")).toHaveAttribute("style", /--spacer-height:\s*40px/);
  await expect(canvas(page).locator(".embed iframe")).toHaveAttribute("src", /^https:\/\/embed\.figma\.com\/proto\/AbC123\/Demo/);
  await select(page, "Before / after");
  const again = await settings(page, "Before / after");
  await expect(again.getByText("Before · old.png", { exact: true })).toBeVisible();
  await expect(again.getByLabel("Before label")).toHaveValue("Then");
  await expect(again.getByLabel("After label")).toHaveValue("Now");
  await expect(again.getByLabel("Slider starts at (%)")).toHaveValue("30");
  // Out of range never lands: the stored start stays.
  await again.getByLabel("Slider starts at (%)").fill("140");
  await page.keyboard.press("Escape");
  await fold(page);
  // Nothing changed, so nothing saves: the draft stands as it was.
  await expect(status(page)).toHaveText("Unpublished changes");
  await page.reload();
  await expect(blocks(page)).toHaveCount(5, { timeout: 20_000 });
  await select(page, "Before / after");
  await expect((await settings(page, "Before / after")).getByLabel("Slider starts at (%)")).toHaveValue("30");
  await page.keyboard.press("Escape");
  await fold(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
