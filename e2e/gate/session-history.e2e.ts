import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, pageTools, pastSheet, settle, status } from "./chrome";

/**
 * The session's history (docs/specs/session-history.md). Bernardo, Dec 30, 2026: "if possible have a session survive a
 * page refresh", and of the list: "a preview of the page before I commit to restoring to that version". On a throwaway
 * made with the New button and deleted at the end.
 */
const TITLE = `E2E history ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-history-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const list = (page: Page) => page.getByRole("dialog", { name: "History" });
const rows = (page: Page) => list(page).getByRole("option");

async function add(page: Page, kind: string, count: number) {
  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: kind, exact: true }).click();
  await expect(blocks(page)).toHaveCount(count);
  await fold(page);
  // Puck writes a step into Undo a quarter second after the change, and changes made sooner than that share one step.
  await page.waitForTimeout(400);
}

async function openHistory(page: Page) {
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "History" }).click();
  await expect(list(page)).toBeVisible();
}

const saved = (page: Page) => expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
/** Nothing on its way. A page taken back to what the draft already holds sends nothing, so the chip never says Saved. */
const rested = (page: Page) => expect(status(page)).toHaveText(/^(Saved · draft|Unpublished changes)$/, { timeout: 15_000 });

test("the session's steps last through a refresh, a row shows its moment on the page and changes nothing until Restore, and a draft changed elsewhere starts the steps over", async ({ page, context }) => {
  test.slow();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 20_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  // Nothing done yet: only "Now".
  await openHistory(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(list(page)).toContainText("No steps yet");
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);

  await add(page, "Divider", 2);
  await add(page, "Spacer", 3);
  await add(page, "Divider", 4);
  await saved(page);

  // A refresh in the same tab: the steps are there, named and counted, and Undo takes back the last of them.
  await page.reload();
  await expect(blocks(page)).toHaveCount(4, { timeout: 20_000 });
  await openHistory(page);
  await expect(list(page)).toContainText("3 steps");
  await expect(rows(page)).toHaveCount(4);
  await expect(rows(page).nth(0)).toContainText("Now");
  await expect(rows(page).nth(1)).toContainText("Added a spacer");
  await expect(rows(page).nth(2)).toContainText("Added a divider");
  await expect(rows(page).nth(3)).toContainText("Opened");
  await page.keyboard.press("Escape");
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(blocks(page)).toHaveCount(3);
  await (await pageTools(page)).getByRole("button", { name: "Redo" }).click();
  await expect(blocks(page)).toHaveCount(4);
  await rested(page);

  // A look: the page shows the moment after the first divider, and says so. Publish and Undo wait.
  await openHistory(page);
  await rows(page).nth(2).click();
  await expect(blocks(page)).toHaveCount(2);
  await expect(page.locator(".editor-looking")).toContainText("Looking at");
  await expect(page.locator(".editor-looking")).toContainText("before Added a spacer");
  await expect(rows(page).nth(2)).toHaveAttribute("aria-selected", "true");
  await expect(list(page).getByRole("button", { name: "Back to now" })).toBeVisible();
  await expect((await pageTools(page)).getByRole("button", { name: "Undo" })).toBeDisabled();
  // A press on the page leaves the look on and the list up.
  await canvas(page).locator("main").click({ position: { x: 5, y: 5 }, force: true });
  await expect(list(page)).toBeVisible();
  await expect(blocks(page)).toHaveCount(2);
  // Another row, another moment.
  await rows(page).nth(1).click();
  await expect(blocks(page)).toHaveCount(3);
  // Escape from the page he pressed is Back to now, and the list stays.
  await canvas(page).locator("body").press("Escape");
  await expect(blocks(page)).toHaveCount(4);
  await expect(page.locator(".editor-looking")).toHaveCount(0);
  await expect(list(page)).toBeVisible();

  // A look held longer than a save waits (2 seconds) sends nothing, and a refresh in the middle of it comes back to
  // the page as it was: the look saved nothing.
  let sent = 0;
  // A save is a server action: a POST to the page.
  page.on("request", (request) => void (request.method() === "POST" && sent++));
  await rows(page).nth(2).click();
  await expect(blocks(page)).toHaveCount(2);
  await page.waitForTimeout(3000);
  await expect(status(page)).not.toHaveText("Saving");
  expect(sent).toBe(0);
  await page.reload();
  await expect(blocks(page)).toHaveCount(4, { timeout: 20_000 });

  // Two presses while a look is still starting (a save is on its way out first): the page put back is the real one.
  // The save is held until both presses are made, so the second always lands during the wait.
  let letGo = () => {};
  const held = new Promise<void>((done) => (letGo = done));
  await page.route("**/*", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  await add(page, "Spacer", 5);
  await openHistory(page);
  await rows(page).nth(3).click();
  await rows(page).nth(2).click();
  await expect(page.locator(".editor-looking")).toHaveCount(0);
  letGo();
  // The row pressed last is the one shown.
  await expect(page.locator(".editor-looking")).toBeVisible({ timeout: 15_000 });
  await expect(blocks(page)).toHaveCount(3);
  await page.unroute("**/*");
  await list(page).getByRole("button", { name: "Back to now" }).click();
  await expect(blocks(page)).toHaveCount(5);
  await page.keyboard.press("Escape");
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(blocks(page)).toHaveCount(4);
  await rested(page);

  // Restore, with a step waiting under Redo (the spacer just undone): that moment is the page, on top of every step
  // there was. None is thrown away, the page he was on is a step too, and Undo right after brings it back.
  await openHistory(page);
  await rows(page).nth(2).click();
  await expect(blocks(page)).toHaveCount(2);
  await list(page).getByRole("button", { name: /^Restore / }).click();
  await expect(blocks(page)).toHaveCount(2);
  await expect(list(page).getByRole("status")).toContainText("Restored");
  await expect(rows(page).nth(1)).toContainText("Edited the page");
  await expect(rows(page).nth(2)).toContainText("Added a spacer");
  await expect(rows(page)).toHaveCount(7);
  await page.keyboard.press("Escape");
  await saved(page);
  await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
  await expect(blocks(page)).toHaveCount(4);
  await (await pageTools(page)).getByRole("button", { name: "Redo" }).click();
  await expect(blocks(page)).toHaveCount(2);
  await rested(page);

  // The draft changed in another tab: this tab's steps no longer fit, and the list says so.
  const other = await context.newPage();
  await other.goto(`/edit/work/${SLUG}`);
  await expect(blocks(other)).toHaveCount(2, { timeout: 20_000 });
  await add(other, "Spacer", 3);
  await saved(other);
  await other.close();
  await page.reload();
  await expect(blocks(page)).toHaveCount(3, { timeout: 20_000 });
  await openHistory(page);
  await expect(list(page)).toContainText("History starts over: this draft was changed somewhere else.");
  await expect(rows(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await settle(page);

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
