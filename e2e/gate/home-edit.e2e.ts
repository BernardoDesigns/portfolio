import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { drafted, homeTurn, pageTools, pastSheet } from "./chrome";
import { PUBLISH_ROOT, TEST_PASSWORD } from "./playwright.config";

/** /edit is the home page in edit mode: the same page at rest, the sentence typed in place, the index's rows to edit. Edits save into the home draft; Publish puts them on the site. */
test.use({ viewport: { width: 1280, height: 800 } });

// The lock's tests edit home too (lock.e2e.ts): one at a time. The wait for a turn is part of the test's time.
let giveBack = () => {};
test.beforeEach(async () => {
  test.setTimeout(180_000);
  giveBack = await homeTurn();
});
test.afterEach(() => giveBack());

test("home in edit mode: edits save as a draft, Publish puts them on the site, Discard drops them, the rows open their editors", async ({ page }) => {
  // A sentence to start from, as site.json keeps one. The rest of the file is kept by every publish.
  const file = path.join(PUBLISH_ROOT, "site.json");
  const start = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { schemaVersion: 1, reel: [] };
  delete start.bio;
  delete start.bioPlacement;
  fs.writeFileSync(file, JSON.stringify({ ...start, sentence: "A first line." }, null, 2));
  const site = () => JSON.parse(fs.readFileSync(file, "utf8"));
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);

  // The real home, at rest: the name, the sentence, the index with its New case study row.
  await expect(page.locator(".home-mast")).toHaveText(/Bernardo\s+Garcia/i);
  await expect(page.locator(".home[data-editing]")).toBeVisible();
  await expect(page.getByRole("button", { name: "+ New case study" })).toBeVisible();

  // Nothing drafted: the bar is folded to its dot, which says Live.
  const chip = page.locator(".editor-chip-wrap");
  const publish = chip.getByRole("button", { name: "Publish" });
  const ready = () => drafted(page);
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live");
  await expect(publish).toHaveCount(0);

  // The bio is typed like a case study's text block (Bernardo, Dec 28, 2026): a click opens it with the text menu
  // under it, the dot parked at the menu's head, and corner points to set its columns. Its place is fixed and there is
  // one of it, so no handle, no arrows, nothing to copy or delete.
  const field = page.getByRole("textbox", { name: "Home sentence" });
  const tools = page.locator(".editor-pointer:not([data-folded]) .editor-bar");
  await field.click();
  await expect(tools).toHaveAttribute("aria-label", "Text tools");
  expect(await tools.getByRole("button").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label") ?? b.textContent))).toEqual(["H2", "H3", "Bold", "Italic", "Underline", "Link", "Emoji", "List", "Quote", "Clear"]);
  await expect(page.locator(".editor-pointer .editor-parked")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-edit-parked", "");
  await expect(page.locator(".home-sentence .editor-point")).toHaveCount(4);
  await expect(page.locator(".home-sentence .editor-handle")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("I make hard things feel calm, then ship them.");
  // A word made bold from the menu, the caret kept in the words.
  await page.keyboard.press("ControlOrMeta+A");
  await tools.getByRole("button", { name: "Bold" }).click();
  await expect(field.locator("strong")).toHaveText("I make hard things feel calm, then ship them.");
  await expect(field).toBeFocused();
  // The right bottom point, dragged right, widens it seam by seam; the frame and the menu stay while it is held.
  const before = (await field.boundingBox())!.width;
  const point = (await page.locator('.home-sentence .editor-point[data-corner="br"]').boundingBox())!;
  await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2);
  await page.mouse.down();
  await page.mouse.move(point.x + 320, point.y + point.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator(".home-sentence .editor-block")).toHaveAttribute("data-span", "true");
  expect((await field.boundingBox())!.width).toBeGreaterThan(before + 100);
  await expect(page.locator(".home-sentence .editor-point")).toHaveCount(4);
  // A press on the ground lets it go: saved into the draft, the frame and the menu gone, the dot back on the mouse.
  await page.locator(".home-mast").click({ position: { x: 2, y: 2 } });
  await expect(page.locator(".home-sentence .editor-frame")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-edit-parked");
  await expect(page.locator(".pointer-dot")).toBeVisible();
  // And a press beside it, on its own line: the frame hugs the bio, and the row's empty stretch to its right is
  // outside it (Bernardo, Dec 28, 2026: that press did not let it go).
  await field.click();
  await expect(page.locator(".home-sentence .editor-frame")).toHaveCount(1);
  const open = (await page.locator(".home-sentence .editor-block").boundingBox())!;
  expect(open.x + open.width).toBeLessThan(1180);
  await page.mouse.click(1230, open.y + open.height / 2);
  await expect(page.locator(".home-sentence .editor-frame")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-edit-parked");
  // So does the keyboard: opened again, the focus moved on to the page (as Tab does) lets it go.
  await field.click();
  await expect(page.locator(".home-sentence .editor-frame")).toHaveCount(1);
  await page.getByRole("button", { name: "+ New case study" }).focus();
  await expect(page.locator(".home-sentence .editor-frame")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-edit-parked");
  await ready();
  await expect(chip.locator(".editor-chip-words")).toHaveText("Saved · draft");
  expect(site().sentence).toBe("A first line.");
  // Something to publish doesn't raise the bar: the pink dot says so. Opened from the dot, a press anywhere else folds it.
  await expect(publish).toHaveCount(0);
  await pageTools(page);
  await page.locator(".home-mast").click({ position: { x: 2, y: 2 } });
  await expect(publish).toHaveCount(0);
  await ready();

  // Esc puts the field's words back and saves nothing.
  await field.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Not this");
  await page.keyboard.press("Escape");
  await expect(field).toHaveText("I make hard things feel calm, then ship them.");

  // A reload reads the draft, and the bar still offers Publish.
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Home sentence" })).toHaveText("I make hard things feel calm, then ship them.");
  await ready();

  // The edit dot is the mouse all over home in edit mode, and makes way inside a field that has focus.
  const dot = page.locator(".pointer-dot");
  await page.getByRole("textbox", { name: "Home sentence" }).hover();
  await expect(page.locator("html")).toHaveAttribute("data-edit-canvas", "");
  await expect(dot).toBeVisible();
  // The dot is the mouse over what can't be edited too (Bernardo, Dec 28, 2026), and never two pointers there. Over the
  // GitHub strip it is the public page's small plain dot, with no pencil; over the big name it is the edit dot again.
  for (const [fixed, plain] of [[page.locator(".facade .facade-week[data-late] i").first(), true], [page.locator(".facade-caption"), true], [page.locator(".home-mast"), false]] as const) {
    await fixed.scrollIntoViewIfNeeded();
    await page.mouse.move(...(await fixed.boundingBox().then((box) => [box!.x + box!.width / 2, box!.y + box!.height / 2] as const)));
    await expect(dot).toBeVisible();
    if (plain) {
      await expect(dot).toHaveAttribute("data-plain", "");
      await expect(dot).toHaveCSS("width", "14px");
      await expect(dot.locator("svg")).toBeHidden();
    } else await expect(dot).not.toHaveAttribute("data-plain");
    const cursor = await page.evaluate(() => [...document.querySelectorAll(":hover")].map((el) => getComputedStyle(el).cursor));
    expect(cursor.at(-1)).toBe("none");
  }
  // Over a link a click would follow, the dot makes way for the real pointer: the same rule on every edit page.
  const follows = page.locator('a[href]:not(.editor-block *, [contenteditable] *)').first();
  await follows.scrollIntoViewIfNeeded();
  await page.mouse.move(...(await follows.boundingBox().then((box) => [box!.x + box!.width / 2, box!.y + box!.height / 2] as const)));
  await expect(dot).toBeHidden();
  await page.mouse.move(640, 300);
  await page.mouse.move(660, 320);

  // The story's lines are typed in place too, into the same draft.
  const line = page.getByRole("textbox", { name: "Story line 2" });
  await expect(line).toHaveText("Sketch it");
  await line.click();
  await page.mouse.move(...(await line.boundingBox().then((box) => [box!.x + 20, box!.y + box!.height / 2] as const)));
  await expect(dot).toBeHidden();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Draw  it");
  await page.keyboard.press("Enter");
  await ready();
  expect(site().lines).toBeUndefined();

  // Publish: both edits reach site.json together, the rest of it kept, and the bar folds back to Live.
  await pageTools(page);
  await publish.click();
  await expect.poll(() => site().sentence, { timeout: 10_000 }).toBe("I make hard things feel calm, then ship them.");
  expect(site().lines).toEqual(["Understand it", "Draw it", "Build it", "Ship it"]);
  // The bio's formatting and its columns land with it; the sentence is its plain words.
  expect(JSON.stringify(site().bio)).toContain('"type":"bold"');
  expect(site().bioPlacement.start).toBe(1);
  expect(site().bioPlacement.span).toBeGreaterThan(2);
  if (start.order) expect(site().order).toEqual(start.order);
  await expect(publish).toHaveCount(0, { timeout: 10_000 });
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Story line 2" })).toHaveText("Draw it");

  // Emptied, the sentence keeps its line and its stand-in, and can be clicked again. Then Discard drops the draft:
  // the page loads as the site has it.
  const kept = page.getByRole("textbox", { name: "Home sentence" });
  await kept.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await page.locator(".home-mast").click({ position: { x: 2, y: 2 } });
  await ready();
  expect((await kept.boundingBox())!.height).toBeGreaterThan(10);
  await kept.click();
  await expect(kept).toBeFocused();
  await page.keyboard.press("Escape");
  await pageTools(page);
  // The Page menu is a case study's, with the two items every page has, and home's own: the password for locked studies and the whole site's lock.
  await chip.getByRole("button", { name: "Page" }).click();
  await expect(chip.getByRole("menuitem")).toHaveText(["Set password for hidden pages…", "Lock whole site…", /^Exit edit mode/, "Discard draft…"]);
  await chip.getByRole("menuitem", { name: "Discard draft…" }).click();
  await chip.getByRole("button", { name: "Discard draft" }).click();
  await expect(page.getByRole("textbox", { name: "Home sentence" })).toHaveText("I make hard things feel calm, then ship them.", { timeout: 10_000 });
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live");
  expect(site().sentence).toBe("I make hard things feel calm, then ship them.");

  // Left for the next run as it began: no lines kept, so the page shows its own four.
  const rest = site();
  delete rest.lines;
  delete rest.bio;
  delete rest.bioPlacement;
  fs.writeFileSync(file, JSON.stringify({ ...rest, sentence: "A first line." }, null, 2));

  // Two ways out to the public home, still signed in: Exit edit mode in the Page menu, and the edit key.
  await pageTools(page);
  await chip.getByRole("button", { name: "Page" }).click();
  await chip.getByRole("menuitem", { name: /^Exit edit mode/ }).click();
  await expect(page).toHaveURL("/", { timeout: 10_000 });
  await page.goto("/edit");
  await expect(page.getByRole("textbox", { name: "Home sentence" })).toBeVisible({ timeout: 10_000 });
  await page.getByRole("textbox", { name: "Home sentence" }).click();
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL("/", { timeout: 10_000 });
  await page.goto("/edit");
  await expect(page.getByRole("textbox", { name: "Home sentence" })).toBeVisible({ timeout: 10_000 });

  // A row opens its study's editor.
  const row = page.locator('.home a[href^="/edit/work/sample-field-notes"]').first();
  await row.click();
  await expect(page).toHaveURL("/edit/work/sample-field-notes", { timeout: 10_000 });
});

// Bernardo, Jan 1, 2027: "I want the preview window to also show when you hover an index row when in edit mode".
test("a mouse resting on a row in edit mode opens the public home's preview window, which steps aside off the row's link", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);

  const rows = page.locator(".index-edit-list .index-row");
  const preview = page.locator(".home-preview");
  const pill = page.locator(".row-dot .home-dot");
  const onto = async (at: number) => {
    const box = (await rows.nth(at).boundingBox())!;
    await page.mouse.move(box.x + 300, box.y + box.height / 2, { steps: 4 });
  };
  const titleOf = async (at: number) => ((await rows.nth(at).locator(".index-title").textContent()) ?? "").trim();
  await rows.first().scrollIntoViewIfNeeded();

  // On a row's link: the pill, then after the pause the window, with that study's own title.
  await onto(1);
  await expect(pill).toHaveAttribute("data-over", "row");
  await expect(pill.locator(".home-dot-open:not([data-way])")).toHaveText("Click to open");
  await expect(preview).toHaveAttribute("data-open", "on");
  await expect(preview.locator(".home-preview-title")).toHaveText(await titleOf(1));
  await expect(preview.locator(".home-preview-summary")).not.toBeEmpty();
  await expect(rows.nth(1)).toHaveCSS("cursor", "none");

  // To the next row, over the slab between them: the words swap and the window never shuts.
  const shut = await preview.evaluateHandle((el) => {
    const seen = { shut: false };
    new MutationObserver(() => (seen.shut ||= (el as HTMLElement).dataset.open !== "on")).observe(el, { attributes: true, attributeFilter: ["data-open"] });
    return seen;
  });
  await onto(2);
  await expect(preview.locator(".home-preview-title")).toHaveText(await titleOf(2));
  expect(await shut.evaluate((seen) => seen.shut)).toBe(false);

  // Over the move handle and the three dots the pill and the window are gone, and the pointer is the editor's own.
  for (const control of [page.locator(".index-edit-grip").nth(2), page.locator(".index-edit-more").nth(2)]) {
    await onto(2);
    await expect(preview).toHaveAttribute("data-open", "on");
    const box = (await control.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    await expect(preview).not.toHaveAttribute("data-row", "on");
    await expect(pill).not.toHaveAttribute("data-shown", "");
    await expect(page.locator("html")).not.toHaveClass(/dot-cursor/);
  }

  // A row carried by its handle passes over the other rows' links with nothing shown.
  const grip = (await page.locator(".index-edit-grip").nth(2).boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 + 6, { steps: 3 });
  await expect(page.locator(".index-edit-row[data-carried]")).toHaveCount(1);
  await expect(preview).not.toHaveAttribute("data-row", "on");
  // Let go where it began: nothing moved, nothing to save.
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2, { steps: 3 });
  await page.mouse.up();

  // The keyboard: with the mouse at rest off the list, Tab onto a row's link seats the pill and the window on that
  // row, and they are still there once the row's own fill has finished moving and the key is up.
  await page.mouse.move(640, 40, { steps: 3 });
  await expect(preview).not.toHaveAttribute("data-row", "on");
  await page.locator(".index-edit-grip").first().focus();
  await page.keyboard.press("Tab");
  await expect(rows.first()).toBeFocused();
  await expect(preview).toHaveAttribute("data-open", "on");
  await expect(preview.locator(".home-preview-title")).toHaveText(await titleOf(0));
  await rows.first().evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((moving) => moving.finished.catch(() => null))));
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(preview).toHaveAttribute("data-open", "on");
  await expect(pill).toHaveAttribute("data-shown", "");

  // A click on the row still opens its study's editor, and the window goes with the press.
  await onto(1);
  await expect(preview).toHaveAttribute("data-open", "on");
  const href = await rows.nth(1).getAttribute("href");
  await page.mouse.down();
  await page.mouse.up();
  await expect(preview).not.toHaveAttribute("data-row", "on");
  await expect(page).toHaveURL(href!, { timeout: 15_000 });
});
