import { LINE_END, chip, fold, menu, pageTools, status, pastSheet, publishesStudies } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { THROWAWAY, TEST_PASSWORD } from "./playwright.config";

const SLUG = "sample-clinic-scheduling";
const PUBLISHED = "Front desks were booking by memory";

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** Replaces the text of the canvas heading that currently reads `from`. Puck makes it editable on hover/focus. */
async function retype(page: Page, from: string, to: string) {
  const field = page.frameLocator("iframe").locator("h2", { hasText: from }).locator("[contenteditable]");
  await field.click();
  await expect(field).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(to);
}

const heading = (page: Page, text: string) => page.frameLocator("iframe").locator("h2", { hasText: text });
/** The bar's save status: Saved · draft, Saving, Unpublished changes, Live, Not saved. */
/** Lets go of the text and its block, so nothing is selected. */
async function toPage(page: Page) {
  await fold(page);
}
async function saved(page: Page) {
  await toPage(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}
const publishButton = (page: Page) => chip(page).getByRole("button", { name: /^Publish(ing)?$/ });
/** The one layer under the bar. */
const layer = (page: Page) => page.locator(".editor-layer");

publishesStudies(test);

test("type → autosave → reload → a second tab conflicts → preview shows the draft, signed out doesn't → discard",async ({ page, browser, context }) => {
  await signIn(page);
  // By its address, exactly: a copy of the sample (sample-clinic-scheduling-copy) may be in the list too.
  await page.locator(`a[href="/edit/work/${SLUG}"]`).click();
  // Chromeless: the bar and the canvas, none of Puck's panels.
  await pageTools(page);
  await expect(page.getByRole("button", { name: "Toggle left sidebar" })).toHaveCount(0);
  await expect(status(page)).toHaveText("Live");
  await pageTools(page);
  await expect(publishButton(page)).toHaveAttribute("aria-disabled", "true");

  // The next/font classes reach the iframe's <html>, so the canvas has the site's fonts.
  await expect(heading(page, PUBLISHED)).toBeVisible({ timeout: 20_000 });
  const fonts = (await page.locator("html").getAttribute("class"))!.split(" ").filter(Boolean);
  expect(fonts.length).toBeGreaterThan(0);
  for (const name of fonts) await expect(page.frameLocator("iframe").locator("html")).toHaveClass(new RegExp(`\\b${name}\\b`));
  // The canvas keeps the public layout's <main>.
  await expect(page.frameLocator("iframe").locator("main.seam.case-study")).toBeAttached();

  // Type, wait: autosave about 2s after the last key. Right after the last key the bar says Saving; then it saves.
  await retype(page, PUBLISHED, "Saved by autosave");
  await toPage(page);
  await expect(status(page)).toHaveText("Saving");
  await saved(page);

  // Rich text on the canvas: type at the end of the first paragraph, saved with Cmd/Ctrl-S from inside the iframe.
  // Puck mounts the Tiptap editor lazily, so wait for the live one (not the fallback) before clicking into it.
  const rich = page.frameLocator("iframe").locator(".ProseMirror[contenteditable=true]", { hasText: "Staff juggled three calendars" });
  await rich.locator("p", { hasText: "Staff juggled" }).click();
  await page.keyboard.press(LINE_END);
  await page.keyboard.type(" Typed in rich text.");
  await expect(rich).toContainText("Typed in rich text.");
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith(`/edit/work/${SLUG}`)), page.keyboard.press("ControlOrMeta+S")]);
  await saved(page);
  // Publishing itself is the loop test's: here the draft has more to do.
  await pageTools(page);
  await expect(publishButton(page)).not.toHaveAttribute("aria-disabled");

  await page.reload();
  await expect(status(page)).toHaveText("Unpublished changes");
  await expect(heading(page, "Saved by autosave")).toBeVisible({ timeout: 20_000 });
  await expect(page.frameLocator("iframe").getByText("Typed in rich text.")).toBeVisible();

  // A second tab saves first. This tab's next save must not overwrite it.
  const other = await context.newPage();
  await other.goto(`/edit/work/${SLUG}`);
  await retype(other, "Saved by autosave", "Saved by the other tab");
  await other.keyboard.press("ControlOrMeta+S");
  await saved(other);

  await retype(page, "Saved by autosave", "Saved by this tab");
  await page.keyboard.press("ControlOrMeta+S");
  await toPage(page);
  await expect(status(page)).toHaveText("Not saved");
  await expect(layer(page)).toHaveText(/^The stored draft changed since this page opened.*Nothing was overwritten\./);
  // A plain retry can't pass a conflict, so Retry points at the choice.
  await (await pageTools(page)).getByRole("button", { name: "Not saved · Retry" }).click();
  await expect(layer(page).getByRole("button", { name: "Keep mine" })).toBeFocused();
  await layer(page).getByRole("button", { name: "Load the newer draft" }).click();
  await expect(heading(page, "Saved by the other tab")).toBeVisible({ timeout: 20_000 });

  // Preview, from the Page button: the public page, in Draft Mode, shows the saved draft; one link leaves it.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  const [preview] = await Promise.all([context.waitForEvent("page"), layer(page).getByRole("menuitem", { name: "Preview" }).click()]);
  // Preview opens its own tab and closes the menu; edit mode stays.
  await expect(layer(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
  await expect(preview).toHaveURL(`/work/${SLUG}`);
  await expect(preview.getByText("Draft preview.")).toBeVisible();
  await expect(preview.locator("h2", { hasText: "Saved by the other tab" })).toBeVisible();
  const bypass = (await context.cookies()).find((c) => c.name === "__prerender_bypass");
  expect(bypass).toBeDefined();
  await preview.getByRole("link", { name: "Exit preview" }).click();
  await expect(preview.locator("h2", { hasText: PUBLISHED })).toBeVisible();
  await expect(preview.getByText("Draft preview.")).toHaveCount(0);
  // The menu is the page's: selecting a block shuts it, and Page opens and closes it.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await expect(layer(page).getByRole("menuitem", { name: "Preview" })).toBeVisible();
  await heading(page, "Saved by the other tab").click();
  await expect(layer(page)).toHaveCount(0);
  await expect(menu(page)).toHaveAttribute("aria-label", "Block tools");
  await toPage(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await expect(layer(page).getByRole("menuitem", { name: "Preview" })).toBeVisible();
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await expect(layer(page)).toHaveCount(0);

  // Signed out, even holding the Draft Mode cookie, the public page shows only what's published.
  const stranger = await browser.newContext({ baseURL: `http://localhost:3200` });
  await stranger.addCookies([bypass!]);
  const outside = await stranger.newPage();
  await outside.goto(`/work/${SLUG}`);
  await expect(outside.locator("h2", { hasText: PUBLISHED })).toBeVisible();
  await expect(outside.getByText("Saved by the other tab")).toHaveCount(0);
  await expect(outside.getByText("Draft preview.")).toHaveCount(0);
  await stranger.close();

  // Discard: asked once, then a fresh editor on the published page. An edit right before it must not bring it back.
  await other.close();
  await retype(page, "Saved by the other tab", "Typed just before discarding");
  await toPage(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await layer(page).getByRole("menuitem", { name: "Discard draft…" }).click();
  await expect(layer(page)).toContainText("Your unpublished changes will be lost.");
  // Esc on the question goes back to the menu, on the item that asked, rather than leaving edit mode.
  await page.keyboard.press("Escape");
  await expect(layer(page).getByRole("menuitem", { name: "Discard draft…" })).toBeFocused();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
  await page.keyboard.press("Enter");
  await layer(page).getByRole("button", { name: "Discard draft", exact: true }).click();
  await expect(heading(page, PUBLISHED)).toBeVisible({ timeout: 20_000 });
  await expect(status(page)).toHaveText("Live", { timeout: 15_000 });
  await page.waitForTimeout(3000); // past the autosave delay: the draft is still gone (the mechanism is unit-tested)
  await page.reload();
  await expect(status(page)).toHaveText("Live");
});

// A throwaway study, never a sample: publishing writes it to the temp published folder.
const LOOP = THROWAWAY.loop;

test("the whole loop: type inline → saved → reload keeps it → publish → Live → a stale tab's publish conflicts", async ({ page, context }) => {
  await signIn(page);
  // Opened before anything is published, so it starts from the version about to be replaced.
  const stale = await context.newPage();
  await stale.goto(`/edit/work/${LOOP}`);
  await expect(heading(stale, PUBLISHED)).toBeVisible({ timeout: 20_000 });

  // Inline typing on the canvas: the heading is a contentEditable field with no marks, so its block's tools stay up.
  await page.goto(`/edit/work/${LOOP}`);
  await retype(page, PUBLISHED, "Published by the loop");
  await expect(menu(page)).toHaveAttribute("aria-label", "Block tools");
  await expect(page.getByRole("button", { name: "Bold" })).toHaveCount(0);
  await saved(page);
  await page.reload();
  await expect(heading(page, "Published by the loop")).toBeVisible({ timeout: 20_000 });

  await pageTools(page);
  await publishButton(page).click();
  await pageTools(page);
  // The pointer is still on the button, so it offers Stop (publish-stop.e2e.ts); left alone, the build goes on.
  await expect(chip(page).getByRole("button", { name: "Stop publishing" })).toBeVisible();
  // The fs fake has nothing to build, so the first ask, 5 s on, says Live.
  await expect(status(page)).toHaveText("Live", { timeout: 25_000 });
  // No note over the page: the button's Published is the news.
  await expect(layer(page)).toHaveCount(0);
  // Published shows for a beat, then the bar folds to its dot; a press on the dot brings it back.
  await expect(chip(page)).not.toHaveAttribute("data-open", { timeout: 5_000 });
  await pageTools(page);
  await expect(publishButton(page)).toHaveAttribute("aria-disabled", "true");

  await retype(stale, PUBLISHED, "Typed on a stale page");
  await saved(stale);
  await pageTools(stale);
  await publishButton(stale).click();
  await expect(layer(stale)).toHaveText(/^The published version changed since you started\./, { timeout: 20_000 });
});
