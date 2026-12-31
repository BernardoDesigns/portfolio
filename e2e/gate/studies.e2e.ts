import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { drafted, fold, homeTurn, pageTools, rowMenu, rowPick, pastSheet } from "./chrome";

/**
 * Its own throwaway study, made with the New button and deleted at the end; it only edits that and its copy. Public
 * studies are opened, never changed. A failed run's leftovers go with the run's own temp drafts folder.
 */
// Random per run, so parallel runs (or --repeat-each) never share a study.
const TITLE = `E2E throwaway ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-throwaway-${TITLE.split(" ").at(-1)}`;
const COPY = `${SLUG}-copy`;
// The samples: opened, never changed. Real studies are left out so a real publish can never trip this.
const PUBLIC = ["sample-clinic-scheduling", "sample-field-notes"];

const menu = (page: Page) => page.getByRole("menu", { name: "Page menu" });
const heading = (page: Page) => page.frameLocator("iframe").locator("header h1");
const editorReady = (page: Page) => expect(page.frameLocator("iframe").locator("body")).not.toBeEmpty({ timeout: 10_000 });
const rows = (page: Page) => page.getByRole("region", { name: "Case studies" }).locator("li[data-row]");
const row = (page: Page, slug: string) => rows(page).filter({ has: page.locator(`a[href="/edit/work/${slug}"]`) });
const place = (page: Page, slug: string) => rows(page).evaluateAll((all, href) => all.findIndex((li) => li.querySelector(`a[href="${href}"]`)), `/edit/work/${slug}`);
const page_ = async (page: Page) => (await pageTools(page)).getByRole("button", { name: "Page" });
const text = (page: Page) => page.frameLocator("iframe").locator(".ProseMirror[contenteditable=true]").last();

/** Types into the study's text block and goes back to page mode at once: no wait for autosave. */
async function typeAndBack(page: Page, words: string) {
  await text(page).click();
  await page.keyboard.type(words);
  await fold(page);
}

async function openFromList(page: Page, slug: string) {
  await page.goto("/edit");
  await row(page, slug).getByRole("link").click();
  await expect(page).toHaveURL(`/edit/work/${slug}`);
  await editorReady(page);
}

async function deleteStudy(page: Page, slug: string, title: string, typeFirst?: string) {
  await openFromList(page, slug);
  if (typeFirst) await typeAndBack(page, typeFirst);
  await (await page_(page)).click();
  await menu(page).getByRole("menuitem", { name: "Delete case study…" }).click();
  // Both studies here are drafts that were never published, the one case where the question may say no copy is left.
  await expect(page.getByRole("alertdialog")).toContainText(`Delete "${title}"? It was never on GitHub, so no copy is left. This cannot be undone.`);
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await expect(row(page, slug)).toHaveCount(0);
  // Past autosave's wait, the row is still gone. (A late save here would only conflict, since this draft has an etag:
  // that autosave stops first is proved by reading runDelete, not by this step.)
  await page.waitForTimeout(2_500);
  await page.reload();
  await expect(row(page, slug)).toHaveCount(0);
}

// This test presses an eye and moves a row on home, which has one draft that other files edit too: one at a time.
// The wait for a turn is part of the test's time.
let giveBack = () => {};
test.beforeEach(async () => {
  test.setTimeout(180_000);
  giveBack = await homeTurn();
});
test.afterEach(() => giveBack());

test("a study's whole life: new → the page menu → duplicate → move between studies → exit and the shortcut hop → delete both", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);

  // New: a title makes a hidden draft and opens it.
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(heading(page)).toHaveText(TITLE);

  // The menu: Esc closes it and stays in edit mode. History leaves one line; Settings opens the study's popover.
  await (await page_(page)).click();
  await expect(menu(page).getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
  await (await page_(page)).click();
  await menu(page).getByRole("menuitem", { name: "History" }).click();
  // The session's steps (session-history.e2e.ts walks them): here, that it opens and Escape closes it.
  await expect(page.getByRole("dialog", { name: "History" }).getByRole("option").first()).toContainText("Now");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "History" })).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
  // Tab leaves the menu and closes it: nothing stays open behind the person.
  await (await page_(page)).click();
  await expect(menu(page).getByRole("menuitem", { name: "Preview" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(menu(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
  await (await page_(page)).click();
  await menu(page).getByRole("menuitem", { name: "Settings (slug, hidden, order)" }).click();
  await expect(page.getByRole("dialog", { name: "Case study · Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Case study · Settings" })).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);

  // Duplicate copies what's on screen, an edit made just before it included. The copy opens, hidden and unpublished.
  await typeAndBack(page, "Typed right before copying");
  await (await page_(page)).click();
  await menu(page).getByRole("menuitem", { name: "Duplicate case study" }).click();
  await expect(page).toHaveURL(`/edit/work/${COPY}`, { timeout: 10_000 });
  await expect(heading(page)).toHaveText(`Copy of ${TITLE}`);
  await expect(text(page)).toHaveText("Typed right before copying");

  // A hidden study's Page menu shows it in the index (Bernardo, Dec 31, 2026): the line is there while it is hidden,
  // one press clears Settings' checkbox and the line is gone. Hidden again in Settings, the line is back.
  const hiddenBox = page.getByRole("dialog", { name: "Case study · Settings" }).getByLabel("Hidden from the work page");
  await (await page_(page)).click();
  await menu(page).getByRole("menuitem", { name: "Show in the index" }).click();
  await expect(menu(page)).toHaveCount(0);
  await drafted(page);
  await (await page_(page)).click();
  await expect(menu(page).getByRole("menuitem", { name: "Show in the index" })).toHaveCount(0);
  await menu(page).getByRole("menuitem", { name: "Settings (slug, hidden, order)" }).click();
  await expect(hiddenBox).not.toBeChecked();
  await hiddenBox.check();
  await page.keyboard.press("Escape");
  await (await page_(page)).click();
  await expect(menu(page).getByRole("menuitem", { name: "Show in the index" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);

  // All case studies: the list, and from it, back into the original.
  await (await page_(page)).click();
  await menu(page).getByRole("menuitem", { name: "All case studies" }).click();
  await expect(page).toHaveURL("/edit");
  await expect(row(page, COPY)).toContainText(`Copy of ${TITLE}`);
  await expect(row(page, COPY)).toHaveAttribute("data-hidden", "true");
  await expect(row(page, SLUG)).toHaveAttribute("data-hidden", "true");

  // The index in edit mode. The row's menu shows the study, saved into the home draft: a reload still says so. Then
  // hides it again. A draft that was never published has nothing to unpublish, so its menu has no such line.
  await rowPick(page, row(page, SLUG), "Show in the index");
  await drafted(page);
  await page.reload();
  await expect(row(page, SLUG)).not.toHaveAttribute("data-hidden");
  await row(page, SLUG).locator(".index-edit-more").click();
  await expect(rowMenu(page).getByRole("menuitem")).toHaveText(["Hide from the index", "Lock behind the password", "Duplicate case study", "Delete case study…"]);
  await rowMenu(page).getByRole("menuitem", { name: "Hide from the index" }).click();
  await expect(row(page, SLUG).locator(".index-edit-more")).toBeFocused();
  await drafted(page);

  // An arrow on the grip moves the study one place, and the order is kept: a reload lists it there. Up, unless it is
  // already first (where it lands depends on what else is in the list, which this test doesn't own).
  const from = await place(page, SLUG);
  expect(from).toBeGreaterThanOrEqual(0);
  const to = from > 0 ? from - 1 : from + 1;
  await row(page, SLUG).getByRole("button", { name: `Move ${TITLE}` }).focus();
  // The dot already says "draft" from the steps above, so it can't tell when this save lands: wait for the save itself.
  const kept = page.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/edit");
  await page.keyboard.press(from > 0 ? "ArrowUp" : "ArrowDown");
  await expect.poll(() => place(page, SLUG)).toBe(to);
  await kept;
  await drafted(page);
  await page.reload();
  await expect(row(page, SLUG)).toHaveAttribute("data-hidden", "true");
  expect(await place(page, SLUG)).toBe(to);

  // An empty title makes nothing.
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Give it a title")).toBeVisible();
  await page.keyboard.press("Escape");
  await openFromList(page, SLUG);

  // The page menu follows the bar: a press on the page folds both.
  await (await page_(page)).click();
  await expect(menu(page)).toBeVisible();
  await page.frameLocator("iframe").locator("body").click({ position: { x: 2, y: 2 } });
  await expect(menu(page)).toHaveCount(0);
  await expect(page.locator(".editor-chip-wrap").getByRole("group", { name: "Page tools" })).toHaveCount(0);

  // Exit from a hidden study goes home, never to its 404.
  await (await page_(page)).click();
  await menu(page).getByRole("menuitem", { name: /^Exit edit mode · / }).click();
  await expect(page).toHaveURL("/");

  // Exit from a public study lands on its page, still signed in: the shortcut on another study goes straight in.
  await openFromList(page, PUBLIC[0]);
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL(`/work/${PUBLIC[0]}`);
  await page.goto(`/work/${PUBLIC[1]}`);
  await expect(page.locator("html[data-edit-key=on]")).toBeAttached();
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL(`/edit/work/${PUBLIC[1]}`);
  await expect(page.getByRole("dialog", { name: "Enter Content Manager" })).toHaveCount(0);
  await editorReady(page);

  // Delete the copy from its row on home, then the throwaway from its own editor.
  await page.goto("/edit");
  await rowPick(page, row(page, COPY), "Delete case study…");
  const question = rowMenu(page).getByRole("alertdialog");
  await expect(question).toContainText(`Delete "Copy of ${TITLE}"? It was never on GitHub, so no copy is left. This cannot be undone.`, { timeout: 10_000 });
  await expect(row(page, COPY)).toHaveCount(1);
  await question.getByRole("button", { name: "Delete case study" }).click();
  await expect(row(page, COPY)).toHaveCount(0, { timeout: 10_000 });
  // The home draft named the copy nowhere it still does: a save after the delete goes through.
  await rowPick(page, row(page, SLUG), "Show in the index");
  await drafted(page);
  await rowPick(page, row(page, SLUG), "Hide from the index");
  await drafted(page);
  await page.reload();
  await expect(row(page, COPY)).toHaveCount(0);
  await deleteStudy(page, SLUG, TITLE, " and typed right before deleting");
});
