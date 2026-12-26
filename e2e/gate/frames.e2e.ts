import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { LINE_END, fold, menu, pageTools, pastSheet } from "./chrome";

/**
 * Kit B's frames on the real canvas, on a throwaway made with the New button and deleted at the end. Random per run,
 * so parallel runs never share a study.
 */
const TITLE = `E2E frames ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-frames-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const frames = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
/** The text of each block, in page order. */
const order = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror").allInnerTexts();
/** Lets go of the text and its block, so nothing is selected. */
async function toPage(page: Page) {
  await fold(page);
}
/** Selects the nth block from its frame's Tab stop. (A press on a text block lands in its text: that's text mode.) */
async function select(page: Page, n: number) {
  // With more than one text block each frame is named by its place: "Text 1 of 2".
  await canvas(page).getByRole("button", { name: /^Text \d+ of \d+$/ }).nth(n).focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
}

test("frames: select by keyboard, Esc, block mode, reorder by the handle's keys and by drag", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });

  // One text block, in its frame and none of Puck's own wrapper.
  await expect(frames(page)).toHaveCount(1, { timeout: 20_000 });
  await expect(canvas(page).locator("[data-puck-component]")).toHaveCount(0);
  // The canvas is the page: it lies on the same paper grain as the public site.
  await expect(canvas(page).locator(".grain")).toHaveCount(1);
  await canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror[contenteditable=true]").click();
  await page.keyboard.type("Alpha");
  await toPage(page);

  // Keyboard: the frame is a Tab stop named for the block; Enter selects it.
  const pick = canvas(page).getByRole("button", { name: "Text", exact: true });
  await pick.focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await expect(canvas(page).getByText("Text selected")).toBeAttached();
  await expect(canvas(page).locator(".editor-frame")).toHaveCount(1);
  // Drawn, not just there: Puck's stylesheet hides drop zone children that aren't its wrappers. And Puck's own overlay
  // for the selected block draws nothing and takes no clicks.
  await expect(frames(page).first().locator("..")).toHaveCSS("opacity", "1");
  await expect(page.locator("[data-puck-overlay]")).toBeHidden();

  // Block mode still works: Duplicate makes a second block. Type into the copy, so the two differ.
  await bar(page).getByRole("button", { name: "Duplicate" }).click();
  await expect(frames(page)).toHaveCount(2);
  await toPage(page);
  await canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror[contenteditable=true]").nth(1).click();
  await page.keyboard.press(LINE_END);
  await page.keyboard.type(" Beta");
  await toPage(page);
  await expect.poll(() => order(page)).toEqual(["Alpha", "Alpha Beta"]);

  // Esc on the selected frame deselects, and focus stays on the frame.
  // Two of a type are told apart by name.
  const first = canvas(page).getByRole("button", { name: "Text 1 of 2", exact: true });
  await expect(canvas(page).getByRole("button", { name: "Text 2 of 2", exact: true })).toBeAttached();
  await first.focus();
  await page.keyboard.press("Space");
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(first).toBeFocused();

  // The handle's keys: Down moves the block one place, through Puck's move (so Undo takes it back).
  await page.keyboard.press("Enter");
  await canvas(page).getByRole("button", { name: "Move block" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => order(page)).toEqual(["Alpha Beta", "Alpha"]);
  // The selection went with the block, and the handle kept focus: Up takes it back.
  await expect(bar(page).getByRole("button", { name: "Move down" })).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => order(page)).toEqual(["Alpha", "Alpha Beta"]);
  // Esc on the handle deselects too.
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);

  // The bar's Move down: the selection goes with the block too.
  await select(page, 0);
  await bar(page).getByRole("button", { name: "Move down" }).click();
  await expect.poll(() => order(page)).toEqual(["Alpha Beta", "Alpha"]);
  await expect(bar(page).getByRole("button", { name: "Move up" })).not.toHaveAttribute("aria-disabled");
  await toPage(page);

  // A drag on the handle carries the block past the other and lets it go there.
  await select(page, 0);
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  const handle = canvas(page).getByRole("button", { name: "Move block" });
  const box = (await handle.boundingBox())!;
  const second = (await frames(page).nth(1).boundingBox())!;
  // Pressed at its outer edge: on a one-line block the left corner points' hit areas lie over the handle's middle.
  const [x, from, to] = [box.x + 4, box.y + box.height / 2, second.y + second.height + 20];
  await page.mouse.move(x, from);
  await page.mouse.down();
  for (const part of [0.25, 0.5, 0.75, 1]) await page.mouse.move(x, from + (to - from) * part);
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual(["Alpha", "Alpha Beta"]);

  // A click on the canvas outside any block (the page's side margin, level with a block) still deselects.
  await page.mouse.click(10, second.y + 10);
  await expect(menu(page)).toHaveCount(0);

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
