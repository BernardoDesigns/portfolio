import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";
import { chip, fold, menu, pastSheet } from "./chrome";

/**
 * Four things Bernardo asked for on Dec 27, 2026: a password manager can fill the sign-in, the draft sheet seen before
 * the sign-in dialog does not come down again after the password, a study opened from a row in edit mode plays its
 * header in as the public page does, and the edit dot pins to the top center of a selected block. Nothing here saves.
 */
const SLUG = THROWAWAY.hidden;
const sheet = (page: Page) => page.locator(".draft-sheet");
const canvas = (page: Page) => page.frameLocator("iframe");
const dot = (page: Page) => page.locator(".pointer-dot");

test.use({ viewport: { width: 1280, height: 800 } });

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

test("the sign-in form gives a password manager a name and a password to file, and shows only the password", async ({ page }) => {
  await page.goto("/edit/sign-in");
  const form = page.locator(".editor-dialog form");
  const name = form.locator("input[autocomplete='username']");
  await expect(name).toHaveAttribute("name", "username");
  await expect(name).toHaveAttribute("type", "text");
  await expect(name).not.toHaveValue("");
  await expect(name).toBeHidden();
  const password = form.locator("input[autocomplete='current-password']");
  await expect(password).toHaveAttribute("name", "password");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toBeFocused();
  // The name comes before the password in the form, where a manager looks for it, and Tab never lands on it.
  expect(await form.evaluate((el) => [...el.querySelectorAll("input")].map((input) => input.name))).toEqual(["username", "password"]);
  await expect(page.getByRole("textbox")).toHaveCount(1);
});

test("the sheet seen on the way to the sign-in dialog does not come down again after the password", async ({ page }) => {
  // A browser that has edited before, signed out: the key lowers the sheet over the public page, then sign-in asks.
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("edit-known", "1"));
  await expect(page.locator("html")).toHaveAttribute("data-edit-key", "on");
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(sheet(page)).toHaveAttribute("data-way", "in");
  await expect(page).toHaveURL(/\/edit\/sign-in/, { timeout: 10_000 });
  await expect(sheet(page)).toHaveCount(0);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  // The editor is up and takes a press, and no sheet came down over it.
  await expect(chip(page)).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(600);
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("draft-sheet-seen"))).toBeNull();
});

test("a study opened from an index row in edit mode drains the list, then its headline slides in and the rest fades in", async ({ page }) => {
  await signIn(page);
  const row = page.locator(`a[href='/edit/work/${SLUG}']`).first();
  await row.click();
  // The list drains before the page goes, as the public index does.
  await expect(page.locator("[data-case-drain]")).toHaveCount(1);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  const root = canvas(page).locator("html");
  await expect(root).toHaveAttribute("data-case-open", "", { timeout: 20_000 });
  // While the mark is on, the headline is sliding and fading in and the rest of the header fades in after it: the
  // public page's own keyframes, read off the running animations.
  const running = await canvas(page).locator(".case-header").evaluate((header) => {
    const names = (el: Element) => el.getAnimations().map((animation) => (animation as CSSAnimation).animationName);
    return { h1: names(header.querySelector(":scope > h1")!), rest: [...header.children].filter((el) => el.tagName !== "H1").map(names) };
  });
  expect(running.h1.sort()).toEqual(["case-fade", "case-slide"]);
  expect(running.rest.length).toBeGreaterThan(0);
  for (const names of running.rest) expect(names).toEqual(["case-fade"]);
  // The public page's own values, with no wait for a drain that is already over.
  const h1 = canvas(page).locator(".case-header > h1");
  await expect(root).not.toHaveAttribute("data-case-open", "", { timeout: 5000 });
  await expect(h1).toHaveCSS("opacity", "1");
  await expect(h1).toHaveCSS("translate", "none");
  // Only a row does it: the same editor loaded again plays nothing.
  await page.reload();
  await expect(canvas(page).locator(".case-header > h1")).toBeVisible({ timeout: 20_000 });
  await expect(canvas(page).locator("html")).not.toHaveAttribute("data-case-open", "");
  expect(await canvas(page).locator(".case-header > h1").evaluate((el) => el.getAnimations().length)).toBe(0);
});

test("the edit dot pins to the top center of the selected block and goes back to the mouse when it is let go", async ({ page }) => {
  await signIn(page);
  await page.goto(`/edit/work/${SLUG}`);
  const block = canvas(page).locator("[data-puck-dropzone] .editor-block").first();
  await expect(block).toBeVisible({ timeout: 20_000 });
  await block.scrollIntoViewIfNeeded();
  const box = (await block.boundingBox())!;
  // Over the block the mouse wears the dot.
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 3 });
  await expect(dot(page)).toBeVisible();
  // Selected from its Tab stop, so no caret opens in its text: the dot leaves the mouse for the frame's top center.
  await block.locator("> .editor-pick").focus();
  await page.keyboard.press("Enter");
  const frame = canvas(page).locator(".editor-frame");
  await expect(frame).toHaveCount(1);
  await expect(canvas(page).locator("html")).toHaveAttribute("data-edit-pinned", "");
  const pinned = async () => {
    const at = (await frame.boundingBox())!;
    const on = (await dot(page).boundingBox())!;
    return { dx: Math.abs(on.x + on.width / 2 - (at.x + at.width / 2)), dy: Math.abs(on.y + on.height / 2 - at.y) };
  };
  await expect.poll(pinned, { timeout: 5000 }).toEqual({ dx: expect.closeTo(0, 0), dy: expect.closeTo(0, 0) });
  // The mouse moves on and the dot stays; the browser's own pointer is back, over the block too.
  await page.mouse.move(box.x + 200, box.y + box.height / 2 + 10, { steps: 4 });
  await expect.poll(pinned).toEqual({ dx: expect.closeTo(0, 0), dy: expect.closeTo(0, 0) });
  expect(await block.locator("> .editor-pick + *").evaluate((el) => getComputedStyle(el).cursor)).not.toBe("none");
  // Clear of the corner points and the handle at the left edge.
  const clear = await canvas(page).locator(".editor-frame").evaluate((el) => {
    const mid = el.getBoundingClientRect();
    const [x, y] = [mid.left + mid.width / 2, mid.top];
    return [...el.querySelectorAll<HTMLElement>(".editor-handle, .editor-point")].every((control) => {
      const hit = control.getBoundingClientRect();
      return x + 16 < hit.left || x - 16 > hit.right || y + 16 < hit.top || y - 16 > hit.bottom;
    });
  });
  expect(clear).toBe(true);
  // It stays on the block as the page scrolls.
  await canvas(page).locator("html").evaluate(() => window.scrollBy(0, 60));
  await expect.poll(pinned, { timeout: 5000 }).toEqual({ dx: expect.closeTo(0, 0), dy: expect.closeTo(0, 0) });
  // Let go: the pin is off, and the dot is the mouse's again over what a click would edit.
  await fold(page);
  await expect(menu(page)).toHaveCount(0);
  await expect(canvas(page).locator("html")).not.toHaveAttribute("data-edit-pinned", "");
  await page.mouse.move(box.x + 80, box.y + box.height / 2 - 50, { steps: 3 });
  const spot = async () => {
    const on = await dot(page).boundingBox();
    return on ? Math.round(on.x + on.width / 2) : null;
  };
  await expect(dot(page)).toBeVisible();
  await expect.poll(spot, { timeout: 5000 }).toBe(Math.round(box.x + 80));
});
