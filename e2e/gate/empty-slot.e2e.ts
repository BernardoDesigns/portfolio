import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { chip, fold, menu, pageTools } from "./chrome";

/** A draft's unfilled media blocks on the real canvas, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E slots ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-slots-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const picker = (page: Page) => canvas(page).getByRole("dialog", { name: "Add block" });
const slots = (page: Page) => canvas(page).locator("[data-puck-dropzone] .empty-slot");

test("an unfilled media block is a named slot that still selects, and Publish says what to fill in plain words", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  // One of each media block, picked by name: each lands as its slot, and no picture with no file behind it is drawn.
  let count = 1;
  for (const [find, name] of [["image", "Image"], ["video", "Video"], ["before", "Before / after"], ["figma", "Figma embed"]]) {
    await canvas(page).getByRole("button", { name: "Add block" }).last().click();
    await picker(page).getByRole("combobox", { name: "Filter block types" }).fill(find);
    await page.keyboard.press("Enter");
    await expect(blocks(page)).toHaveCount(++count);
    await expect(slots(page).last()).toContainText(name);
    await fold(page);
  }
  await expect(slots(page)).toHaveCount(4);
  await expect(canvas(page).locator('[data-puck-dropzone] img[src=""], [data-puck-dropzone] img:not([src])')).toHaveCount(0);
  // The slot holds the block's place: as wide as its block and a real height, not a line.
  const box = (await slots(page).first().boundingBox())!;
  expect(box.width).toBeGreaterThan(300);
  expect(box.height).toBeGreaterThan(150);

  // A press on the image's slot selects the block as a press on a picture does: its tools, with the way to a file.
  await slots(page).first().click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");
  await expect(menu(page).getByRole("button", { name: "Replace image" })).toBeVisible();
  await fold(page);

  // Publish still refuses, and names each thing to fill by the block's name and place, never by an id.
  await (await pageTools(page)).getByRole("button", { name: "Publish" }).click();
  const words = chip(page);
  await expect(words).toContainText("Can't publish yet", { timeout: 15_000 });
  await expect(words).toContainText("Cover: no picture yet.");
  await expect(words).toContainText("Image (block 2): no picture yet.");
  await expect(words).toContainText("Video (block 3): no Vimeo link yet.");
  await expect(words).toContainText("Figma embed (block 5): no Figma link yet.");
  await expect(words).not.toContainText("content[");
  await chip(page).getByRole("button", { name: "Done" }).click();

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
