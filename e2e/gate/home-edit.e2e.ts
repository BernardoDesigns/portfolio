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

  // Typed in place and saved on Enter, into the draft: the bar comes up with Publish, and the site keeps its words.
  const field = page.getByRole("textbox", { name: "Home sentence" });
  await field.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("  I make  hard things feel calm, then ship them. ");
  await page.keyboard.press("Enter");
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
  await page.keyboard.press("Enter");
  await ready();
  expect((await kept.boundingBox())!.height).toBeGreaterThan(10);
  await kept.click();
  await expect(kept).toBeFocused();
  await page.keyboard.press("Escape");
  await pageTools(page);
  // The Page menu is a case study's, with the two items every page has, and home's own: the password for locked studies and the whole site's lock.
  await chip.getByRole("button", { name: "Page" }).click();
  await expect(chip.getByRole("menuitem")).toHaveText(["Password for locked studies…", "Lock whole site…", /^Exit edit mode/, "Discard draft…"]);
  await chip.getByRole("menuitem", { name: "Discard draft…" }).click();
  await chip.getByRole("button", { name: "Discard draft" }).click();
  await expect(page.getByRole("textbox", { name: "Home sentence" })).toHaveText("I make hard things feel calm, then ship them.", { timeout: 10_000 });
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live");
  expect(site().sentence).toBe("I make hard things feel calm, then ship them.");

  // Left for the next run as it began: no lines kept, so the page shows its own four.
  const rest = site();
  delete rest.lines;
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
