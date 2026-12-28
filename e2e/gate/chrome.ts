import fs from "node:fs";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Home has one draft, and files run side by side: a test that edits home takes its turn here, so another's Publish or
 * Discard never lands in the middle of it. A folder in the run's own publish root is the turn: making one either works
 * or doesn't, whoever asks. Call what it answers with to give the turn back.
 */
export async function homeTurn(): Promise<() => void> {
  const turn = path.join(process.env.E2E_PUBLISH_ROOT!, ".home-turn");
  for (;;) {
    try {
      fs.mkdirSync(turn);
      return () => fs.rmSync(turn, { recursive: true, force: true });
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

/**
 * A study's Publish takes home's waiting changes along (Bernardo, Dec 28, 2026), so a file whose tests publish a study
 * takes home's turn for each test: another file's home draft is never published from here, and this file's Publish
 * button never reads "Publish with home" because of it.
 */
export function publishesStudies(test: { beforeEach: (run: () => Promise<void>) => void; afterEach: (run: () => void) => void; setTimeout: (ms: number) => void }) {
  let giveBack = () => {};
  test.beforeEach(async () => {
    test.setTimeout(240_000);
    giveBack = await homeTurn();
  });
  test.afterEach(() => giveBack());
}

/** The open pointer menu's pill. Its aria-label names its tools: "Text tools", "Image tools" or "Block tools". Folded, there is none. */
export const menu = (page: Page) => page.locator(".editor-pointer:not([data-folded]) .editor-bar");
/** The status chip at the bottom right, with whatever hangs above it: the page tools, the page menu, a message. */
export const chip = (page: Page) => page.locator(".editor-chip-wrap");
/** The save status, in the chip's own words. */
export const status = (page: Page) => page.locator(".editor-chip-words");

/** Something to publish: the dot is pink, whether the page tools are up or folded to it. */
export const drafted = (page: Page) => expect(chip(page).locator(".editor-chip .editor-dot")).toHaveAttribute("data-shape", "ready", { timeout: 10_000 });

/** The page tools (previews, undo, redo, Page, Publish), opened from the chip if they aren't up. */
export async function pageTools(page: Page): Promise<Locator> {
  const tools = chip(page).getByRole("group", { name: "Page tools" });
  // Asked again until it holds: on a page still waking up, the first press can land before the chip listens.
  await expect(async () => {
    if (!(await tools.isVisible())) await chip(page).locator(".editor-chip > button").click();
    await expect(tools).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  return tools;
}

/** Lets go of whatever is selected, as a press on the page outside every element does: the menu folds, edits are kept. */
export async function fold(page: Page) {
  // Asked again until it holds: a menu still on its way up when this is called (it opens a frame after the click that
  // selects) would otherwise be missed by one look and then fail the check.
  await expect(async () => {
    if (await menu(page).count()) await page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    await expect(menu(page)).toHaveCount(0, { timeout: 500 });
  }).toPass({ timeout: 5000 });
  await settle(page);
}

/**
 * Two frames on the host page. Closing a layer hands focus back a frame later (lib/puck/chrome.tsx), and only a key or a
 * press cancels that. A test's focus() is neither, so without this the late return can take the focus it just set and
 * its Enter lands on the bar.
 */
export const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

/**
 * Caret keys that mean the same on every computer. On a Mac, End and Home scroll the page and
 * Cmd+End does nothing, so a test that pressed them typed in the middle of a word.
 */
const MAC = process.platform === "darwin";
export const LINE_END = MAC ? "Meta+ArrowRight" : "End";
export const LINE_START = MAC ? "Meta+ArrowLeft" : "Home";
export const TEXT_END = MAC ? "Meta+ArrowDown" : "Control+End";

/** The row menu, open: fixed to the screen, over the page. */
export const rowMenu = (page: Page) => page.locator(".index-edit-menu[data-open]");

/** Opens an index row's more menu (the dots at its end) and presses the line with that name. */
export async function rowPick(page: Page, row: Locator, name: string | RegExp) {
  await row.locator(".index-edit-more").click();
  await rowMenu(page).getByRole("menuitem", { name }).click();
}

/**
 * After sign-in the draft sheet comes down over the editor and stays 3 seconds (draft-sheet.e2e.ts walks that). Every
 * other test takes it away as soon as it shows, note and all, so the gate doesn't wait 3 seconds a sign-in.
 */
export async function pastSheet(page: Page) {
  await page.locator(".draft-sheet").waitFor({ timeout: 10_000 });
  await page.evaluate(() => {
    sessionStorage.removeItem("draft-sheet");
    document.querySelector(".draft-sheet")?.remove();
  });
}
