import { pastSheet } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { HIDDEN_TITLE, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// The tests' own studies, never a real one: a real publish can rename, hide or delete those.
const PUBLIC = "sample-clinic-scheduling";
const PUBLIC_TITLE = "Sample: Rethinking clinic scheduling";
const HIDDEN = THROWAWAY.hidden;

/**
 * Cmd on a Mac, Ctrl elsewhere: what the listener checks for. Off /edit, waits for the listener's marker first: a page
 * can finish loading before it hydrates. In the editor, the caller waits for the canvas instead.
 */
async function shortcut(page: Page) {
  if (!new URL(page.url()).pathname.startsWith("/edit")) await expect(page.locator("html[data-edit-key=on]")).toBeAttached();
  await page.keyboard.press("ControlOrMeta+Shift+E");
}
const dialog = (page: Page) => page.getByRole("dialog", { name: "Enter Content Manager" });
// The status line is server-rendered; the canvas iframe only exists once the editor has hydrated and listens.
const editorReady = (page: Page) => expect(page.frameLocator("iframe").locator("body")).not.toBeEmpty({ timeout: 10_000 });

test("⌘⇧E on a public study: the dialog over it, Esc back, sign in lands in its editor, ⌘⇧E out again", async ({ page }) => {
  await page.goto(`/work/${PUBLIC}`);
  await shortcut(page);
  await expect(page).toHaveURL(`/edit/sign-in?next=%2Fedit%2Fwork%2F${PUBLIC}`);
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByLabel("Password")).toBeFocused();
  // The published page is drawn behind the dialog.
  await expect(page.getByRole("heading", { name: PUBLIC_TITLE })).toBeAttached();

  // Esc leaves the typed password behind and goes back to the public page.
  await dialog(page).getByLabel("Password").fill("half typed");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(`/work/${PUBLIC}`);

  await shortcut(page);
  await dialog(page).getByLabel("Password").fill(TEST_PASSWORD);
  await dialog(page).getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL(`/edit/work/${PUBLIC}`, { timeout: 10_000 });
  await pastSheet(page);
  await editorReady(page);

  // Inside the editor the same key leaves, to the public page.
  await shortcut(page);
  await expect(page).toHaveURL(`/work/${PUBLIC}`);
});

test("⌘⇧E from home goes to the edit list; the backdrop goes home", async ({ page }) => {
  await page.goto("/");
  await shortcut(page);
  await expect(page).toHaveURL("/edit/sign-in?next=%2Fedit");
  // A press on the backdrop, in the page's corner, far from the dialog.
  await expect(dialog(page)).toBeVisible();
  // No copy under Cancel (Bernardo, Dec 24, 2026). Cancel is there on every device, and the field's only visible
  // "Password" is its placeholder.
  await expect(dialog(page).getByText(/nothing changes/)).toHaveCount(0);
  await expect(dialog(page).getByRole("button", { name: "Cancel" })).toBeVisible();
  await expect(dialog(page).getByText("Password", { exact: true })).toHaveCount(0);
  await expect(dialog(page).getByLabel("Password")).toHaveAttribute("placeholder", "Password");
  await page.mouse.click(5, 5);
  await expect(page).toHaveURL("/");
  // Cancel does the same.
  await page.goto("/edit/sign-in?next=%2Fedit");
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL("/");
});

test("on a phone (touch, no hover) the dialog has no key hint, and Cancel goes home", async ({ browser }) => {
  // The phone way in (a long press on home's scroll dot) lands on the same route as the shortcut.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto("/");
  await page.goto("/edit/sign-in?next=%2Fedit");
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).locator(".editor-keys")).toBeHidden();
  await expect(dialog(page).getByText(/nothing changes/)).toHaveCount(0);
  await dialog(page).getByRole("button", { name: "Cancel" }).tap();
  await expect(page).toHaveURL("/");
  await context.close();
});

test("a hidden study: signed out it shows nothing behind the dialog, signed in ⌘⇧E hops to its editor", async ({ page }) => {
  const notFound = await page.goto(`/work/${HIDDEN}`);
  expect(notFound?.status()).toBe(404);
  await shortcut(page);
  await expect(page).toHaveURL(`/edit/sign-in?next=%2Fedit%2Fwork%2F${HIDDEN}`);
  await expect(dialog(page)).toBeVisible();
  // Privacy: a plain ground. Not the title, not the case study's main, not a word of its content.
  await expect(page.locator("main")).toBeEmpty();
  expect(await page.content()).not.toContain(HIDDEN_TITLE);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("/");

  // Signed in, the 404 still answers the key and the editor opens straight away.
  await page.goto(`/edit/sign-in?next=%2Fedit%2Fwork%2F${HIDDEN}`);
  await dialog(page).getByLabel("Password").fill(TEST_PASSWORD);
  await dialog(page).getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL(`/edit/work/${HIDDEN}`, { timeout: 10_000 });
  await pastSheet(page);
  expect((await page.goto(`/work/${HIDDEN}`))?.status()).toBe(404);
  await shortcut(page);
  await expect(page).toHaveURL(`/edit/work/${HIDDEN}`);

  // It isn't public, so leaving goes home (the edit list's public side), never to its 404.
  await editorReady(page);
  await shortcut(page);
  await expect(page).toHaveURL("/");
});

test("on a phone: a tap on the scroll dot rides to the end of the page, and a hold still opens sign-in", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("html[data-edit-key=on]")).toBeAttached();
  const box = (await page.locator(".home-dot-hit").boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

  // The tap: past the story's second word, where it used to stop, all the way down.
  await page.touchscreen.tap(at.x, at.y);
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 5_000 }).toBeGreaterThan(844 * 1.2);
  await expect.poll(() => page.evaluate(() => scrollY >= document.documentElement.scrollHeight - innerHeight - 1), { timeout: 40_000 }).toBe(true);

  // The hold, from the top again.
  await page.evaluate(() => scrollTo(0, 0));
  await page.dispatchEvent(".home-dot-hit", "pointerdown", { pointerId: 7, pointerType: "touch", clientX: at.x, clientY: at.y });
  await expect(page).toHaveURL("/edit/sign-in?next=%2Fedit", { timeout: 10_000 });
  await expect(dialog(page)).toBeVisible();
  await context.close();
});
