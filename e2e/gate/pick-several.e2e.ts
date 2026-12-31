import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { menu, pageTools, pastSheet } from "./chrome";

/**
 * Several blocks picked by shift click and duplicated together (Bernardo, Dec 29, 2026): the copies land under the last
 * picked block in page order, as one step Undo takes back, and a plain click ends the picking. On a throwaway made with
 * the New button and deleted at the end.
 */
const TITLE = `E2E pick several ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-pick-several-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
// A new study starts with one text block: the three added here come after it.
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const added = (page: Page, index: number) => blocks(page).nth(index + 1);
const picked = (page: Page) => canvas(page).locator("[data-puck-dropzone] [data-picked]");
const tools = (page: Page) => menu(page).getByRole("button");
/** The page's blocks by kind, top to bottom. */
const kinds = (page: Page) => blocks(page).evaluateAll((all) => all.map((block) => block.querySelector("figure, .divider, .spacer")?.className.split(" ")[0] ?? "text"));

/**
 * Puck records a step 250ms after the last change, and changes closer together than that are one step. A test is faster
 * than a hand, so before a change that has to be a step of its own, the one before it is waited out.
 */
const recorded = (page: Page) => page.waitForTimeout(400);

async function add(page: Page, type: string) {
  await canvas(page).getByRole("button", { name: "Add block" }).last().click({ timeout: 20_000 });
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: type, exact: true }).click();
  await expect(canvas(page).getByText(`${type} selected`)).toBeAttached();
}

test("pick several: shift click picks blocks, Duplicate copies them together as one step, a plain click ends it", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await add(page, "Image");
  await add(page, "Embed");
  await add(page, "Video");
  await recorded(page);
  expect(await kinds(page)).toEqual(["text", "block-image", "embed", "video"]);

  // The video is selected. A shift click on the image picks the two: both wear the line, and the one tool is theirs.
  await expect(picked(page)).toHaveCount(0);
  await added(page, 0).click({ modifiers: ["Shift"] });
  await expect(picked(page)).toHaveCount(2);
  await expect(tools(page)).toHaveText(["", "", "Duplicate 2 blocks"]);
  // The one clicked last has the frame, and the other the same line on its own box.
  await expect(added(page, 0).locator(".editor-frame")).toHaveCount(1);
  const line = (index: number) => added(page, index).locator(".editor-pick").evaluate((el) => getComputedStyle(el).borderTopStyle + " " + getComputedStyle(el).borderTopColor);
  expect(await line(2)).toMatch(/^solid /);
  expect(await line(2)).not.toContain("rgba(0, 0, 0, 0)");
  expect(await line(1)).toContain("rgba(0, 0, 0, 0)");

  // A third joins, and a shift click on a picked one lets it go.
  await added(page, 1).click({ modifiers: ["Shift"] });
  await expect(picked(page)).toHaveCount(3);
  await expect(tools(page)).toHaveText(["", "", "Duplicate 3 blocks"]);
  await added(page, 1).click({ modifiers: ["Shift"] });
  await expect(picked(page)).toHaveCount(2);
  await expect(tools(page)).toHaveText(["", "", "Duplicate 2 blocks"]);

  // Duplicate: the two copies go in together under the last picked block, in page order, and are the picked ones now.
  // First they move (Bernardo, Dec 30, 2026). The image and the video are picked, the embed between them. Up: each
  // goes a place, the text they pass is under the image, and they are still picked with the frame on the same block.
  const up = menu(page).getByRole("button", { name: "Move 2 blocks up" });
  const down = menu(page).getByRole("button", { name: "Move 2 blocks down" });
  await expect(down).toHaveAttribute("aria-disabled", "true");
  await up.click();
  await expect.poll(() => kinds(page)).toEqual(["block-image", "text", "video", "embed"]);
  await expect(picked(page)).toHaveCount(2);
  await expect(blocks(page).nth(0).locator(".editor-frame")).toHaveCount(1);
  // At the top the group stops: up is off, and down brings them back, twice over the same ground.
  await expect(up).toHaveAttribute("aria-disabled", "true");
  // Pressed with no aim: the menu follows its block a few frames after the button goes off, and a press aimed at where
  // the button was lands on the image and ends the picking.
  await up.dispatchEvent("click");
  await expect.poll(() => kinds(page)).toEqual(["block-image", "text", "video", "embed"]);
  await down.click();
  await expect.poll(() => kinds(page)).toEqual(["text", "block-image", "embed", "video"]);
  await expect(down).toHaveAttribute("aria-disabled", "true");
  // One move is one step: Undo puts both back where they were, Redo moves both again.
  await recorded(page);
  await up.click();
  await recorded(page);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => kinds(page)).toEqual(["text", "block-image", "embed", "video"]);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect.poll(() => kinds(page)).toEqual(["block-image", "text", "video", "embed"]);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => kinds(page)).toEqual(["text", "block-image", "embed", "video"]);
  await added(page, 2).click();
  await added(page, 0).click({ modifiers: ["Shift"] });
  await expect(picked(page)).toHaveCount(2);

  await menu(page).getByRole("button", { name: "Duplicate 2 blocks" }).click();
  await expect(blocks(page)).toHaveCount(6);
  expect(await kinds(page)).toEqual(["text", "block-image", "embed", "video", "block-image", "video"]);
  await expect(picked(page)).toHaveCount(2);
  expect(await canvas(page).locator("[data-puck-dropzone] > *").evaluateAll((all) => all.map((el) => el.hasAttribute("data-picked")))).toEqual([false, false, false, false, true, true]);

  // A plain click on a block ends the picking, and its own tools are back.
  await added(page, 1).click();
  await expect(picked(page)).toHaveCount(0);
  await expect(menu(page).getByRole("button", { name: "Duplicate", exact: true })).toBeVisible();

  // The copies were one step: Undo takes both back, Redo brings both again.
  await page.keyboard.press("Escape");
  await recorded(page);
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(blocks(page)).toHaveCount(4);
  await (await pageTools(page)).getByRole("button", { name: "Redo" }).click();
  await expect(blocks(page)).toHaveCount(6);

  // From text being typed: the caret leaves it, so the menu is the group's and not that text's tools. Esc ends the picking.
  const text = blocks(page).first().locator("[contenteditable]").first();
  await text.click();
  await page.keyboard.type("Typed");
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  await added(page, 0).click({ modifiers: ["Shift"] });
  await expect(picked(page)).toHaveCount(2);
  await expect(tools(page)).toHaveText(["", "", "Duplicate 2 blocks"]);
  await expect(text).toContainText("Typed");
  await page.keyboard.press("Escape");
  await expect(picked(page)).toHaveCount(0);

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
