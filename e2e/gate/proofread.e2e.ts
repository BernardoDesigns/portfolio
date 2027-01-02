import fs from "node:fs";
import path from "node:path";
import { chip, fold, pageTools, status, pastSheet, publishesStudies } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { DRAFTS_DIR, PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// The proofread at Publish (docs/specs/proofread-at-publish.md). Bernardo, Jan 2, 2027: "never change a word I haven't
// seen and approved first". Throwaway studies, never a sample. No test sends words anywhere: the local store's reader
// answers from a file beside the drafts (lib/proofread/reader.ts), which each test writes for its own study.

const HEADING = "sh-problem:title";
const publish = (page: Page) => chip(page).getByRole("button", { name: "Publish", exact: true });
const list = (page: Page) => page.locator(".editor-slips");
const rows = (page: Page) => list(page).getByRole("checkbox");
const fix = (page: Page) => list(page).getByRole("button", { name: /^Fix \d+ and publish$/ });
const heading = (page: Page) => page.frameLocator("iframe").locator("h2 [contenteditable]").first();
const publishedText = (slug: string) => fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${slug}.json`), "utf8");
const keptWords = () => (fs.existsSync(path.join(DRAFTS_DIR, "_kept-words.json")) ? fs.readFileSync(path.join(DRAFTS_DIR, "_kept-words.json"), "utf8") : "");

type Said = { field: string; before: string; after: string; word: string; doubt: boolean };
const answers = new Set<string>();
/** What the reader will answer for this study, until the test ends. */
function readerSays(slug: string, said: { slips: Said[] } | { fail: true }) {
  const file = path.join(DRAFTS_DIR, `_proofread.${slug}.json`);
  fs.mkdirSync(DRAFTS_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(said));
  answers.add(file);
}
test.afterEach(() => {
  for (const file of answers) fs.rmSync(file, { force: true });
  answers.clear();
});
// Each test starts with no word kept, so a second pass in the same drafts folder reads as the first did. No other
// file's test has a reader that answers, so none reads this shelf.
test.beforeEach(() => fs.rmSync(path.join(DRAFTS_DIR, "_kept-words.json"), { force: true }));

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** Retypes the study's first heading and waits for the save, so Publish has this tab's draft to send. */
async function retype(page: Page, to: string) {
  await heading(page).click();
  await expect(heading(page)).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(to);
  await fold(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

async function pressPublish(page: Page) {
  await pageTools(page);
  await publish(page).click();
}

publishesStudies(test);

test("the slips come as one list: nothing is sent until a button is pressed, a ticked fix is written and published, and Undo takes it back", async ({ page }) => {
  const slug = THROWAWAY.proof;
  const was = publishedText(slug);
  readerSays(slug, {
    slips: [
      { field: HEADING, before: "bookng", after: "booking", word: "bookng", doubt: false },
      // The reader isn't sure of this one: it opens unticked.
      { field: "title", before: "Rethinking", after: "Re-thinking", word: "Rethinking", doubt: true },
      // In a text block, which is a live editor of its own on the page.
      { field: "rt-problem:doc", before: "paper list", after: "paper lists", word: "paper list", doubt: false },
      // Not in the text: dropped before he sees a row.
      { field: HEADING, before: "nowhere", after: "somewhere", word: "nowhere", doubt: false },
    ],
  });
  await signIn(page);
  await page.goto(`/edit/work/${slug}`);
  await retype(page, "Front desks were bookng by memory");
  await pressPublish(page);

  // The list, and the heading read out first.
  await expect(list(page)).toBeVisible({ timeout: 20_000 });
  await expect(list(page)).toHaveAttribute("role", "group");
  await expect(list(page).locator(".editor-slips-count")).toHaveText("3 slips found");
  await expect(list(page).locator(".editor-slips-count")).toBeFocused();
  await expect(rows(page)).toHaveCount(3);
  await expect(list(page).locator("li").nth(0)).toHaveText("Heading, block 1 · bookng → booking");
  await expect(list(page).locator("li").nth(1)).toHaveText("Title · Rethinking → Re-thinking");
  await expect(list(page).locator("li").nth(2)).toHaveText("Text, block 2 · paper list → paper lists");
  await expect(rows(page).nth(0)).toBeChecked();
  await expect(rows(page).nth(1)).not.toBeChecked();
  await expect(rows(page).nth(2)).toBeChecked();
  await expect(fix(page)).toHaveText("Fix 2 and publish");
  // One row is unticked: the list says what becomes of that word.
  await expect(list(page).locator(".editor-slips-hint")).toHaveText("Unticked words stay as written and aren't raised again.");
  // Nothing was published, and the page holds his words.
  expect(publishedText(slug)).toBe(was);
  await expect(heading(page)).toHaveText("Front desks were bookng by memory");
  // The bar's Publish is the one pink button, and a press on it with the list open sends nothing: the list takes focus.
  await expect(chip(page).locator(".editor-fill")).toHaveCount(1);
  await expect(publish(page)).toHaveClass(/editor-fill/);
  await rows(page).nth(0).focus();
  await publish(page).click();
  await expect(list(page).locator(".editor-slips-count")).toBeFocused();
  await expect(list(page)).toBeVisible();
  expect(publishedText(slug)).toBe(was);
  // Esc from the bar closes the list, not the bar.
  await publish(page).focus();
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(publish(page)).toBeVisible();
  await expect(status(page)).toHaveText("Saved · draft");
  expect(publishedText(slug)).toBe(was);
  await pressPublish(page);
  await expect(list(page)).toBeVisible();

  // Cancel: gone, nothing sent, and Publish has the focus back.
  await list(page).getByRole("button", { name: "Cancel" }).click();
  await expect(list(page)).toHaveCount(0);
  await expect(publish(page)).toBeFocused();
  await expect(status(page)).toHaveText("Saved · draft");

  // Esc does the same.
  await pressPublish(page);
  await expect(list(page).locator(".editor-slips-count")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);

  // So does a press on the page.
  await pressPublish(page);
  await expect(list(page)).toBeVisible();
  await page.frameLocator("iframe").locator("body").dispatchEvent("pointerdown");
  await expect(list(page)).toHaveCount(0);
  expect(publishedText(slug)).toBe(was);
  await expect(heading(page)).toHaveText("Front desks were bookng by memory");

  // Fix 2 and publish: the ticked rows are written, the unticked one is not, and that is what goes out. The text
  // block on the page reads the fix too, its bold words still bold.
  const text = page.frameLocator("iframe").locator("body");
  await expect(text).toContainText("and a paper list, so double bookings were");
  await pressPublish(page);
  await fix(page).click();
  await expect(list(page)).toHaveCount(0);
  await expect(heading(page)).toHaveText("Front desks were booking by memory");
  await expect(text).toContainText("and a paper lists, so double bookings were");
  await expect(page.frameLocator("iframe").locator("strong", { hasText: "double bookings" })).toHaveText("double bookings");
  await expect(status(page)).toHaveText("Live", { timeout: 30_000 });
  const now = JSON.parse(publishedText(slug));
  expect(JSON.stringify(now)).toContain("Front desks were booking by memory");
  expect(JSON.stringify(now)).toContain("calendars and a paper lists, so ");
  expect(JSON.stringify(now)).not.toContain("bookng");
  expect(now.root.props.title).toBe(JSON.parse(was).root.props.title);
  // The word he left as written is kept.
  await expect.poll(keptWords, { timeout: 10_000 }).toContain("Rethinking");

  // Undo, once: his words are back on the page.
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(heading(page)).toHaveText("Front desks were bookng by memory");
  await expect(text).toContainText("and a paper list, so double bookings were");
});

test("Publish as is sends his words as written, and a word left alone is not raised again", async ({ page }) => {
  const slug = THROWAWAY.proof;
  const said: Said = { field: HEADING, before: "schedle", after: "schedule", word: "schedle", doubt: false };
  readerSays(slug, { slips: [said] });
  await signIn(page);
  await page.goto(`/edit/work/${slug}`);
  await retype(page, "Front desks kept the schedle in their heads");
  // Study settings are open when he presses Publish: they are drawn where the list goes, so they close for it.
  await pageTools(page);
  await chip(page).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: /^Settings/ }).click();
  const settings = page.getByRole("dialog", { name: "Case study · Settings" });
  await expect(settings).toBeVisible();
  await publish(page).click();

  await expect(list(page).locator(".editor-slips-count")).toHaveText("1 slip found", { timeout: 20_000 });
  await expect(list(page)).toBeVisible();
  await expect(settings).toHaveCount(0);
  await expect(rows(page)).toBeChecked();
  await rows(page).uncheck();
  // Nothing ticked: there is nothing to fix.
  await expect(fix(page)).toHaveText("Fix 0 and publish");
  await expect(fix(page)).toHaveAttribute("aria-disabled", "true");
  // (Forced: the test's own click waits for a button that is on.)
  await fix(page).click({ force: true });
  await expect(list(page)).toBeVisible();

  await list(page).getByRole("button", { name: "Publish as is" }).click();
  await expect(list(page)).toHaveCount(0);
  await expect(status(page)).toHaveText("Live", { timeout: 30_000 });
  expect(publishedText(slug)).toContain("Front desks kept the schedle in their heads");
  await expect.poll(keptWords, { timeout: 10_000 }).toContain("schedle");

  // The reader would say it again. It is kept, so the next Publish opens no list.
  await retype(page, "Front desks kept the schedle in two heads");
  await pressPublish(page);
  await expect(status(page)).toHaveText("Live", { timeout: 30_000 });
  await expect(list(page)).toHaveCount(0);
  expect(publishedText(slug)).toContain("Front desks kept the schedle in two heads");
});

test("a reader with no answer never holds a publish: it goes out, and says the words weren't checked", async ({ page }) => {
  const slug = THROWAWAY.proof;
  readerSays(slug, { fail: true });
  await signIn(page);
  await page.goto(`/edit/work/${slug}`);
  await retype(page, "Published without a read");
  await pressPublish(page);

  const note = page.locator(".editor-layer");
  await expect(note).toContainText("The words weren't checked this time.", { timeout: 30_000 });
  await expect(note).toContainText("Published.");
  await expect(list(page)).toHaveCount(0);
  expect(publishedText(slug)).toContain("Published without a read");
  await note.getByRole("button", { name: "Done" }).click();
  await expect(note).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  const numbered = (count: number) => Array.from({ length: count }, (_, n) => String(n + 1).padStart(2, "0"));
  const slipsFor = (count: number): Said[] => numbered(count).map((n) => ({ field: HEADING, before: `wrd${n}`, after: `word${n}`, word: `wrd${n}`, doubt: false }));

  test("twelve rows fit the window with their buttons, and forty can't be fixed until the list's end was seen", async ({ page }) => {
    const slug = THROWAWAY.proofPhone;
    const was = publishedText(slug);
    readerSays(slug, { slips: slipsFor(12) });
    await signIn(page);
    await page.goto(`/edit/work/${slug}`);
    await retype(page, numbered(12).map((n) => `wrd${n}`).join(" "));
    await pressPublish(page);

    await expect(list(page).locator(".editor-slips-count")).toHaveText("12 slips found", { timeout: 20_000 });
    const view = page.viewportSize()!;
    // The whole list is inside the window, and so is every button.
    const box = (await list(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    for (const name of [/^Fix 12 and publish$/, "Publish as is", "Cancel"]) {
      const button = (await list(page).getByRole("button", { name }).boundingBox())!;
      expect(button.x).toBeGreaterThanOrEqual(box.x);
      expect(button.x + button.width).toBeLessThanOrEqual(box.x + box.width);
      expect(button.y + button.height).toBeLessThanOrEqual(view.height);
    }
    // Nothing scrolls sideways: not the page, not the list.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await list(page).locator(".editor-slips-list").evaluate((box) => box.scrollWidth <= box.clientWidth)).toBe(true);
    // Twelve need no scroll, so the fixes can be sent straight away.
    await expect(fix(page)).not.toHaveAttribute("aria-disabled", "true");
    await expect(list(page).locator(".editor-slips-hint")).toHaveCount(0);
    await list(page).getByRole("button", { name: "Cancel" }).click();
    await expect(list(page)).toHaveCount(0);

    // Forty: only the rows scroll, the buttons stay put, and Fix is off until the last row was in view.
    readerSays(slug, { slips: slipsFor(40) });
    await retype(page, numbered(40).map((n) => `wrd${n}`).join(" "));
    await pressPublish(page);
    await expect(list(page).locator(".editor-slips-count")).toHaveText("40 slips found", { timeout: 20_000 });
    const tall = (await list(page).boundingBox())!;
    expect(tall.y).toBeGreaterThanOrEqual(0);
    expect(tall.y + tall.height).toBeLessThanOrEqual(view.height);
    await expect(fix(page)).toHaveText("Fix 40 and publish");
    await expect(fix(page)).toHaveAttribute("aria-disabled", "true");
    await expect(list(page).locator(".editor-slips-hint")).toHaveText("Scroll to the end of the list first.");
    await fix(page).click({ force: true });
    await expect(list(page)).toBeVisible();
    expect(publishedText(slug)).toBe(was);

    await list(page).locator(".editor-slips-list").evaluate((box) => box.scrollTo(0, box.scrollHeight));
    await expect(fix(page)).not.toHaveAttribute("aria-disabled", "true");
    await expect(list(page).locator(".editor-slips-hint")).toHaveCount(0);
    // "Publish as is" from a list whose end was seen, with the last row unticked: only that word is kept.
    await rows(page).nth(39).uncheck();
    await expect(list(page).locator(".editor-slips-hint")).toHaveText("Unticked words stay as written and aren't raised again.");
    await list(page).getByRole("button", { name: "Publish as is" }).click();
    await expect(list(page)).toHaveCount(0);
    await expect(status(page)).toHaveText("Live", { timeout: 30_000 });
    expect(publishedText(slug)).toContain("wrd01 wrd02");
    expect(publishedText(slug)).not.toContain("word01");
    await expect.poll(keptWords, { timeout: 10_000 }).toContain("wrd40");
    expect(keptWords()).not.toContain("wrd39");
  });
});
