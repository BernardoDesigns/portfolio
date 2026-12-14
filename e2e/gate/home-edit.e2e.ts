import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { PUBLISH_ROOT, TEST_PASSWORD } from "./playwright.config";

/** /edit is the home page in edit mode: the same page at rest, the sentence typed in place, the index's rows to edit. */
test.use({ viewport: { width: 1280, height: 800 } });

test("home in edit mode: the sentence saves in place, Esc puts it back, the rows open their editors", async ({ page }) => {
  // A sentence to start from, as site.json keeps one. The rest of the file is kept by every save.
  const file = path.join(PUBLISH_ROOT, "site.json");
  const start = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { schemaVersion: 1, reel: [] };
  fs.writeFileSync(file, JSON.stringify({ ...start, sentence: "A first line." }, null, 2));
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });

  // The real home, at rest: the name, the sentence, the index with its New case study row.
  await expect(page.locator(".home-mast")).toHaveText(/Bernardo\s+Garcia/i);
  await expect(page.locator(".home[data-editing]")).toBeVisible();
  await expect(page.getByRole("button", { name: "+ New case study" })).toBeVisible();

  // Typed in place and saved on Enter, as one write to site.json, the rest of it kept.
  const site = () => JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "site.json"), "utf8"));
  const before = fs.existsSync(path.join(PUBLISH_ROOT, "site.json")) ? site() : null;
  const field = page.getByRole("textbox", { name: "Home sentence" });
  await field.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("  I make  hard things feel calm, then ship them. ");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-sentence-status]")).toHaveText("Saved. On the site in a minute or two.", { timeout: 10_000 });
  expect(site().sentence).toBe("I make hard things feel calm, then ship them.");
  if (before?.order) expect(site().order).toEqual(before.order);

  // Esc puts the saved words back and writes nothing.
  await field.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Not this");
  await page.keyboard.press("Escape");
  await expect(field).toHaveText("I make hard things feel calm, then ship them.");
  expect(site().sentence).toBe("I make hard things feel calm, then ship them.");

  // A reload reads it from storage.
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Home sentence" })).toHaveText("I make hard things feel calm, then ship them.");

  // Emptied, the field keeps its line and its stand-in, and can be clicked again.
  const kept = page.getByRole("textbox", { name: "Home sentence" });
  await kept.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-sentence-status]")).toHaveText("Saved. On the site in a minute or two.");
  expect(site().sentence).toBe("");
  expect((await kept.boundingBox())!.height).toBeGreaterThan(10);
  await kept.click();
  await expect(kept).toBeFocused();
  await page.keyboard.type("A first line.");
  await page.keyboard.press("Enter");
  await expect.poll(() => site().sentence).toBe("A first line.");

  // The edit dot wears the pointer on home in edit mode, and makes way inside a field that has focus.
  const dot = page.locator(".pointer-dot");
  await page.mouse.move(640, 300);
  await page.mouse.move(660, 320);
  await expect(page.locator("html")).toHaveAttribute("data-edit-canvas", "");
  await expect(dot).toBeVisible();

  // The story's lines are typed in place too: one write to site.json, the sentence kept.
  const line = page.getByRole("textbox", { name: "Story line 2" });
  await expect(line).toHaveText("Sketch it");
  await line.click();
  await page.mouse.move(...(await line.boundingBox().then((box) => [box!.x + 20, box!.y + box!.height / 2] as const)));
  await expect(dot).toBeHidden();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Draw  it");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-lines-status]")).toHaveText("Saved. On the site in a minute or two.", { timeout: 10_000 });
  expect(site().lines).toEqual(["Understand it", "Draw it", "Build it", "Ship it"]);
  expect(site().sentence).toBe("A first line.");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Story line 2" })).toHaveText("Draw it");
  // Left for the next run as it began: no lines kept, so the page shows its own four.
  const rest = site();
  delete rest.lines;
  fs.writeFileSync(file, JSON.stringify(rest, null, 2));

  // A row opens its study's editor.
  const row = page.locator('.home a[href^="/edit/work/sample-field-notes"]').first();
  await row.click();
  await expect(page).toHaveURL("/edit/work/sample-field-notes", { timeout: 10_000 });
});
