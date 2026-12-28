import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";
import { chip, fold, menu, pastSheet } from "./chrome";

/**
 * Four things Bernardo asked for on Dec 27, 2026: a password manager can fill the sign-in, the draft sheet seen before
 * the sign-in dialog does not come down again after the password, a study opened from a row in edit mode plays its
 * header in as the public page does, and a selected block wears a pinned edit dot at its top center. Nothing here saves.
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
  // A second sheet would clear by itself after its 3 seconds, and a look at the end would miss it. So every sheet put on
  // the page from here on is counted. The way in from the dialog loads no new document, so the count lasts.
  await page.evaluate(() => {
    const seen = window as unknown as { sheets?: number };
    seen.sheets = 0;
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes)
        for (const node of addedNodes) if (node instanceof Element && node.matches(".draft-sheet")) seen.sheets! += 1;
    }).observe(document.body, { childList: true });
  });
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  // The editor is up and takes a press, and no sheet came down over it on the way.
  await expect(chip(page)).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => (window as unknown as { sheets?: number }).sheets)).toBe(0);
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

test("a selected block wears a pinned edit dot at its top center, the mouse keeps its own dot, and pin and menu stay on the block through a scroll", async ({ page }) => {
  await signIn(page);
  await page.goto(`/edit/work/${SLUG}`);
  const block = canvas(page).locator("[data-puck-dropzone] .editor-block").first();
  await expect(block).toBeVisible({ timeout: 20_000 });
  await block.scrollIntoViewIfNeeded();
  // Selected from its Tab stop, so no caret opens in its text.
  await block.locator("> .editor-pick").focus();
  await page.keyboard.press("Enter");
  const frame = canvas(page).locator(".editor-frame");
  const pin = frame.locator("> .editor-pin");
  await expect(pin).toBeVisible();
  await expect(menu(page)).toBeVisible();
  // The pin is the frame's own: its center is on the middle of the frame's top edge, clear of the points and the handle.
  const seat = () =>
    frame.evaluate((el) => {
      const [at, on] = [el.getBoundingClientRect(), el.querySelector(".editor-pin")!.getBoundingClientRect()];
      const [x, y] = [on.left + on.width / 2, on.top + on.height / 2];
      const clear = [...el.querySelectorAll<HTMLElement>(".editor-handle, .editor-point")].every((control) => {
        const hit = control.getBoundingClientRect();
        return on.right < hit.left || on.left > hit.right || on.bottom < hit.top || on.top > hit.bottom;
      });
      // The frame's box starts at the outer edge of its 2px outline, and the pin's center is on the outline's middle.
      return { dx: Math.round(x - (at.left + at.width / 2)) || 0, dy: Math.round(y - at.top) - 1, clear, size: Math.round(on.width) };
    });
  await expect.poll(seat, { timeout: 5000 }).toEqual({ dx: 0, dy: 0, clear: true, size: 32 });
  // The mouse still wears the edit dot, over the selected block too (Bernardo, Dec 27, 2026: "always").
  const box = (await block.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.move(box.x + 80, box.y + box.height / 2, { steps: 3 });
  await expect(dot(page)).toBeVisible();
  const spot = async () => {
    const on = await dot(page).boundingBox();
    return on ? Math.round(on.x + on.width / 2) : null;
  };
  await expect.poll(spot, { timeout: 5000 }).toBe(Math.round(box.x + 80));
  expect(await block.locator("> .editor-pick + *").evaluate((el) => getComputedStyle(el).cursor)).toBe("none");
  // A scroll: the menu is placed again inside the scroll event itself, so it is never a frame behind its block.
  const gap = async (scroll: number) => {
    const inFrame = page.frames().find((each) => each !== page.mainFrame())!;
    return inFrame.evaluate(
      (by) =>
        new Promise<number>((done) => {
          const read = () => window.parent.document.querySelector(".editor-pointer")!.getBoundingClientRect().top - document.querySelector(".editor-frame")!.getBoundingClientRect().bottom;
          if (!by) return done(read());
          window.addEventListener("scroll", () => done(read()), { once: true });
          window.scrollBy(0, by);
        }),
      scroll,
    );
  };
  const before = await gap(0);
  expect(await gap(48)).toBeCloseTo(before, 0);
  expect(await gap(-31)).toBeCloseTo(before, 0);
  expect(await seat()).toEqual({ dx: 0, dy: 0, clear: true, size: 32 });
  // Let go: the pin goes with the frame.
  await fold(page);
  await expect(menu(page)).toHaveCount(0);
  await expect(canvas(page).locator(".editor-pin")).toHaveCount(0);
});

test("a field that opens the menu with no frame wears the pin too, and a wheel scroll moves page, pin and menu as one", async ({ page }) => {
  await signIn(page);
  await page.goto(`/edit/work/${SLUG}`);
  // The header's summary: rich text, so it opens the text tools, and the header draws no frame around it.
  const summary = canvas(page).locator(".case-header .ProseMirror[contenteditable=true]").first();
  await expect(summary).toBeVisible({ timeout: 20_000 });
  await summary.click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  await expect(canvas(page).locator(".editor-frame")).toHaveCount(0);
  const pin = canvas(page).locator("body > .editor-pin[data-field]");
  await expect(pin).toBeVisible();
  const inFrame = () => page.frames().find((each) => each !== page.mainFrame())!;
  // Its center is on the middle of the field's dashed top line, 4px above the field's edge.
  const seat = () =>
    inFrame().evaluate(() => {
      const field = document.querySelector(".case-header .ProseMirror[contenteditable=true]")!.getBoundingClientRect();
      const on = document.querySelector("body > .editor-pin[data-field]")!.getBoundingClientRect();
      const bar = window.parent.document.querySelector(".editor-pointer")!.getBoundingClientRect();
      return { dx: Math.round(on.left + on.width / 2 - (field.left + field.width / 2)) || 0, dy: Math.round(on.top + on.height / 2 - (field.top - 4)) || 0, gap: Math.round(bar.top - field.bottom) };
    });
  await expect.poll(seat).toMatchObject({ dx: 0, dy: 0 });
  const { gap } = await seat();
  // A wheel over the page: the scroll is made by the editor, in step with the menu, and the browser's own is called off.
  await inFrame().evaluate(() => {
    const kept = ((window as unknown as { __wheels: boolean[] }).__wheels = [] as boolean[]);
    window.addEventListener("wheel", (event) => kept.push(event.defaultPrevented));
  });
  const box = (await summary.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 10);
  const from = await inFrame().evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 90);
  await expect.poll(() => inFrame().evaluate(() => window.scrollY)).toBe(from + 90);
  expect(await inFrame().evaluate(() => (window as unknown as { __wheels: boolean[] }).__wheels)).toEqual([true]);
  expect(await seat()).toEqual({ dx: 0, dy: 0, gap });
  // Let go of the field: the pin goes with the menu.
  await fold(page);
  await expect(canvas(page).locator(".editor-pin")).toHaveCount(0);
});
