import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

const SLUG = "sample-clinic-scheduling";
const PUBLISHED = "Front desks were booking by memory";

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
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
const saved = (page: Page) => expect(page.locator("#save-status")).toHaveText(/^Saved at \d/, { timeout: 15_000 });

test("type → autosave → reload → a second tab conflicts → preview shows the draft, signed out doesn't → discard",async ({ page, browser, context }) => {
  await signIn(page);
  await page.getByRole("link", { name: SLUG }).click();
  await expect(page.locator("#save-status")).toHaveText("No changes yet. Opened from the published page.");
  await expect(page.locator("#publish-status")).toHaveText("Published");
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);

  // The next/font classes reach the iframe's <html>, so the canvas has the site's fonts.
  await expect(heading(page, PUBLISHED)).toBeVisible({ timeout: 20_000 });
  const fonts = (await page.locator("html").getAttribute("class"))!.split(" ").filter(Boolean);
  expect(fonts.length).toBeGreaterThan(0);
  for (const name of fonts) await expect(page.frameLocator("iframe").locator("html")).toHaveClass(new RegExp(`\\b${name}\\b`));

  // Type, wait: autosave about 2s after the last key.
  // Right after the last key the line says it isn't saved yet; then it saves by itself, no key pressed.
  await retype(page, PUBLISHED, "Saved by autosave");
  await expect(page.locator("#save-status")).toHaveText("Not saved yet.");
  await saved(page);

  // Rich text on the canvas: type at the end of the first paragraph, saved with Cmd/Ctrl-S from inside the iframe.
  // Puck mounts the Tiptap editor lazily, so wait for the live one (not the fallback) before clicking into it.
  const rich = page.frameLocator("iframe").locator(".ProseMirror[contenteditable=true]", { hasText: "Staff juggled three calendars" });
  await rich.locator("p", { hasText: "Staff juggled" }).click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Typed in rich text.");
  await expect(rich).toContainText("Typed in rich text.");
  // The status already reads "Saved at": wait for this save's own answer from the server instead.
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith(`/edit/work/${SLUG}`)), page.keyboard.press("ControlOrMeta+S")]);
  await saved(page);
  await expect(page.locator("#publish-status")).toHaveText("Unpublished changes");
  // Publishing itself is media.e2e.ts's last step: here the draft has more to do.
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("No changes yet. Opened from the draft.");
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
  await expect(page.locator("#save-status")).toHaveText(/^The stored draft changed since this page opened.*Nothing was overwritten\.$/);
  await page.getByRole("button", { name: "Load the newer draft" }).click();
  await expect(heading(page, "Saved by the other tab")).toBeVisible({ timeout: 20_000 });

  // Preview: the public page, in Draft Mode, shows the saved draft; one link leaves it.
  const [preview] = await Promise.all([context.waitForEvent("page"), page.getByRole("link", { name: "Preview" }).click()]);
  await expect(preview).toHaveURL(`/work/${SLUG}`);
  await expect(preview.getByText("Draft preview.")).toBeVisible();
  await expect(preview.locator("h2", { hasText: "Saved by the other tab" })).toBeVisible();
  const bypass = (await context.cookies()).find((c) => c.name === "__prerender_bypass");
  expect(bypass).toBeDefined();
  await preview.getByRole("link", { name: "Exit preview" }).click();
  await expect(preview.locator("h2", { hasText: PUBLISHED })).toBeVisible();
  await expect(preview.getByText("Draft preview.")).toHaveCount(0);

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
  await page.getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("button", { name: "Delete draft" }).click();
  await expect(page.locator("#save-status")).toHaveText("No changes yet. Opened from the published page.", { timeout: 15_000 });
  await expect(heading(page, PUBLISHED)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Discard draft" })).toHaveCount(0);
  await expect(page.locator("#publish-status")).toHaveText("Published");
  await page.waitForTimeout(3000); // past the autosave delay: the draft is still gone (the mechanism is unit-tested)
  await page.reload();
  await expect(page.locator("#save-status")).toHaveText("No changes yet. Opened from the published page.");
});

// Runs after the test above, in the same worker: it ends with no draft and the published page untouched.
test("the whole loop: type inline → saved → reload keeps it → publish → Live → a stale tab's publish conflicts", async ({ page, context }) => {
  await signIn(page);
  // Opened before anything is published, so it starts from the version about to be replaced.
  const stale = await context.newPage();
  await stale.goto(`/edit/work/${SLUG}`);
  await expect(heading(stale, PUBLISHED)).toBeVisible({ timeout: 20_000 });

  // Inline typing on the canvas: the heading is a contentEditable field (the C5 carry).
  await page.goto(`/edit/work/${SLUG}`);
  await retype(page, PUBLISHED, "Published by the loop");
  await saved(page);
  await page.reload();
  await expect(heading(page, "Published by the loop")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator("#publish-check")).toHaveText("Published. Building…", { timeout: 20_000 });
  await expect(page.locator("#publish-status")).toHaveText("Published");
  // The fs fake has nothing to build, so the first ask, 5 s on, says Live.
  await expect(page.locator("#publish-check")).toHaveText("Published. Live. Open the live page", { timeout: 15_000 });
  await expect(page.getByRole("link", { name: "Open the live page" })).toHaveAttribute("href", `/work/${SLUG}`);

  await retype(stale, PUBLISHED, "Typed on a stale page");
  await saved(stale);
  await stale.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(stale.locator("#publish-check")).toHaveText(/^The published version changed since you started\./, { timeout: 20_000 });
});
