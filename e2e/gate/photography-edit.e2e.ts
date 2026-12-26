import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { drafted, pageTools, pastSheet } from "./chrome";
import { PUBLISH_ROOT, TEST_PASSWORD } from "./playwright.config";

/** /edit/photography is the photography page in edit mode (docs/specs/same-edit-mode.md): the same bar and Page menu as home and a case study. */
test.use({ viewport: { width: 1280, height: 800 } });

test("photography in edit mode: the key opens it, heading, sentence and photo columns save to its own draft, Publish lands them, and both ways out return to the page", async ({ page }) => {
  const file = path.join(PUBLISH_ROOT, "site.json");
  const site = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { schemaVersion: 1, reel: [] });
  // Only this page's key is taken out, from the file as it is now: home's e2e writes the same file from another worker.
  const unset = () => {
    const now = site();
    delete now.photography;
    fs.writeFileSync(file, JSON.stringify(now, null, 2));
  };
  unset();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);

  // The edit key on the public page opens that page's own editor, not home's.
  await page.goto("/photography");
  await expect(page.locator("html")).toHaveAttribute("data-edit-key", "on");
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL("/edit/photography", { timeout: 10_000 });

  // The page as it shipped, nothing drafted: the bar is folded to its dot, which says Live.
  const chip = page.locator(".editor-chip-wrap");
  const heading = page.getByRole("textbox", { name: "Photography heading" });
  const sentence = page.getByRole("textbox", { name: "Photography sentence" });
  await expect(heading).toHaveText("Photography");
  await expect(sentence).toHaveText("I notice things.");
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live");
  // In edit mode a photo is no link.
  await expect(page.locator(".photos a")).toHaveCount(0);

  // The edit dot wears the pointer here as on every edit page, only over what a click would edit (the heading, the
  // sentence, the photo block), and makes way over a link a click would follow.
  const dot = page.locator(".pointer-dot");
  for (const edited of [heading, sentence, page.locator(".photo-block > .editor-block > .editor-pick + *")]) {
    await edited.scrollIntoViewIfNeeded();
    await edited.hover();
    await expect(dot).toBeVisible();
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  const follows = page.locator('a[href]:not(.editor-block *, [contenteditable] *)').first();
  await page.mouse.move(...(await follows.boundingBox().then((box) => [box!.x + box!.width / 2, box!.y + box!.height / 2] as const)));
  await expect(dot).toBeHidden();

  // Heading and sentence, typed in place, save into the draft; the site keeps nothing yet.
  await heading.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("On  film");
  await page.keyboard.press("Enter");
  await drafted(page);
  await sentence.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Mostly streets.");
  await page.keyboard.press("Enter");
  await drafted(page);
  expect(site().photography).toBeUndefined();

  // The photo block: a click selects it, and its right edge steps in a column at a time, on the grid.
  const photos = page.locator(".photos");
  const width = async () => (await photos.boundingBox())!.width;
  const column = (await width()) / 8;
  await photos.click({ position: { x: 40, y: 40 } });
  await expect(page.locator(".editor-frame")).toBeVisible();
  const edge = page.getByRole("button", { name: "Resize right edge" }).first();
  await edge.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => Math.round((await width()) / column)).toBe(6);
  await drafted(page);
  // A press outside lets go of the photos.
  await page.locator(".photography header").click({ position: { x: 2, y: 2 } });
  await expect(page.locator(".editor-frame")).toHaveCount(0);

  // A reload reads the draft. The bar has Page and Publish alone, and the menu its two items.
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Photography heading" })).toHaveText("On film");
  const tools = await pageTools(page);
  await expect(tools.getByRole("button")).toHaveText(["Page", "Publish"]);
  await chip.getByRole("button", { name: "Page" }).click();
  await expect(chip.getByRole("menuitem")).toHaveText([/^Exit edit mode/, "Discard draft…"]);
  await page.keyboard.press("Escape");

  // Publish lands the three together under site.json's photography, the rest of the file kept.
  await chip.getByRole("button", { name: "Publish" }).click();
  await expect.poll(() => site().photography, { timeout: 10_000 }).toEqual({ heading: "On film", sentence: "Mostly streets.", placement: { start: 3, span: 6 } });
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live", { timeout: 10_000 });

  // Left as it began for the next run.
  unset();

  // Two ways out, both back to the page this one edits.
  await pageTools(page);
  await chip.getByRole("button", { name: "Page" }).click();
  await chip.getByRole("menuitem", { name: /^Exit edit mode/ }).click();
  await expect(page).toHaveURL("/photography", { timeout: 10_000 });
  await page.goto("/edit/photography");
  await page.getByRole("textbox", { name: "Photography sentence" }).click();
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL("/photography", { timeout: 10_000 });
});
