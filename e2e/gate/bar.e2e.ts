import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { LINE_END, LINE_START, TEXT_END, fold, menu, pageTools, pastSheet } from "./chrome";

// Not a slug the other files edit, and nothing here publishes: it only leaves a draft in the test drafts folder.
const SLUG = "sample-field-notes";

// The film the site kit owes: the menu opening on text, folding, and the page tools, recorded on every run.
test.use({ video: { mode: "on", size: { width: 1280, height: 800 } }, viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");

test("pointer menu: folded → text tools with the field's marks → a press on the ground folds it → block tools → undo, redo, devices", async ({ page }) => {
  await page.goto(`/edit/sign-in?next=%2Fedit%2Fwork%2F${SLUG}`);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await pastSheet(page);
  await expect(canvas(page).locator("body")).not.toBeEmpty({ timeout: 20_000 });

  // Nothing selected, and nothing of Puck's own chrome: no header, no sidebars, no per-block action bar.
  await expect(menu(page)).toHaveCount(0);
  await expect(page.locator("header").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Toggle left sidebar" })).toHaveCount(0);
  await expect((await pageTools(page)).getByRole("button", { name: "Undo" })).toHaveAttribute("aria-disabled", "true");
  await page.waitForTimeout(600);

  // A caret in rich text: text mode with the schema's marks, pressed state from the editor.
  const summary = canvas(page).locator(".ProseMirror[contenteditable=true]").first();
  await summary.click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Text tools");
  // While text is typed in the dot is parked in its menu (Dec 28, 2026): the page is marked, and the dot is on the
  // mouse nowhere, over the title or over the field. (This step used to expect the dot over the title, and passed only
  // when it looked before the mark had landed.)
  await expect(canvas(page).locator("html")).toHaveAttribute("data-edit-parked", "");
  const title = (await canvas(page).locator("header h1").boundingBox())!;
  await page.mouse.move(title.x + 20, title.y + 20);
  await expect(page.locator(".pointer-dot")).toBeHidden();
  const typed = (await summary.boundingBox())!;
  await page.mouse.move(typed.x + 20, typed.y + typed.height / 2);
  await expect(page.locator(".pointer-dot")).toBeHidden();
  for (const mark of ["H2", "H3", "Bold", "Italic", "Underline", "Link", "List", "Quote", "Clear"]) {
    await expect(bar(page).getByRole("button", { name: mark })).toBeVisible();
  }
  await page.keyboard.press(`Shift+${LINE_END}`);
  await page.waitForTimeout(400);
  await bar(page).getByRole("button", { name: "Bold" }).click();
  await expect(bar(page).getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
  await expect(summary.locator("strong")).toHaveCount(1);
  await page.waitForTimeout(600);

  // Link: the address is asked in the bar's one layer, and only safe addresses are taken.
  await bar(page).getByRole("button", { name: "Link" }).click();
  const address = page.getByLabel("Link address");
  await address.fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Set link" }).click();
  await expect(page.locator(".editor-layer").getByRole("alert")).toHaveText("Use an http or https address, a mailto: address, or a path on this site.");
  await address.fill("/work");
  await page.getByRole("button", { name: "Set link" }).click();
  await expect(summary.locator('a[href="/work"]')).toHaveCount(1);
  await expect(bar(page).getByRole("button", { name: "Link" })).toHaveAttribute("aria-pressed", "true");
  // In a link, Link opens its address, to edit or remove.
  await bar(page).getByRole("button", { name: "Link" }).click();
  await expect(address).toHaveValue("/work");
  await page.getByRole("button", { name: "Remove link" }).click();
  await expect(summary.locator("a")).toHaveCount(0);
  // With nothing selected, the address goes in as its own linked text.
  await summary.click();
  await page.keyboard.press(LINE_END);
  await bar(page).getByRole("button", { name: "Link" }).click();
  await address.fill("mailto:hi@example.com");
  await page.getByRole("button", { name: "Set link" }).click();
  await expect(summary.locator('a[href="mailto:hi@example.com"]')).toHaveText("mailto:hi@example.com");
  // By keyboard: focus moving from the field into the bar keeps text mode, and a mark applies with Enter.
  await summary.click();
  await page.keyboard.press(LINE_START);
  await page.keyboard.press(`Shift+${LINE_END}`);
  // The editor reads the selection a task after the keys: wait for it, then two frames, before focus leaves the field.
  await expect.poll(() => summary.evaluate((el) => el.ownerDocument.getSelection()?.toString().length ?? 0)).toBeGreaterThan(0);
  await summary.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))));
  const italic = bar(page).getByRole("button", { name: "Italic" });
  await italic.focus();
  await expect(bar(page)).toHaveAttribute("aria-label", "Text tools");
  await expect(italic).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(summary.locator("em")).not.toHaveCount(0);
  await expect(bar(page).getByRole("button", { name: "Italic" })).toHaveAttribute("aria-pressed", "true");
  // Underline (Bernardo, Dec 29, 2026): the same selection takes it, and the tool reads pressed.
  await bar(page).getByRole("button", { name: "Underline" }).click();
  await expect(summary.locator("u")).not.toHaveCount(0);
  await expect(bar(page).getByRole("button", { name: "Underline" })).toHaveAttribute("aria-pressed", "true");
  // Esc in the field leaves text mode: the text tools go (its block's tools take over, or the menu folds).
  await summary.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Text tools" })).toHaveCount(0);

  // A plain inline field in the hero (the title) has no marks, and the hero's layout is fixed: it is typed in with no tools.
  await canvas(page).locator("header h1 [contenteditable]").click();
  await expect(menu(page)).toHaveCount(0);
  // One click is a live caret: what's typed lands in the field.
  await page.keyboard.press(TEXT_END);
  await page.keyboard.type("!");
  await expect(canvas(page).locator("header h1")).toContainText("!");
  await page.waitForTimeout(400);

  // A press outside every element folds the menu, and the edits are undoable.
  await fold(page);
  await page.waitForTimeout(600);

  // Block mode: duplicate, then undo and redo it through Puck's history.
  const blocks = canvas(page).locator("[data-puck-dropzone] .editor-block");
  const before = await blocks.count();
  await blocks.nth(1).click({ position: { x: 5, y: 5 } });
  await expect(bar(page)).toHaveAttribute("aria-label", /^(Block|Image) tools$/);
  // A real press in the strip between two blocks, off its "+" and clear of the menu, folds it: ground, though it lies inside a block's
  // wrapper. From a field being typed in too: the caret is let go with the menu.
  const gap = async () => {
    const above = (await blocks.nth(0).boundingBox())!;
    await page.mouse.click(above.x + above.width - 12, above.y + above.height + 12);
    await expect(menu(page)).toHaveCount(0);
  };
  await gap();
  await canvas(page).locator("[data-puck-dropzone] .ProseMirror[contenteditable=true]").first().click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Text tools");
  await gap();
  // A press on a video's running player reaches its block, not Vimeo's window.
  await blocks.nth(1).click({ position: { x: 5, y: 5 } });
  await expect(bar(page)).toHaveAttribute("aria-label", /^(Block|Image) tools$/);
  await bar(page).getByRole("button", { name: "Duplicate" }).click();
  await expect(blocks).toHaveCount(before + 1);
  // A click that lands on the canvas's ground, on no block, folds it too.
  await canvas(page).locator("main").dispatchEvent("click");
  await expect(menu(page)).toHaveCount(0);
  // Puck records a history step 250ms after the change. An Undo inside that window undoes the step before, and the late
  // record then lands on top and wipes Redo: that was this test's flake (1 in 4). Wait the step out, as a person does.
  await page.waitForTimeout(400);
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(blocks).toHaveCount(before);
  // Each history step leaves nothing selected and the page tools up, so the next press finds Undo where it was.
  await (await pageTools(page)).getByRole("button", { name: "Redo" }).click();
  await expect(blocks).toHaveCount(before + 1);
  await expect(menu(page)).toHaveCount(0);
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(blocks).toHaveCount(before);

  // Devices set Puck's viewport: the canvas narrows to a phone and back.
  await (await pageTools(page)).getByRole("button", { name: "Phone preview" }).click();
  await expect.poll(() => page.locator("iframe").evaluate((f) => Math.round(f.getBoundingClientRect().width))).toBe(375);
  await page.waitForTimeout(600);
  await (await pageTools(page)).getByRole("button", { name: "Desktop preview" }).click();
  await expect.poll(() => page.locator("iframe").evaluate((f) => Math.round(f.getBoundingClientRect().width))).toBe(1280);
  await page.waitForTimeout(600);
});
