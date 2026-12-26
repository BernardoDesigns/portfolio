import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, pastSheet } from "./chrome";

/**
 * A before and after filled in one go (Bernardo, Dec 26, 2026): two images dropped on the block at once, the first by
 * file name Before and the second After, then swapped in Settings by dragging one row onto the other, and by the grip's
 * arrow key. On a throwaway made with the New button and deleted at the end.
 */
const TITLE = `E2E pair ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-pair-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const pair = (page: Page) => canvas(page).locator(".before-after");
const png = (color: string) => sharp({ create: { width: 1200, height: 800, channels: 3, background: color } }).png().toBuffer();

async function carry(page: Page, files: { name: string; type: string; data: string }[]) {
  return canvas(page).locator("body").evaluateHandle((_, list) => {
    const transfer = new DataTransfer();
    for (const { name, type, data } of list) transfer.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }));
    return transfer;
  }, files);
}

test("Before and after: two images dropped at once, then swapped by drag and by key", async ({ page }) => {
  // Two uploads and three drops.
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

  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Before / after", exact: true }).click();
  await expect(canvas(page).getByText("Before / after selected")).toBeAttached();
  await expect(pair(page).locator(".empty-slot")).toContainText("Drop both images here, or click to choose files");

  // Let go in the other order, with a third: the first two by name land, and the third is said to be one too many.
  const file = async (name: string, color: string) => ({ name, type: "image/png", data: (await png(color)).toString("base64") });
  const target = pair(page).locator("xpath=ancestor::*[contains(@class,'editor-block')][1]/..");
  const three = await carry(page, [await file("home-3.png", "#3b3b38"), await file("home-10.png", "#6a7a8c"), await file("home-2.png", "#c2b8a3")]);
  await target.dispatchEvent("dragover", { dataTransfer: three });
  await expect(target).toHaveAttribute("data-files-over", "");
  await target.dispatchEvent("drop", { dataTransfer: three });
  await expect(pair(page).locator(`.ba-box img[src^="/media/${SLUG}/"]`)).toHaveCount(2, { timeout: 30_000 });
  await expect(canvas(page).getByRole("alert")).toContainText("Only 2 of 3 fit");
  await canvas(page).getByRole("alert").getByRole("button", { name: "OK" }).click();

  // Settings names which is which: "home-2" is before "home-3", and "home-10" was left out.
  await canvas(page).getByRole("button", { name: "Before / after", exact: true }).focus();
  await page.keyboard.press("Enter");
  await menu(page).getByRole("button", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Before / after block · Settings" });
  const rows = settings.getByRole("list", { name: "Before and after, in order" }).locator("li .editor-file-name");
  await expect(rows).toHaveText(["Before · home-2.png", "After · home-3.png"]);
  const shown = () => pair(page).locator(".ba-box img").evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src));
  const [before, after] = await shown();
  expect(before).not.toBe(after);

  // The Before row's grip, dragged onto the After row, swaps the two images.
  const grips = settings.locator(".editor-slide-grip");
  const held = await page.evaluateHandle(() => new DataTransfer());
  await grips.first().dispatchEvent("dragstart", { dataTransfer: held });
  await settings.locator(".editor-slides li").nth(1).dispatchEvent("dragover", { dataTransfer: held });
  await settings.locator(".editor-slides li").nth(1).dispatchEvent("drop", { dataTransfer: held });
  await grips.first().dispatchEvent("dragend", { dataTransfer: held });
  await expect(rows).toHaveText(["Before · home-3.png", "After · home-2.png"]);
  await expect.poll(shown).toEqual([after, before]);

  // The same from the keyboard: Down on the Before grip swaps them back, and focus goes with the image.
  await grips.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(rows).toHaveText(["Before · home-2.png", "After · home-3.png"]);
  await expect(grips.nth(1)).toBeFocused();
  await expect.poll(shown).toEqual([before, after]);
  await page.keyboard.press("Escape");

  // Both sides are taken: a file dropped now replaces nothing, and says where to do that.
  const more = await carry(page, [await file("late.png", "#111110")]);
  await target.dispatchEvent("dragover", { dataTransfer: more });
  await target.dispatchEvent("drop", { dataTransfer: more });
  await expect(canvas(page).getByRole("alert")).toContainText("Both sides have an image already. Replace one in Settings.");
  await expect.poll(shown).toEqual([before, after]);

  await fold(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
