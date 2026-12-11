import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

/**
 * Its own throwaway study, made with the New button and deleted at the end; it only edits that and its copy. Public
 * studies are opened, never changed. A failed run's leftovers go with the run's own temp drafts folder.
 */
// Random per run, so parallel runs (or --repeat-each) never share a study.
const TITLE = `E2E throwaway ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-throwaway-${TITLE.split(" ").at(-1)}`;
const COPY = `${SLUG}-copy`;
const PUBLIC = ["casetext-ai-research", "gridspace-sift"];

const bar = (page: Page) => page.locator(".editor-bar");
const layer = (page: Page) => page.locator(".editor-layer");
const menu = (page: Page) => page.getByRole("menu", { name: "Page menu" });
const heading = (page: Page) => page.frameLocator("iframe").locator("header h1");
const editorReady = (page: Page) => expect(page.frameLocator("iframe").locator("body")).not.toBeEmpty({ timeout: 10_000 });
const row = (page: Page, slug: string) =>
  page.getByRole("list", { name: "Case studies" }).getByRole("listitem").filter({ has: page.locator("code").getByText(slug, { exact: true }) });
const page_ = (page: Page) => bar(page).getByRole("button", { name: "Page" });
const text = (page: Page) => page.frameLocator("iframe").locator(".ProseMirror[contenteditable=true]").last();

/** Types into the study's text block and goes back to page mode at once: no wait for autosave. */
async function typeAndBack(page: Page, words: string) {
  await text(page).click();
  await page.keyboard.type(words);
  const done = bar(page).getByRole("button", { name: "Done" });
  for (let step = 0; step < 2 && (await done.isVisible()); step++) await done.click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Page tools");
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
  await page_(page).click();
  await menu(page).getByRole("menuitem", { name: "Delete case study…" }).click();
  await expect(page.getByRole("alertdialog")).toHaveText(new RegExp(`Delete "${title}"\\? This cannot be undone.`));
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await expect(row(page, slug)).toHaveCount(0);
  // Past autosave's wait, the row is still gone. (A late save here would only conflict, since this draft has an etag:
  // that autosave stops first is proved by reading runDelete, not by this step.)
  await page.waitForTimeout(2_500);
  await page.reload();
  await expect(row(page, slug)).toHaveCount(0);
}

test("a study's whole life: new → the page menu → duplicate → move between studies → exit and the shortcut hop → delete both", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });

  // New: a title makes a hidden draft and opens it.
  await page.getByLabel("Title").fill(TITLE);
  await page.getByRole("button", { name: "New case study" }).click();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(heading(page)).toHaveText(TITLE);

  // The menu: Esc closes it and stays in edit mode. History leaves one line; Settings opens the study's popover.
  await page_(page).click();
  await expect(menu(page).getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
  await page_(page).click();
  await menu(page).getByRole("menuitem", { name: "History" }).click();
  await expect(layer(page)).toHaveText(/Undo and redo cover this session\. Past versions come after launch\./);
  await page.keyboard.press("Escape");
  await expect(layer(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
  // Preview and Discard draft, which the kit's menu lacks for now, follow it: Tab reaches them with the menu still open.
  await page_(page).click();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("group", { name: "Draft" }).getByRole("link", { name: "Preview" })).toBeFocused();
  await expect(menu(page)).toBeVisible();
  // Leaving both closes it: nothing stays open behind the person.
  await page.keyboard.press("Shift+Tab");
  await expect(menu(page)).toHaveCount(0);
  await expect(bar(page).getByRole("button", { name: "Publish" })).toBeFocused();
  await page_(page).click();
  await menu(page).getByRole("menuitem", { name: "Settings (slug, hidden, order)" }).click();
  await expect(page.getByRole("dialog", { name: "Case study · Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Case study · Settings" })).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);

  // Duplicate copies what's on screen, an edit made just before it included. The copy opens, hidden and unpublished.
  await typeAndBack(page, "Typed right before copying");
  await page_(page).click();
  await menu(page).getByRole("menuitem", { name: "Duplicate case study" }).click();
  await expect(page).toHaveURL(`/edit/work/${COPY}`, { timeout: 10_000 });
  await expect(heading(page)).toHaveText(`Copy of ${TITLE}`);
  await expect(text(page)).toHaveText("Typed right before copying");

  // All case studies: the list, and from it, back into the original.
  await page_(page).click();
  await menu(page).getByRole("menuitem", { name: "All case studies" }).click();
  await expect(page).toHaveURL("/edit");
  await expect(row(page, COPY)).toContainText(`Copy of ${TITLE} ${COPY} · Hidden · Draft`);
  await expect(row(page, SLUG)).toContainText(`${TITLE} ${SLUG} · Hidden · Draft`);
  await openFromList(page, SLUG);

  // Exit from a hidden study goes home, never to its 404.
  await page_(page).click();
  await menu(page).getByRole("menuitem", { name: "Exit edit mode · Esc" }).click();
  await expect(page).toHaveURL("/");

  // Exit from a public study lands on its page, still signed in: the shortcut on another study goes straight in.
  await openFromList(page, PUBLIC[0]);
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL(`/work/${PUBLIC[0]}`);
  await page.goto(`/work/${PUBLIC[1]}`);
  await expect(page.locator("html[data-edit-key=on]")).toBeAttached();
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL(`/edit/work/${PUBLIC[1]}`);
  await expect(page.getByRole("dialog", { name: "Edit mode" })).toHaveCount(0);
  await editorReady(page);

  // Delete the copy, then the throwaway.
  await deleteStudy(page, COPY, `Copy of ${TITLE}`);
  await deleteStudy(page, SLUG, TITLE, " and typed right before deleting");
});
