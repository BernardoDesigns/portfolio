import { expect, test, type Page } from "@playwright/test";
import { fold, menu, pageTools, pastSheet } from "./chrome";
import { TEST_PASSWORD } from "./playwright.config";

/**
 * The menu sits under the selected block (Bernardo, Dec 30, 2026: "sometimes the menu bar doesn't appear underneath the
 * selected content block"). Two ways it didn't: with the caret in a heading, Duplicate put the frame on the copy and
 * left the menu under the original; and a block deleted with the caret in it, then brought back by Undo, put the menu
 * in the window's top corner. On a throwaway made with the New button and deleted at the end.
 */
const TITLE = `E2E follows ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-follows-${TITLE.split(" ").at(-1)}`;

// Tall, so there is always room under a block: "under" is then the one right place.
test.use({ viewport: { width: 1280, height: 2400 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const picker = (page: Page) => canvas(page).getByRole("dialog", { name: "Add block" });
const frame = (page: Page) => canvas(page).locator(".editor-frame");
const headings = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block:has(.section-heading)");
const lastTitle = (page: Page) => headings(page).last().locator("[contenteditable]").last();

/** The menu is just under the selected block's frame, and starts at its left edge. */
async function isUnderTheFrame(page: Page) {
  await expect
    .poll(async () => {
      const bar = await menu(page).boundingBox();
      const box = await frame(page).boundingBox();
      if (!bar || !box) return "no menu or no frame";
      const gap = bar.y - (box.y + box.height);
      return gap >= 0 && gap <= 12 && Math.abs(bar.x - box.x) <= 8 ? "under" : `menu at ${Math.round(bar.x)},${Math.round(bar.y)}, frame ${Math.round(box.x)},${Math.round(box.y)} to ${Math.round(box.y + box.height)}`;
    })
    .toBe("under");
}

test("the menu stays under the selected block through Duplicate, Move, Delete and Undo", async ({ page }) => {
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

  // Text, a heading, an image's tall empty slot, a heading.
  let count = 1;
  for (const find of ["section", "image", "section"]) {
    // Pressed again until the picker is open. Straight after fold() the press sometimes opened nothing (3 runs in 19
    // in the cloud container, Dec 30, 2026, each time on the press after the Image block). Why is not known: the
    // button did not move and nothing covered it. No person presses that soon after a block lets go.
    await expect(async () => {
      if (!(await picker(page).count())) await canvas(page).getByRole("button", { name: "Add block" }).last().click();
      await expect(picker(page).getByRole("combobox", { name: "Filter block types" })).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await picker(page).getByRole("combobox", { name: "Filter block types" }).fill(find);
    await page.keyboard.press("Enter");
    await expect(blocks(page)).toHaveCount(++count);
    await fold(page);
  }
  await expect(headings(page)).toHaveCount(2);

  // The caret in the last heading: the block's tools, under it.
  await lastTitle(page).click();
  await page.keyboard.type("Lawyers steer");
  await expect(menu(page)).toHaveAttribute("aria-label", "Block tools");
  await isUnderTheFrame(page);
  // Puck writes a step into Undo a quarter second after the change, and changes made sooner than that share one step.
  // The typing gets a step of its own, as it would from a hand.
  await page.waitForTimeout(400);

  // Duplicate: the copy is selected, and the menu is under the copy. Before, it stayed under the original.
  await expect(lastTitle(page)).toBeFocused();
  // The two headings there now are marked on their own elements, which a copy does not carry.
  await headings(page).evaluateAll((all) => all.forEach((block) => void ((block as HTMLElement & { wasHere?: boolean }).wasHere = true)));
  const wereHere = () => headings(page).evaluateAll((all) => all.map((block) => (block as HTMLElement & { wasHere?: boolean }).wasHere === true));
  await menu(page).getByRole("button", { name: "Duplicate" }).click();
  await expect(headings(page)).toHaveCount(3);
  await expect(headings(page).last().locator(".editor-frame")).toHaveCount(1);
  await isUnderTheFrame(page);
  expect(await wereHere()).toEqual([true, true, false]);
  // The menu acts on the block it is under: Delete takes the copy, and the two that were there stay.
  await menu(page).getByRole("button", { name: "Delete" }).click();
  await expect(headings(page)).toHaveCount(2);
  expect(await wereHere()).toEqual([true, true]);

  // Moved by the menu's arrow, the menu goes with the block.
  await lastTitle(page).click();
  await menu(page).getByRole("button", { name: "Move up" }).click();
  await expect(blocks(page).nth(2).locator(".editor-frame")).toHaveCount(1);
  await isUnderTheFrame(page);
  await menu(page).getByRole("button", { name: "Move down" }).click();
  await expect(blocks(page).nth(3).locator(".editor-frame")).toHaveCount(1);
  await isUnderTheFrame(page);

  // Deleted with the caret in it, then brought back: the field typed in is gone, and the menu with it. Before, the
  // menu came back in the window's top corner, under nothing.
  await lastTitle(page).click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Block tools");
  // The caret is in the field: that field is what the editor held on to once it had left the page.
  await expect(lastTitle(page)).toBeFocused();
  // The delete gets a step of its own: sooner than a quarter second after the move, the two would share one.
  await page.waitForTimeout(400);
  await menu(page).getByRole("button", { name: "Delete" }).click();
  await expect(headings(page)).toHaveCount(1);
  // Puck writes a step into Undo a quarter second after the change. An Undo pressed sooner goes back from the step
  // before, which no hand is quick enough to do.
  await page.waitForTimeout(400);
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(headings(page)).toHaveCount(2);
  await expect(menu(page)).toHaveCount(0);
  // Chosen again, it has its menu under it.
  await lastTitle(page).click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Block tools");
  await isUnderTheFrame(page);

  // A window too short to show the whole page: a block moved past the image's tall slot lands under the window's
  // edge. The page goes to it, so the block and its menu are in view.
  await fold(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await headings(page).first().locator("[contenteditable]").last().click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Block tools");
  await menu(page).getByRole("button", { name: "Move down" }).click();
  await expect(blocks(page).nth(2).locator(".editor-frame")).toHaveCount(1);
  await expect
    .poll(async () => {
      const bar = await menu(page).boundingBox();
      const box = await frame(page).boundingBox();
      if (!bar || !box) return "no menu or no frame";
      // The frame's line is drawn just outside its block: the block is in view to the pixel, the line a hair past it.
      return box.y >= -4 && box.y + box.height <= 804 && bar.y >= 0 && bar.y + bar.height <= 800 ? "in view" : `menu ${Math.round(bar.y)} to ${Math.round(bar.y + bar.height)}, frame ${Math.round(box.y)} to ${Math.round(box.y + box.height)}`;
    })
    .toBe("in view");

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
