import fs from "node:fs";
import path from "node:path";
import { chip, fold, pageTools, status, pastSheet, publishesStudies } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// A throwaway study, never a sample. The fs store's build says Live 5 s after a publish, and its stop always stops.
const SLUG = THROWAWAY.stop;
const stop = (page: Page) => chip(page).getByRole("button", { name: "Stop publishing" });
const publishing = (page: Page) => chip(page).getByRole("button", { name: "Publishing. Press for Stop" });
const publish = (page: Page) => chip(page).getByRole("button", { name: "Publish", exact: true });
const note = (page: Page) => page.locator(".editor-layer");
const published = () => fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${SLUG}.json`), "utf8");

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** Retypes the study's first heading, whatever it says now, and waits for the draft. */
async function retype(page: Page, to: string) {
  const field = page.frameLocator("iframe").locator("h2 [contenteditable]").first();
  await field.click();
  await expect(field).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(to);
  await fold(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

publishesStudies(test);

test("Stop shows right after Publish, follows the pointer, stops the build, and the fix publishes", async ({ page }) => {
  await signIn(page);
  await page.goto(`/edit/work/${SLUG}`);
  await retype(page, "A headline with a tpyo");
  await pageTools(page);
  await publish(page).click();
  // The pointer hasn't moved: the same button now says Stop.
  await expect(stop(page)).toBeVisible();
  const box = (await stop(page).boundingBox())!;
  // Off the button it says Publishing, at the same width; back on it, Stop.
  await page.mouse.move(box.x - 200, box.y - 200);
  await expect(publishing(page)).toBeVisible();
  expect((await publishing(page).boundingBox())!.width).toBe(box.width);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(stop(page)).toBeVisible();
  await stop(page).click();
  await expect(note(page)).toHaveText("Stopped. The site still shows the last version.");
  await expect(status(page)).toHaveText("Unpublished changes");
  await pageTools(page);
  await expect(publish(page)).toHaveAttribute("aria-disabled", "true");
  // Stopped, so the build is no longer followed: nothing says Live later.
  await page.waitForTimeout(6000);
  await expect(status(page)).toHaveText("Unpublished changes");

  // The fix is a new draft, and the stopped note goes as it is typed. Its publish runs through.
  await retype(page, "A headline with a typo fixed");
  await expect(note(page)).toHaveCount(0);
  await pageTools(page);
  await publish(page).click();
  await expect(stop(page)).toBeVisible();
  await expect(status(page)).toHaveText("Live", { timeout: 25_000 });
  expect(published()).toContain("A headline with a typo fixed");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("Stop gives way to Publishing after 3 s or a tap outside, and the second tap stops", async ({ page }) => {
    await signIn(page);
    await page.goto(`/edit/work/${SLUG}`);
    await retype(page, "Stopped from a phone");
    await pageTools(page);
    await publish(page).tap();
    await expect(stop(page)).toBeVisible();
    // Left alone for 3 s, it says Publishing again.
    await expect(publishing(page)).toBeVisible({ timeout: 4000 });
    // A tap brings Stop back; a tap elsewhere (Page, which opens its menu and is then shut again) puts it away at once.
    await publishing(page).tap();
    await expect(stop(page)).toBeVisible();
    await chip(page).getByRole("button", { name: "Page" }).tap();
    await expect(publishing(page)).toBeVisible({ timeout: 1000 });
    await chip(page).getByRole("button", { name: "Page" }).tap();
    // First tap: Stop. Second tap: stopped.
    await publishing(page).tap();
    await stop(page).tap();
    await expect(note(page)).toHaveText("Stopped. The site still shows the last version.");
    await expect(status(page)).toHaveText("Unpublished changes");
  });
});
