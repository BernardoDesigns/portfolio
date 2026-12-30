import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { fold, menu, pageTools, pastSheet } from "./chrome";
import { TEST_PASSWORD } from "./playwright.config";

/**
 * An image block with no image takes a file where it is (Bernardo, Dec 30, 2026: "click inside the square to select a
 * file and drag and drop like the other content blocks"): dropped on it, or chosen after a click on it once it is
 * selected. On a throwaway made with the New button and deleted at the end.
 */
const TITLE = `E2E image drop ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-image-drop-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const images = (page: Page) => canvas(page).locator("[data-puck-dropzone] .block-image");
const png = (color: string) => sharp({ create: { width: 1200, height: 800, channels: 3, background: color } }).png().toBuffer();

async function carry(page: Page, files: { name: string; type: string; data: string }[]) {
  return canvas(page).locator("body").evaluateHandle((_, list) => {
    const transfer = new DataTransfer();
    for (const { name, type, data } of list) transfer.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }));
    return transfer;
  }, files);
}

async function addImageBlock(page: Page) {
  const before = await images(page).count();
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(images(page)).toHaveCount(before + 1);
}

test("an empty image block takes a file dropped on it, or chosen after a click on it", async ({ page }) => {
  // Two uploads.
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

  // The slot says what it takes.
  await addImageBlock(page);
  const first = images(page).nth(0);
  await expect(first.locator(".empty-slot")).toContainText("Drop an image here, or click to choose a file");
  await fold(page);

  // Dropped with a second file: the first lands, and the second is said to be one too many.
  const file = async (name: string, color: string) => ({ name, type: "image/png", data: (await png(color)).toString("base64") });
  const target = first.locator("xpath=ancestor::*[contains(@class,'editor-block')][1]/..");
  const two = await carry(page, [await file("screen-1.png", "#3b3b38"), await file("screen-2.png", "#6a7a8c")]);
  await target.dispatchEvent("dragover", { dataTransfer: two });
  await expect(target).toHaveAttribute("data-files-over", "");
  await target.dispatchEvent("drop", { dataTransfer: two });
  await expect(first.locator(`img[src^="/media/${SLUG}/"]`)).toHaveCount(1, { timeout: 30_000 });
  await expect(first.locator(".empty-slot")).toHaveCount(0);
  await expect(canvas(page).getByRole("alert")).toContainText("Only 1 of 2 fit");
  await canvas(page).getByRole("alert").getByRole("button", { name: "OK" }).click();

  // An image that is there is not replaced by a drop: that is Settings' job, and the block says so.
  const one = await carry(page, [await file("other.png", "#c2b8a3")]);
  const shown = await first.locator("img").getAttribute("src");
  await target.dispatchEvent("drop", { dataTransfer: one });
  await expect(canvas(page).getByRole("alert")).toContainText("Replace it in Settings");
  await canvas(page).getByRole("alert").getByRole("button", { name: "OK" }).click();
  expect(await first.locator("img").getAttribute("src")).toBe(shown);

  // A second image block, empty. The first click on its slot selects it, as on any block, and asks for no file.
  await addImageBlock(page);
  await fold(page);
  const slot = images(page).nth(1).locator(".empty-slot");
  let asked = 0;
  page.on("filechooser", () => void asked++);
  await slot.click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");
  await page.waitForTimeout(300);
  expect(asked).toBe(0);
  // A click inside it now opens the file chooser, and the file chosen lands in the block.
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), slot.click()]);
  expect(chooser.isMultiple()).toBe(false);
  await chooser.setFiles({ name: "chosen.png", mimeType: "image/png", buffer: await png("#8c6a6a") });
  await expect(images(page).nth(1).locator(`img[src^="/media/${SLUG}/"]`)).toHaveCount(1, { timeout: 30_000 });
  // Filled, a click on it is a click on a picture: no file is asked for.
  const before = asked;
  await images(page).nth(1).locator("img").click();
  await page.waitForTimeout(300);
  expect(asked).toBe(before);

  // Gone again: delete the throwaway.
  await fold(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
