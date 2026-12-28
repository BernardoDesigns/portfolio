import fs from "node:fs";
import path from "node:path";
import { chip, drafted, fold, homeTurn, pageTools, pastSheet, rowPick, status } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

/**
 * A study's Publish takes home's waiting changes along (Bernardo, Dec 28, 2026: "I expected the publish button on the
 * case study to also update the homepage"). A throwaway study, never a sample. Home has one draft: one file at a time.
 */
test.use({ viewport: { width: 1280, height: 800 } });
const SLUG = THROWAWAY.withHome;
const onSite = () => JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${SLUG}.json`), "utf8")).root.props as { hidden: boolean };
const words = () => fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${SLUG}.json`), "utf8");
const row = (page: Page) => page.getByRole("region", { name: "Case studies" }).locator("li[data-row]").filter({ has: page.locator(`a[href="/edit/work/${SLUG}"]`) });
const button = (page: Page, name: string) => chip(page).getByRole("button", { name, exact: true });

let giveBack = () => {};
test.beforeEach(async () => {
  test.setTimeout(240_000);
  giveBack = await homeTurn();
});
test.afterEach(() => giveBack());

/** Retypes the study's first heading and waits for the draft. */
async function retype(page: Page, to: string) {
  const field = page.frameLocator("iframe").locator("h2 [contenteditable]").first();
  await field.click();
  await expect(field).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(to);
  await fold(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

test("an eye pressed on home goes to the site with the study's Publish, the button says so, and the next Publish keeps it", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  expect(onSite().hidden).toBe(false);

  // The eye is pressed on home and waits in home's draft: the site still lists the study.
  await rowPick(page, row(page), "Hide from the index");
  await drafted(page);
  expect(onSite().hidden).toBe(false);

  // On the study, Publish says home goes too.
  await row(page).getByRole("link").click();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
  // Published from a step back in Undo, with a Redo still ahead: the eye is taken all the same, and taking it is no edit.
  await retype(page, "Published with home");
  await retype(page, "Typed, then undone, before publishing");
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(page.frameLocator("iframe").locator("h2").first()).toHaveText("Published with home");
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
  await pageTools(page);
  await expect(button(page, "Publish")).toHaveCount(0);
  await button(page, "Publish with home").click();
  await expect.poll(words, { timeout: 20_000 }).toContain("Published with home");
  await expect.poll(() => onSite().hidden, { timeout: 20_000 }).toBe(true);
  await expect(status(page)).toHaveText("Live", { timeout: 30_000 });
  await expect(page.locator(".editor-layer [role=alert]")).toHaveCount(0);
  // Past autosave's wait: no draft was started by the eye arriving, and the page still shows what was published.
  await page.waitForTimeout(3_000);
  await expect(status(page)).toHaveText("Live");
  await expect(page.frameLocator("iframe").locator("h2").first()).toHaveText("Published with home");

  // Undo and Redo are where they were: Redo brings back what was undone before the publish (an edit, so a draft),
  // and Undo takes it away again.
  const heading = page.frameLocator("iframe").locator("h2").first();
  await (await pageTools(page)).getByRole("button", { name: "Redo" }).click();
  await expect(heading).toHaveText("Typed, then undone, before publishing");
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(heading).toHaveText("Published with home");

  // Home has nothing waiting now, so the button is plain again, and this tab's next Publish keeps the eye home set.
  // Undo after it brings back the words, never the old eye.
  await retype(page, "Typed, then undone");
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await retype(page, "Published again");
  await pageTools(page);
  await expect(button(page, "Publish with home")).toHaveCount(0);
  await button(page, "Publish").click();
  await expect.poll(words, { timeout: 20_000 }).toContain("Published again");
  await expect(status(page)).toHaveText("Live", { timeout: 30_000 });
  expect(onSite().hidden).toBe(true);

  // Home's own page agrees: nothing left to publish there.
  await page.goto("/edit");
  await expect(chip(page).locator(".editor-chip-words")).toHaveText("Live");
});
