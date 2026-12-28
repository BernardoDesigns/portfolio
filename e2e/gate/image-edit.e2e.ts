import { chip, fold, menu, pageTools, status, pastSheet, publishesStudies } from "./chrome";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// Its own throwaway copy of a sample, since this test publishes.
const SLUG = THROWAWAY.edit;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const imageBlock = (page: Page) => page.getByRole("dialog", { name: "Image block · Settings" });
const editor = (page: Page) => page.getByRole("dialog", { name: "Edit image" });

publishesStudies(test);

test("edit an image: crop it square and warm it, Cancel drops a save on its way, publish carries the new file", async ({ page }) => {
  test.slow();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.goto(`/edit/work/${SLUG}`);
  await expect(canvas(page).locator("header h1")).toBeVisible({ timeout: 20_000 });

  // A new image block, with a 1200 × 800 upload.
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");
  // An image not chosen yet can't be edited.
  await expect(menu(page).getByRole("button", { name: "Edit", exact: true })).toBeDisabled();
  const file = await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#8a8a8a" } }).png().toBuffer();
  const chooser = page.waitForEvent("filechooser");
  await menu(page).getByRole("button", { name: "Upload image" }).click();
  await (await chooser).setFiles({ name: "grey.png", mimeType: "image/png", buffer: file });
  await expect(imageBlock(page).getByText("Uploaded, 1200 × 800.")).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press("Escape");
  const image = canvas(page).locator(`figure.block-image img[src^="/media/${SLUG}/"]`).last();
  const first = (await image.getAttribute("src"))!;

  // Edit, then Cancel while the save is on its way: the image stays as it was.
  await menu(page).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(editor(page)).toBeVisible();
  await editor(page).getByRole("button", { name: "1:1" }).click();
  let let_go!: () => void;
  const held = new Promise<void>((resolve) => (let_go = resolve));
  await page.route("**/api/edit/media/edit", async (route) => {
    await held;
    await route.continue();
  });
  await editor(page).getByRole("button", { name: "Done" }).click();
  await expect(editor(page).getByRole("button", { name: "Saving" })).toBeVisible();
  await editor(page).getByRole("button", { name: "Cancel" }).click();
  await expect(editor(page)).toHaveCount(0);
  // The save lands after Cancel, on nothing.
  const answered = page.waitForResponse("**/api/edit/media/edit");
  let_go();
  expect((await answered).ok()).toBe(true);
  await page.unroute("**/api/edit/media/edit");
  await page.waitForTimeout(500);
  await expect(image).toHaveAttribute("src", first);
  await expect(editor(page)).toHaveCount(0);

  // Again, to the end: square, and warmer.
  await canvas(page).locator("figure.block-image img").last().click();
  await menu(page).getByRole("button", { name: "Edit", exact: true }).click();
  await editor(page).getByRole("button", { name: "1:1" }).click();
  await editor(page).getByRole("button", { name: "Light", exact: true }).click();
  const warmth = editor(page).getByRole("slider", { name: "Warmth" });
  await warmth.focus();
  for (let step = 0; step < 5; step++) await page.keyboard.press("ArrowRight");
  await editor(page).getByRole("button", { name: "Done" }).click();
  await expect(editor(page)).toHaveCount(0, { timeout: 20_000 });
  await expect(image).not.toHaveAttribute("src", first);
  await expect(image).toHaveAttribute("width", "800");
  await expect(image).toHaveAttribute("height", "800");
  const edited = (await image.getAttribute("src"))!;

  // Opened again, it starts where it was left: Reset all has something to reset.
  await menu(page).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(editor(page).getByRole("button", { name: "Reset all" })).toBeEnabled();
  await editor(page).getByRole("button", { name: "Cancel" }).click();

  await fold(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  // Published: the new file and its copies go along, and the recipe is kept for the next edit.
  await pageTools(page);
  await chip(page).getByRole("button", { name: /^Publish(ing)?$/ }).click();
  await expect(status(page)).toHaveText("Live", { timeout: 25_000 });
  const published = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${SLUG}.json`), "utf8"));
  const ref = published.content.at(-1).props.image;
  expect(ref).toMatchObject({ src: edited, width: 800, height: 800, edit: { crop: { w: expect.any(Number) }, base: first.split("/").pop() } });
  expect(ref.edit.adjust.warmth).toBeGreaterThan(0);
  const hash = edited.split("/").pop()!.split(".")[0];
  const files = fs.readdirSync(path.join(PUBLISH_ROOT, "media", SLUG)).filter((name) => name.startsWith(hash));
  expect(files.some((name) => name.endsWith(".avif"))).toBe(true);
  expect(files.length).toBeGreaterThanOrEqual(3);
});
