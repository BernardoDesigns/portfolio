import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { chip, pastSheet } from "./chrome";

/**
 * A focus look is drawn only while the keyboard is in use (Bernardo, Dec 15 and 17): script may move focus into what
 * opens or loads, but nothing wears it after a press or on a fresh page. Read-only, on a sample study.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const idle = (page: Page) => page.evaluate(() => document.documentElement.hasAttribute("data-keys-idle"));
const canvasIdle = (page: Page) => page.frameLocator("iframe").locator("html").evaluate((html) => html.hasAttribute("data-keys-idle"));
/** The focused control in the bar, and how wide its underscore is drawn (0 to 1). */
const focusedTool = (page: Page) =>
  page.evaluate(() => {
    const at = document.activeElement as HTMLElement | null;
    const label = at?.closest(".editor-bar") ? at.querySelector(".editor-label") : null;
    if (!at || !label) return null;
    return { name: at.getAttribute("aria-label"), line: new DOMMatrix(getComputedStyle(label, "::after").transform).a };
  });

test("no focus look on load or after a press; the keyboard brings it back", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);

  // Each edit page, fresh: the page is marked idle, so nothing draws where focus is.
  for (const path of ["/edit", "/edit/photography", "/edit/work/sample-clinic-scheduling"]) {
    await page.goto(path);
    await expect(chip(page).locator(".editor-chip > button")).toBeVisible({ timeout: 20_000 });
    expect(await idle(page), path).toBe(true);
  }
  await expect(page.frameLocator("iframe").locator("[data-puck-dropzone]")).toBeAttached({ timeout: 20_000 });
  await expect.poll(() => canvasIdle(page)).toBe(true);

  // The bar opened from the dot by the pointer: focus moves to its first tool, which wears nothing. Not after Shift either
  // (the screenshot shortcut), which is what made Chromium draw it.
  await chip(page).locator(".editor-chip > button").click();
  await expect.poll(async () => (await focusedTool(page))?.name).toBe("Phone preview");
  await page.mouse.move(300, 300);
  await page.keyboard.press("Shift");
  await page.waitForTimeout(500);
  expect(await focusedTool(page)).toEqual({ name: "Phone preview", line: 0 });

  // Tab is keyboard use: the next tool shows where focus is.
  await page.keyboard.press("Tab");
  expect(await idle(page)).toBe(false);
  await expect.poll(async () => (await focusedTool(page))?.line).toBe(1);
  expect((await focusedTool(page))?.name).toBe("Tablet preview");

  // Any press puts the look away again.
  await page.mouse.click(300, 300);
  expect(await idle(page)).toBe(true);

  // The canvas is another window, kept in step: Tab pressed there can land in the bar, so both show where focus is,
  // and a press in either puts both away.
  await page.frameLocator("iframe").locator("body").press("Tab");
  expect(await idle(page)).toBe(false);
  expect(await canvasIdle(page)).toBe(false);
  await page.mouse.click(300, 300);
  expect(await idle(page)).toBe(true);
  expect(await canvasIdle(page)).toBe(true);
});

/** The outline drawn on the focused element, in px (0 when none). */
const ring = (page: Page) =>
  page.evaluate(() => {
    const style = document.activeElement ? getComputedStyle(document.activeElement) : null;
    return style && style.outlineStyle !== "none" ? parseFloat(style.outlineWidth) : 0;
  });

test("public pages too: a pressed control wears no ring at the next key, and Tab still shows the way", async ({ page }) => {
  for (const path of ["/", "/work", "/photography", "/work/sample-clinic-scheduling"]) {
    await page.goto(path);
    await expect(page.locator("html[data-edit-key]"), path).toBeAttached();
    expect(await idle(page), path).toBe(true);
  }

  // The theme switch, pressed: focus is on it. Shift alone (the screenshot shortcut) made Chromium ring it.
  const theme = page.locator("button.theme-switch").first();
  await theme.click();
  await page.keyboard.press("Shift");
  await page.waitForTimeout(300);
  expect(await theme.evaluate((button) => button === document.activeElement && button.matches(":focus-visible"))).toBe(true);
  expect(await ring(page)).toBe(0);

  // Tab is keyboard use: the next control is ringed.
  await page.keyboard.press("Tab");
  expect(await idle(page)).toBe(false);
  await expect.poll(() => ring(page)).toBeGreaterThan(0);

  // Any press puts it away again.
  await page.mouse.click(5, 5);
  expect(await idle(page)).toBe(true);
});
