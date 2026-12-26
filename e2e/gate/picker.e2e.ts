import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, status, pastSheet } from "./chrome";

/** Kit B's add line and picker on the real canvas, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E picker ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-picker-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const picker = (page: Page) => canvas(page).getByRole("dialog", { name: "Add block" });
const filter = (page: Page) => picker(page).getByRole("combobox", { name: "Filter block types" });
/** The "+" under the nth block. The header's own comes first: -1. */
const plus = (page: Page, n = 0) => canvas(page).getByRole("button", { name: "Add block" }).nth(n + 1);

test("add line and picker: insert where asked, selected; Esc, Tab, one layer; Backspace only deletes a selected frame", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  // Backspace in text edits the text and leaves the block alone.
  await canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror[contenteditable=true]").click();
  await page.keyboard.type("Ones");
  await page.keyboard.press("Backspace");
  await expect(canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror")).toHaveText("One");
  await expect(blocks(page)).toHaveCount(1);
  await fold(page);
  await fold(page);
  await expect(menu(page)).toHaveCount(0);

  // "+" under the block opens the picker, focus in its filter. Backspace there edits the filter, not the page.
  await plus(page).focus();
  await page.keyboard.press("Enter");
  await expect(filter(page)).toBeFocused();
  await page.keyboard.type("spax");
  await page.keyboard.press("Backspace");
  await expect(filter(page)).toHaveValue("spa");
  await expect(blocks(page)).toHaveCount(1);

  // Enter picks: a Spacer goes in under the block, selected, its frame focused.
  await page.keyboard.press("Enter");
  await expect(picker(page)).toHaveCount(0);
  await expect(blocks(page)).toHaveCount(2);
  await expect(blocks(page).nth(1).locator('div[aria-hidden="true"]')).toBeAttached();
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await expect(canvas(page).getByText("Spacer selected")).toBeAttached();
  await expect(canvas(page).getByRole("button", { name: "Spacer", exact: true })).toBeFocused();
  // A new Spacer is a draft like any other: the save goes through.
  await fold(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  // Between the two: a pick lands at that seam. Click picks too.
  await plus(page, 0).click();
  await picker(page).getByRole("option", { name: "Divider" }).click();
  await expect(blocks(page)).toHaveCount(3);
  await expect(blocks(page).nth(1).locator("hr")).toBeAttached();
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await fold(page);

  // Esc closes the picker and adds nothing; focus goes back to "+".
  await plus(page).focus();
  await page.keyboard.press("Enter");
  await expect(filter(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(picker(page)).toHaveCount(0);
  await expect(plus(page)).toBeFocused();
  await expect(menu(page)).toHaveCount(0);
  // Tab closes it too.
  await page.keyboard.press("Enter");
  await expect(filter(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(picker(page)).toHaveCount(0);
  await expect(blocks(page)).toHaveCount(3);

  // One layer at a time: the page menu shuts the picker, and "+" shuts the menu.
  await plus(page).click();
  await expect(picker(page)).toBeVisible();
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await expect(page.getByRole("menu", { name: "Page menu" })).toBeVisible();
  await expect(picker(page)).toHaveCount(0);
  await plus(page).click();
  await expect(picker(page)).toBeVisible();
  await expect(page.getByRole("menu", { name: "Page menu" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(picker(page)).toHaveCount(0);

  // With a block selected and focus on the picker's box (not its field), Backspace leaves the block.
  const spacer = canvas(page).getByRole("button", { name: "Spacer", exact: true });
  await spacer.focus();
  await page.keyboard.press("Enter");
  await plus(page, 1).click();
  await picker(page).focus();
  await page.keyboard.press("Backspace");
  await expect(blocks(page)).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(picker(page)).toHaveCount(0);
  // The block whose picker was open goes: no layer is left behind, so Esc on the next frame deselects at once.
  await plus(page, 2).click();
  await bar(page).getByRole("button", { name: "Delete" }).click();
  await expect(blocks(page)).toHaveCount(2);
  await canvas(page).getByRole("button", { name: "Divider", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);

  // Backspace on a selected frame's Tab stop deletes that block (undoable): kept on purpose.
  await canvas(page).getByRole("button", { name: "Divider", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await page.keyboard.press("Backspace");
  await expect(blocks(page)).toHaveCount(1);

  // An empty page still has the header's add line, and its pick is the first block.
  for (const name of ["Text"]) {
    await canvas(page).getByRole("button", { name, exact: true }).first().focus();
    await page.keyboard.press("Enter");
    await bar(page).getByRole("button", { name: "Delete" }).click();
  }
  await expect(blocks(page)).toHaveCount(0);
  // Puck's empty drop zone holds no room open under the header.
  const zone = (await canvas(page).locator("article [data-puck-dropzone]").boundingBox())!;
  expect(zone.height).toBe(0);
  // The header's line puts a block first.
  await plus(page, -1).click();
  await filter(page).fill("text");
  // A mouse pick here: the new block stays selected (the click doesn't reach Puck's preview, which deselects).
  await picker(page).getByRole("option", { name: "Text" }).click();
  await expect(blocks(page)).toHaveCount(1);
  await expect(canvas(page).getByRole("button", { name: "Text", exact: true })).toBeFocused();
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await fold(page);

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
