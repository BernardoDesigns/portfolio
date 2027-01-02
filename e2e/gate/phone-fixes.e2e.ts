import { devices, expect, test, type Page } from "@playwright/test";
import { chip, menu, pastSheet } from "./chrome";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";

/**
 * Bernardo's phone, Dec 29, 2026: Set link did nothing, the text tools lay over the block he was typing in, his
 * phone's own bar covered the publish dot, and Back to top showed on a page he had not scrolled. Chromium has no
 * phone keyboard and no iOS bar, so what is tested here is what the page does for them: the part of the window in
 * view is made smaller the way a keyboard that resizes the window makes it. Edits a throwaway study's draft only.
 */
const EDIT = `/edit/work/${THROWAWAY.phone}`;
const PUBLIC = "/work/sample-clinic-scheduling";
const canvas = (page: Page) => page.frameLocator("iframe");
const firstText = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror").first();
const { defaultBrowserType: _engine, ...iphone } = devices["iPhone 13"];
test.use(iphone);
test.describe.configure({ mode: "serial" });

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** Taps into the first text block and waits for its tools. */
async function typeIn(page: Page) {
  const text = firstText(page);
  await text.scrollIntoViewIfNeeded();
  const at = (await text.boundingBox())!;
  await page.touchscreen.tap(at.x + 40, at.y + 12);
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  return text;
}

test("Set link takes an address typed the way people say it, with no https://", async ({ page }) => {
  await signIn(page);
  await page.goto(EDIT);
  const text = await typeIn(page);
  await page.keyboard.press("Shift+End");
  await page.waitForTimeout(400);
  await menu(page).getByRole("button", { name: "Link" }).click();
  const address = page.getByLabel("Link address");
  await address.fill("www.github.com/someone");
  await page.getByRole("button", { name: "Set link" }).tap();
  await expect(text.locator('a[href="https://www.github.com/someone"]')).toHaveCount(1);
  await expect(address).toBeHidden();
  // What is no address at all is still refused, in words.
  await menu(page).getByRole("button", { name: "Link" }).click();
  await address.fill("just words");
  await page.getByRole("button", { name: "Set link" }).tap();
  await expect(page.locator(".editor-layer").getByRole("alert")).toHaveText("Use an http or https address, a mailto: address, or a path on this site.");
});

test("once a field is typed in, the publish dot parks above the phone's own bar, and stays there after", async ({ page }) => {
  await signIn(page);
  await page.goto(EDIT);
  await expect(firstText(page)).toBeVisible();
  await expect(chip(page)).toHaveCSS("bottom", "16px");
  await typeIn(page);
  await expect(page.locator("html")).toHaveAttribute("data-touch-typing", "");
  await expect(chip(page)).toHaveCSS("bottom", "88px");
  // Bernardo, Jan 2, 2027: the field let go, the keyboard gone, and his phone's bar still over the dot. The page
  // cannot see that bar, so the dot stays clear of it.
  await firstText(page).evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(page.locator("html")).not.toHaveAttribute("data-touch-typing", "");
  await expect(page.locator("html")).toHaveAttribute("data-touch-typed", "");
  await expect(chip(page)).toHaveCSS("bottom", "88px");
  // The Top dot keeps its place over the lifted dot, clear of it (Bernardo, Jan 2, 2027: the lifted dot lay on it).
  await canvas(page).locator("body").evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight / 2, behavior: "instant" }));
  const top = canvas(page).locator(".back-to-top[data-shown] .back-to-top-dot");
  await expect(top).toBeVisible();
  await expect
    .poll(async () => {
      const [over, under] = [(await top.boundingBox())!, (await chip(page).boundingBox())!];
      return Math.round(under.y - (over.y + over.height));
    })
    // The air it has with the dot down too: both went up by the same 72px.
    .toBe(10);
  // A field of this window's own counts as one in the canvas does: the address asked by the text tools.
  await typeIn(page);
  await menu(page).getByRole("button", { name: "Link" }).click();
  await expect(page.getByLabel("Link address")).toBeFocused();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(page.locator("html")).toHaveAttribute("data-touch-typing", "");
  // A page opened afresh starts with the dot down.
  await page.reload();
  await expect(firstText(page)).toBeVisible();
  await expect(chip(page)).toHaveCSS("bottom", "16px");
});

/**
 * Bernardo's phone, Jan 2, 2027: with a word selected, iOS's Cut, Copy, Paste bar lay over the text tools under the
 * block, and after a tap outside, iOS's arrows-and-tick bar stayed up with a dead tick. Chromium draws neither bar, so
 * what is tested is what the page does: with words selected the tools leave the block's side for the top of the view,
 * and a tap outside takes focus from the field, from the canvas's frame, and leaves nothing of its own behind.
 */
test("with words selected by touch the tools dock at the top of the view, and a tap outside lets every field go", async ({ page }) => {
  await signIn(page);
  await page.goto(EDIT);
  const text = await typeIn(page);
  const beside = (await menu(page).boundingBox())!;
  const block = (await text.boundingBox())!;
  // A caret only: the tools are beside the block, as before.
  expect(beside.y >= block.y + block.height || beside.y + beside.height <= block.y).toBe(true);
  await page.keyboard.press("Shift+End");
  // Docked: at the top of the view with room under it for the phone's bar, or at the view's foot.
  const frame = (await page.locator("iframe").boundingBox())!;
  const tall = page.viewportSize()!.height;
  const docked = async () => {
    const words = await text.evaluate((el) => el.ownerDocument.getSelection()!.getRangeAt(0).getBoundingClientRect().top);
    const at = (await menu(page).boundingBox())!;
    const roof = at.y < 24 && at.y + at.height <= words + frame.y - 56;
    const floor = at.y + at.height > tall - 24 && at.y >= words + frame.y + 56;
    return roof || floor;
  };
  await expect.poll(docked).toBe(true);
  // The caret again: back beside the block.
  await page.keyboard.press("ArrowRight");
  await expect.poll(docked).toBe(false);
  // A tap on the ground.
  const title = (await canvas(page).locator(".case-header h1").first().boundingBox())!;
  await page.touchscreen.tap(title.x + title.width - 6, title.y + 4);
  await expect(page.locator("html")).not.toHaveAttribute("data-touch-typing", "");
  await expect.poll(() => text.evaluate((el) => [el.ownerDocument.activeElement?.tagName, el.ownerDocument.getSelection()?.isCollapsed ?? true])).toEqual(["BODY", true]);
  await expect.poll(() => page.evaluate(() => [document.activeElement?.tagName === "INPUT", document.querySelectorAll("body > input").length])).toEqual([false, 0]);
});

/**
 * Bernardo's phone, Dec 31, 2026: with the keyboard up the tools lay across the lines of the block he was typing in,
 * though the block was short and had room under it. iOS 26 draws what is pinned to the window out of place once its
 * keyboard has moved the view. No browser here does that, so what is tested is the cure: while a field is typed in by
 * touch the tools lie on the page, and a page the phone has moved carries them with the text.
 */
test("typed in by touch, the text tools lie on the page and move with it", async ({ page }) => {
  await signIn(page);
  await page.goto(EDIT);
  const text = await typeIn(page);
  const apart = async () => {
    const [bar, field] = [(await menu(page).boundingBox())!, (await text.boundingBox())!];
    return bar.y + bar.height <= field.y + 1 || bar.y >= field.y + field.height - 1;
  };
  await expect(page.locator(".editor-pointer")).toHaveCSS("position", "absolute");
  await expect.poll(apart).toBe(true);
  const gap = async () => (await menu(page).boundingBox())!.y - (await text.boundingBox())!.y;
  const before = await gap();
  // The phone moves the page under its keyboard, a page with nowhere to scroll included. Here it is given somewhere.
  await page.evaluate(() => {
    const more = document.createElement("div");
    more.id = "moved-by-the-phone";
    more.style.height = "300px";
    document.body.append(more);
    window.scrollTo({ top: 90, behavior: "instant" });
  });
  expect(await page.evaluate(() => window.scrollY)).toBe(90);
  await expect.poll(apart).toBe(true);
  await expect.poll(gap).toBeCloseTo(before, 0);
  // Left, the field gives the tools back to the window.
  await page.evaluate(() => {
    document.getElementById("moved-by-the-phone")?.remove();
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await text.evaluate((el) => (el as HTMLElement).blur());
  await expect(page.locator(":root")).not.toHaveAttribute("data-touch-typing", "");
  await expect(page.locator(".editor-pointer")).toHaveCSS("position", "fixed");
});

test("the text tools are never over the line being typed, however little of the window a keyboard leaves", async ({ page }) => {
  await signIn(page);
  await page.goto(EDIT);
  const text = await typeIn(page);
  const apart = async () => {
    const [bar, field] = [(await menu(page).boundingBox())!, (await text.boundingBox())!];
    return bar.y + bar.height <= field.y + 1 || bar.y >= field.y + field.height - 1;
  };
  // With room in view, the tools sit beside the text: over it or under it, never on it.
  await expect.poll(apart).toBe(true);

  // A keyboard that makes the window shorter leaves a strip. Enough text to fill it, so no room is left beside the text.
  await page.keyboard.press("Control+End");
  for (let line = 0; line < 8; line++) await page.keyboard.type(`Line ${line} of a long paragraph typed on a phone, to make this block taller than what is in view. `);
  await page.setViewportSize({ width: 390, height: 260 });
  // The block fills the strip from top to bottom, and the finger lands on a line near its foot, where a phone keeps
  // the caret: just over its keyboard. The tools used to be laid there, on that line.
  await text.evaluate((el) => window.scrollBy({ top: el.getBoundingClientRect().top + 120, behavior: "instant" }));
  const field = (await text.boundingBox())!;
  expect(field.y, "the block starts over the strip").toBeLessThan(0);
  expect(field.y + field.height, "and ends under it").toBeGreaterThan(260);
  await page.touchscreen.tap(field.x + 60, 236);
  // The caret's line, in the window: the frame's own place plus the caret's place in it.
  const caret = async () => {
    const frame = (await page.locator("iframe").boundingBox())!;
    const top = await text.evaluate(() => {
      const range = document.getSelection()!.getRangeAt(0);
      return (range.getClientRects()[0] ?? (range.startContainer.parentElement as Element).getBoundingClientRect()).top;
    });
    return frame.y + top;
  };
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  await expect
    .poll(async () => {
      const bar = (await menu(page).boundingBox())!;
      const line = await caret();
      return bar.y >= 0 && bar.y + bar.height <= 260 && (line >= bar.y + bar.height || line + 20 <= bar.y);
    })
    .toBe(true);
  // Docked at the top of what is in view, the furthest it can be from that line.
  expect((await menu(page).boundingBox())!.y).toBeLessThan(40);

  // The caret walks up under the docked tools: the page gives way, and its line stays clear of them.
  for (let line = 0; line < 5; line++) {
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(120);
  }
  await expect
    .poll(async () => {
      const bar = (await menu(page).boundingBox())!;
      return (await caret()) - (bar.y + bar.height);
    })
    .toBeGreaterThanOrEqual(0);
  // And the page is still the person's to scroll: a scroll that carries the caret away is not taken back.
  const before = await text.evaluate(() => window.scrollY);
  await text.evaluate(() => window.scrollBy({ top: 200, behavior: "instant" }));
  await page.waitForTimeout(400);
  expect(await text.evaluate(() => window.scrollY)).toBeCloseTo(before + 200, 0);
  // Nor is one that goes past the text's foot, where the tools leave their dock, and back to where they take it again.
  const foot = await text.evaluate((el) => {
    window.scrollBy({ top: el.getBoundingClientRect().bottom - 100, behavior: "instant" });
    return window.scrollY;
  });
  await page.waitForTimeout(400);
  expect(await text.evaluate(() => window.scrollY)).toBeCloseTo(foot, 0);
  expect((await menu(page).boundingBox())!.y, "the tools have left their dock: they are under the text").toBeGreaterThan(60);
  await text.evaluate(() => window.scrollBy({ top: -150, behavior: "instant" }));
  await page.waitForTimeout(400);
  expect(await text.evaluate(() => window.scrollY)).toBeCloseTo(foot - 150, 0);
  expect((await menu(page).boundingBox())!.y, "and are docked again").toBeLessThan(40);
});

test("Back to top is not there on a page nobody has scrolled, and is after scrolling", async ({ page }) => {
  await page.goto(PUBLIC);
  await expect(page.locator("html")).toHaveAttribute("data-zoom", "");
  const dot = page.locator(".back-to-top");
  await page.waitForTimeout(600);
  await expect(dot).not.toHaveAttribute("data-shown", "");
  await page.mouse.wheel(0, 3000);
  await expect(dot).toHaveAttribute("data-shown", "");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(dot).not.toHaveAttribute("data-shown", "");
});
