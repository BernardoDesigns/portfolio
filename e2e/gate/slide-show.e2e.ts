import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, pastSheet, status } from "./chrome";

/**
 * A slide show (Bernardo, Dec 26, 2026): a batch of images dropped on the block, a caption typed under each, the order
 * changed and one removed in Settings, then the arrows and the loop. On a throwaway made with the New button and
 * deleted at the end.
 */
const TITLE = `E2E slide show ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-slide-show-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const show = (page: Page) => canvas(page).locator(".slide-show");
const count = (page: Page) => show(page).locator(".slide-count");
const caption = (page: Page) => show(page).locator(".slide-captions p[data-on]");
const png = (color: string, width = 1200, height = 800) => sharp({ create: { width, height, channels: 3, background: color } }).png().toBuffer();

async function saved(page: Page) {
  await fold(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

test("Slide show: a batch dropped on the block, captions, order, remove, arrows and the loop", async ({ page }) => {
  // Three uploads, two autosaves and a reload.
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

  // Added from the picker, it is an empty slot that says how to fill it.
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Slide show", exact: true }).click();
  await expect(canvas(page).getByText("Slide show selected")).toBeAttached();
  await expect(show(page).locator(".empty-slot")).toContainText("Drop images here, or click to choose files");

  // Three images and a text file let go on the block: the images land in order, and the text file is named and refused.
  const files = [
    { name: "one.png", type: "image/png", data: (await png("#c2b8a3")).toString("base64") },
    { name: "two.png", type: "image/png", data: (await png("#6a7a8c", 800, 1000)).toString("base64") },
    { name: "three.png", type: "image/png", data: (await png("#3b3b38")).toString("base64") },
    { name: "notes.txt", type: "text/plain", data: Buffer.from("no").toString("base64") },
  ];
  const carried = await canvas(page).locator("body").evaluateHandle((_, list) => {
    const transfer = new DataTransfer();
    for (const { name, type, data } of list) transfer.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }));
    return transfer;
  }, files);
  const target = show(page).locator("xpath=ancestor::*[contains(@class,'editor-block')][1]/..");
  await target.dispatchEvent("dragover", { dataTransfer: carried });
  await expect(target).toHaveAttribute("data-files-over", "");
  await target.dispatchEvent("drop", { dataTransfer: carried });
  await expect(target).not.toHaveAttribute("data-files-over", "");
  await expect(count(page)).toContainText("3", { timeout: 30_000 });
  await expect(show(page).locator(`.slide:not([aria-hidden]) img[src^="/media/${SLUG}/"]`)).toHaveCount(1);
  await expect(canvas(page).getByRole("alert")).toContainText("notes.txt isn't an image this site takes");
  await canvas(page).getByRole("alert").getByRole("button", { name: "OK" }).click();
  await expect(canvas(page).getByRole("alert")).toHaveCount(0);

  // A caption is typed under its image, and each image keeps its own.
  await caption(page).locator("[contenteditable]").click();
  await page.keyboard.type("The first one");
  await show(page).getByRole("button", { name: "Next image" }).click();
  await expect(count(page)).toContainText("2");
  await caption(page).locator("[contenteditable]").click();
  await page.keyboard.type("The second one");
  await saved(page);

  // Settings: the second row goes first with the grip's Up key, and the last image is taken out.
  await canvas(page).getByRole("button", { name: "Slide show", exact: true }).focus();
  await page.keyboard.press("Enter");
  await menu(page).getByRole("button", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Slide show block · Settings" });
  await expect(settings.locator(".editor-slides li")).toHaveCount(3);
  await settings.getByRole("button", { name: /^Move image 2 of 3, two\.png/ }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(settings.locator(".editor-slides li .editor-file-name").first()).toHaveText("two.png");
  await expect(settings.getByRole("button", { name: /^Move image 1 of 3, two\.png/ })).toBeFocused();
  await settings.getByRole("button", { name: "Remove three.png" }).click();
  await expect(settings.locator(".editor-slides li")).toHaveCount(2);
  // The x is the cross alone: no pill's line around it, on a 44px target. Focus goes to the row that is now last.
  const cross = settings.getByRole("button", { name: "Remove one.png" });
  expect(await cross.evaluate((x) => [getComputedStyle(x).borderTopWidth, getComputedStyle(x).backgroundColor, x.className])).toEqual(["0px", "rgba(0, 0, 0, 0)", "editor-row-x"]);
  const hit = (await cross.boundingBox())!;
  expect([hit.width, hit.height]).toEqual([44, 44]);
  await expect(settings.locator(".editor-row-open").nth(1)).toBeFocused();
  // A row is closed until its name is pressed: then it shows Replace file, the file's size and its alt text.
  await expect(settings.getByLabel("Alt text for image 1 (optional)")).toHaveCount(0);
  await expect(settings.locator(".editor-row-thumb")).toHaveCount(2);
  await settings.getByRole("button", { name: "two.png", exact: true }).click();
  await expect(settings.getByRole("button", { name: "two.png", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(settings.locator(".editor-row-more")).toContainText("Replace file");
  await settings.getByLabel("Alt text for image 1 (optional)").fill("A tall blue card");
  // ROW_SHOTS=<folder> keeps a picture of the menu, for a person to look at.
  if (process.env.ROW_SHOTS) await settings.screenshot({ path: `${process.env.ROW_SHOTS}/slide-show-open.png` });
  // One row is open at a time, and Enter on a name opens it like a press.
  await settings.getByRole("button", { name: "one.png", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(settings.getByRole("button", { name: "two.png", exact: true })).toHaveAttribute("aria-expanded", "false");
  await expect(settings.locator(".editor-row-more")).toHaveCount(1);
  // Replace file in the open row swaps that image alone: its place, its caption and the other image stay.
  // The upload is held, so the row can be closed and carried to the top while its file is on the way.
  let release!: () => void;
  const let_go = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/edit/media", async (route) => {
    await let_go;
    await route.continue();
  });
  await settings.locator('.editor-row-more input[data-field="replace"]').setInputFiles({ name: "four.png", mimeType: "image/png", buffer: await png("#7a8f6a") });
  await expect(settings.locator(".editor-image-row .editor-progress")).toHaveCount(1);
  await settings.getByRole("button", { name: "one.png", exact: true }).click();
  await expect(settings.locator(".editor-row-more")).toHaveCount(0);
  await settings.getByRole("button", { name: /^Move image 2 of 2, one\.png/ }).focus();
  await page.keyboard.press("ArrowUp");
  const names = settings.locator(".editor-slides li .editor-file-name");
  await expect(names).toHaveText(["one.png", "two.png"]);
  // The line went with its row, and the file lands on its own image, closed and moved as it is.
  await expect(settings.locator(".editor-slides li").first().locator(".editor-progress")).toHaveCount(1);
  release();
  await expect(names).toHaveText(["four.png", "two.png"], { timeout: 30_000 });
  await page.unroute("**/api/edit/media");
  await expect(settings.locator(".editor-progress")).toHaveCount(0);
  await expect(settings.locator(".editor-slides li")).toHaveCount(2);
  // Back under the tall one, with the keyboard still in the menu: Escape closes it.
  await settings.getByRole("button", { name: /^Move image 1 of 2, four\.png/ }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(names).toHaveText(["two.png", "four.png"]);
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  await saved(page);

  // Reloaded, the show is as it was left: two images, the tall one first with its caption.
  await page.reload();
  await expect(blocks(page)).toHaveCount(2, { timeout: 20_000 });
  await expect(count(page)).toContainText("2", { timeout: 20_000 });
  await expect(caption(page)).toHaveText("The second one");
  await expect(show(page).locator(".slide:not([aria-hidden]) img")).toHaveAttribute("alt", "A tall blue card");

  // The arrows loop: Next from the last image is the first, and Previous from the first is the last.
  const turned = async (to: string, words: string) => {
    await expect(count(page)).toContainText(`${to} `);
    await expect(caption(page)).toHaveText(words);
  };
  await show(page).getByRole("button", { name: "Next image" }).click();
  await turned("2", "The first one");
  await show(page).getByRole("button", { name: "Next image" }).click();
  await turned("1", "The second one");
  await show(page).getByRole("button", { name: "Previous image" }).click();
  await turned("2", "The first one");
  // The image on show fills the box's width or its height, whole: the box is where the scroller stands.
  const [view, slide] = await Promise.all([show(page).locator(".slide-view").boundingBox(), show(page).locator(".slide:not([aria-hidden])").boundingBox()]);
  expect(Math.abs(view!.x - slide!.x)).toBeLessThan(1);

  await fold(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
