import { expect, test, type Page } from "@playwright/test";

// An image on a public case study opens larger where it sits ("Grows in place"), zooms in three steps and goes back.
// On the public page of a sample: three plain images and one with a caption, none linked.
const PAGE = "/work/sample-clinic-scheduling";
const box = (page: Page) => page.locator("dialog.lightbox");
const big = (page: Page) => box(page).locator(".lightbox-stage img");
const step = (page: Page) => box(page).locator(".lightbox-steps").getAttribute("data-on");
/** The page, once the lightbox is listening (it marks the root when it is). */
async function ready(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(PAGE);
  await expect(page.locator("html")).toHaveAttribute("data-zoom", "");
  return errors;
}

test("a mouse gets the pill over an image, a click opens it larger, the steps zoom as far as the file has pixels and a click on the open image doesn't, and Escape puts it back", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = await ready(page);
  const small = page.locator("figure.block-image img").first();
  await small.scrollIntoViewIfNeeded();
  const seat = (await small.boundingBox())!;
  // Every image on this page opens, and the magnifier button stays out of a mouse's way.
  expect(await page.locator("figure.block-image").count()).toBe(await page.locator("figure.block-image > .zoom-open").count());
  await expect(page.locator("figure.block-image > .zoom-open").first()).toHaveCSS("opacity", "0");
  await page.mouse.move(seat.x + seat.width / 2 - 30, seat.y + seat.height / 2);
  await page.mouse.move(seat.x + seat.width / 2, seat.y + seat.height / 2);
  const pill = page.locator("dialog.lightbox + .zoom-pill");
  await expect(pill).toHaveAttribute("data-shown", "");
  await expect(pill).toHaveText("Click to enlarge");

  await page.mouse.click(seat.x + seat.width / 2, seat.y + seat.height / 2);
  await expect(box(page)).toHaveAttribute("open", "");
  await expect(box(page)).toHaveAttribute("data-state", "open");
  await expect(box(page).locator(".lightbox-caption")).toHaveText("Placeholder for the new booking screen.");
  await expect(big(page)).toHaveAttribute("alt", "Warm beige gradient standing in for a booking screen");
  // Larger than it was on the page, whole inside the window, and the page behind does not scroll.
  await expect.poll(async () => (await big(page).boundingBox())!.width).toBeGreaterThan(seat.width + 40);
  // Read where it comes to rest, once it has grown.
  await expect(box(page).locator(".lightbox-stage")).not.toHaveAttribute("data-growing", "");
  const open = (await big(page).boundingBox())!;
  expect(open.x).toBeGreaterThanOrEqual(0);
  expect(open.x + open.width).toBeLessThanOrEqual(1440);
  expect(open.y + open.height).toBeLessThanOrEqual(900);
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  expect(await step(page)).toBe("1");

  // Bernardo, Dec 29, 2026: the zoom stops at the file's own pixels. This file is 1600 wide and the window shows nearly
  // all of them, so there is nothing to zoom into: no steps, no promise under the pointer, and a click changes nothing.
  const stage = box(page).locator(".lightbox-stage");
  await expect(box(page).locator(".lightbox-steps")).toBeHidden();
  await expect(stage).toHaveAttribute("data-flat", "");
  await expect(stage).toHaveCSS("cursor", "default");
  await page.mouse.click(open.x + open.width / 2, open.y + open.height / 2);
  await page.waitForTimeout(300);
  // Within a pixel or two: the image may still be settling its last fraction when it is first read. A zoom would double it.
  expect(Math.abs((await big(page).boundingBox())!.width - open.width)).toBeLessThan(2);
  await expect(box(page)).toHaveAttribute("data-state", "open");

  // In a narrower window the same file is drawn smaller and has pixels to spare: one step, to pixel for pixel, and back.
  await page.setViewportSize({ width: 720, height: 800 });
  await expect(stage).not.toHaveAttribute("data-flat", "");
  await expect(box(page).locator(".lightbox-steps button:visible")).toHaveCount(2);
  const narrow = (await big(page).boundingBox())!;
  const reach = 1600 / narrow.width;
  expect(reach).toBeGreaterThan(1.25);
  expect(reach).toBeLessThan(4);
  const last = box(page).locator('[data-step="4"]');
  await expect(last).toHaveText(`${Math.round(reach * 10) / 10}×`);
  const middle = { x: narrow.x + narrow.width / 2, y: narrow.y + narrow.height / 2 };
  // Bernardo, Dec 29, 2026: "click to zoom should only be on mobile surfaces". A mouse's click on the image does
  // nothing, with zoom to be had or not; the pill promises nothing there, and the pointer is plain until there is
  // something to move.
  await page.mouse.click(middle.x, middle.y);
  await page.waitForTimeout(400);
  expect(await step(page)).toBe("1");
  expect(Math.abs((await big(page).boundingBox())!.width - narrow.width)).toBeLessThan(2);
  await expect(page.locator(".zoom-pill[data-shown]")).toHaveCount(0);
  await expect(page.locator(".zoom-pill")).toHaveCount(1);
  await expect(big(page)).toHaveCSS("cursor", "auto");
  await last.click();
  await expect.poll(() => step(page)).toBe("4");
  // The hand is on the image, not on the bare ground beside it, where a press closes.
  await expect(big(page)).toHaveCSS("cursor", "grab");
  await expect(stage).toHaveCSS("cursor", "auto");
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await big(page).boundingBox())!.width).toBeCloseTo(1600, -1);
  // A pinch and the plus key stop there too.
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -400);
  await page.keyboard.up("Control");
  await page.keyboard.press("+");
  await page.waitForTimeout(300);
  expect((await big(page).boundingBox())!.width).toBeLessThanOrEqual(1601);
  // A click on the zoomed image doesn't put it back either; the keys and the row of steps do.
  await page.mouse.click(middle.x, middle.y);
  await page.waitForTimeout(300);
  expect(await step(page)).toBe("4");
  await page.keyboard.press("0");
  await expect.poll(() => step(page)).toBe("1");

  await page.keyboard.press("Escape");
  await expect(box(page)).not.toHaveAttribute("open", "");
  await expect(page.locator("html")).not.toHaveAttribute("data-lightbox", "");
  await expect(big(page)).not.toHaveAttribute("src", /.+/);
  // A mouse opened it: focus does not land on the button the mouse cannot see, where Space would open it again.
  await expect(page.locator("figure.block-image > .zoom-open").first()).not.toBeFocused();
  // Back on the page the pill comes back whole, with its words and its width.
  await page.setViewportSize({ width: 1440, height: 900 });
  await small.scrollIntoViewIfNeeded();
  const again = (await small.boundingBox())!;
  await page.mouse.move(again.x + again.width / 2 - 30, again.y + again.height / 2);
  await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2);
  await expect(pill).toHaveAttribute("data-shown", "");
  await expect(pill).toHaveText("Click to enlarge");
  expect(await pill.evaluate((el) => (el as HTMLElement).style.width)).toBe("157px");
  expect(errors).toEqual([]);
});

// Bernardo, Dec 29, 2026: "zoom works but pan does not when a user has zoomed in".
test("a zoomed image follows a mouse drag, stops at its edge, and the drag's release doesn't zoom", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 800 });
  const errors = await ready(page);
  const small = page.locator("figure.block-image img").first();
  await small.scrollIntoViewIfNeeded();
  const seat = (await small.boundingBox())!;
  await page.mouse.click(seat.x + seat.width / 2, seat.y + seat.height / 2);
  await expect(box(page)).toHaveAttribute("data-state", "open");
  const stage = box(page).locator(".lightbox-stage");
  await expect(stage).not.toHaveAttribute("data-growing", "");
  const fit = (await big(page).boundingBox())!;
  const middle = { x: fit.x + fit.width / 2, y: fit.y + fit.height / 2 };
  await box(page).locator('[data-step="4"]').click();
  await expect.poll(() => step(page)).toBe("4");
  await expect.poll(async () => (await big(page).boundingBox())!.width).toBeCloseTo(1600, -1);
  await page.waitForTimeout(400);
  const before = (await big(page).boundingBox())!;

  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x - 60, middle.y - 20, { steps: 6 });
  await expect(stage).toHaveAttribute("data-dragging", "");
  await page.mouse.move(middle.x - 150, middle.y - 40, { steps: 6 });
  await page.mouse.up();
  await expect(stage).not.toHaveAttribute("data-dragging", "");
  await page.waitForTimeout(300);
  const after = (await big(page).boundingBox())!;
  expect(after.x - before.x).toBeCloseTo(-150, 0);
  expect(after.y - before.y).toBeCloseTo(-40, 0);
  // The release is the end of a drag, not a click: the zoom stays where it was.
  expect(await step(page)).toBe("4");
  expect(after.width).toBeCloseTo(before.width, 0);

  // Dragged far past its edge, the image stops with its right edge on the stage's.
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x - 3000, middle.y, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const edge = (await big(page).boundingBox())!;
  const room = (await stage.boundingBox())!;
  expect(edge.x + edge.width).toBeCloseTo(room.x + room.width, 0);

  // Two fingers on a trackpad, or the wheel (both are wheel events), move it too and don't zoom: sideways and up
  // together, then straight down.
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.wheel(-90, 30);
  await page.mouse.wheel(-90, 30);
  await page.waitForTimeout(200);
  const swiped = (await big(page).boundingBox())!;
  expect(swiped.width, "a swipe doesn't zoom").toBeCloseTo(edge.width, 0);
  expect(swiped.x - edge.x).toBeCloseTo(180, 0);
  expect(swiped.y - edge.y).toBeCloseTo(-60, 0);
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(200);
  const down = (await big(page).boundingBox())!;
  expect(down.width).toBeCloseTo(edge.width, 0);
  expect(down.y - swiped.y).toBeCloseTo(100, 0);
  expect(down.x).toBeCloseTo(swiped.x, 0);
  expect(await step(page)).toBe("4");
  // A pinch (the browser sends a wheel with Ctrl held) still zooms: out, then in again.
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, 60);
  await expect.poll(async () => (await big(page).boundingBox())!.width).toBeLessThan(edge.width - 100);
  const out = (await big(page).boundingBox())!.width;
  await page.mouse.wheel(0, -30);
  await page.keyboard.up("Control");
  await expect.poll(async () => (await big(page).boundingBox())!.width).toBeGreaterThan(out + 50);
  // Safari on a Mac sends a trackpad's pinch as gesture events of its own. Chromium has none, so they are sent by
  // hand: the scale counts from where the pinch began, and one that never began is let go.
  await page.keyboard.press("0");
  await expect.poll(() => step(page)).toBe("1");
  await page.waitForTimeout(400);
  const gesture = (type: string, scale: number) =>
    stage.evaluate((el, [kind, by]) => void el.dispatchEvent(Object.assign(new Event(kind as string, { bubbles: true, cancelable: true }), { scale: by })), [type, scale] as const);
  await gesture("gesturechange", 1.5);
  await page.waitForTimeout(100);
  expect((await big(page).boundingBox())!.width).toBeCloseTo(fit.width, 0);
  await gesture("gesturestart", 1);
  await gesture("gesturechange", 1.3);
  await gesture("gesturechange", 1.6);
  await expect.poll(async () => (await big(page).boundingBox())!.width).toBeCloseTo(fit.width * 1.6, 0);
  await gesture("gestureend", 1.6);
  await gesture("gesturestart", 1);
  await gesture("gesturechange", 0.5);
  await gesture("gestureend", 0.5);
  await expect.poll(async () => (await big(page).boundingBox())!.width).toBeCloseTo(fit.width, 0);

  // At fit there is nowhere to go: a swipe or the wheel leaves the image as it is.
  await page.keyboard.press("0");
  await expect.poll(() => step(page)).toBe("1");
  await page.waitForTimeout(400);
  const rest = (await big(page).boundingBox())!;
  await page.mouse.wheel(40, -100);
  await page.waitForTimeout(200);
  const still = (await big(page).boundingBox())!;
  expect([Math.round(still.x), Math.round(still.y), Math.round(still.width)]).toEqual([Math.round(rest.x), Math.round(rest.y), Math.round(rest.width)]);
  expect(errors).toEqual([]);
});

test("the keyboard reaches the magnifier, Enter opens, Close closes and focus goes back to it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const errors = await ready(page);
  const button = page.locator("figure.block-image > .zoom-open").nth(1);
  await button.focus();
  await expect(button).toHaveAccessibleName("See this image larger");
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveAttribute("data-state", "open");
  await expect(box(page).locator(".lightbox-close")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(box(page)).not.toHaveAttribute("open", "");
  await expect(button).toBeFocused();
  expect(errors).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the magnifier shows in the image's corner, a tap on the image opens it, and nothing scrolls sideways", async ({ page }) => {
    const errors = await ready(page);
    const figure = page.locator("figure.block-image").first();
    await figure.scrollIntoViewIfNeeded();
    const button = figure.locator("> .zoom-open");
    await expect(button).toHaveCSS("opacity", "1");
    const [corner, image] = [(await button.boundingBox())!, (await figure.locator("img").boundingBox())!];
    expect(corner.width).toBe(44);
    expect(corner.height).toBe(44);
    expect(Math.abs(corner.x + corner.width - (image.x + image.width))).toBeLessThanOrEqual(1);
    expect(Math.abs(corner.y - image.y)).toBeLessThanOrEqual(1);
    await figure.locator("img").tap();
    await expect(box(page)).toHaveAttribute("data-state", "open");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    // On a phone the same 1600 pixels are drawn in 390: every step is there, and the last is 4×.
    await expect(box(page).locator(".lightbox-steps button:visible")).toHaveText(["1×", "2×", "4×"]);
    await box(page).locator('[data-step="2"]').tap();
    await expect.poll(() => step(page)).toBe("2");
    await box(page).locator(".lightbox-close").tap();
    await expect(box(page)).not.toHaveAttribute("open", "");
    expect(errors).toEqual([]);
  });
});

// One finger moves a zoomed image, on a phone and on a small tablet.
for (const [name, viewport] of [["a phone", { width: 390, height: 844 }], ["an iPad mini", { width: 744, height: 1133 }]] as const) {
  test.describe(`a finger on ${name}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test("drags a zoomed image, and the drag neither zooms, closes nor turns the page behind", async ({ page }) => {
      const errors = await ready(page);
      const figure = page.locator("figure.block-image").first();
      await figure.scrollIntoViewIfNeeded();
      await figure.locator("img").tap();
      await expect(box(page)).toHaveAttribute("data-state", "open");
      const stage = box(page).locator(".lightbox-stage");
      await expect(stage).not.toHaveAttribute("data-growing", "");
      await box(page).locator(".lightbox-steps button:visible").last().tap();
      await expect.poll(() => step(page)).toBe("4");
      await page.waitForTimeout(450);
      const before = (await big(page).boundingBox())!;
      const room = (await stage.boundingBox())!;
      expect(before.width).toBeGreaterThan(room.width + 200);
      const scrolled = await page.evaluate(() => window.scrollY);

      const cdp = await page.context().newCDPSession(page);
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
      const from = { x: Math.round(room.x + room.width / 2), y: Math.round(room.y + room.height / 2) };
      await touch("touchStart", from);
      for (let k = 1; k <= 10; k++) {
        await touch("touchMove", { x: from.x - k * 12, y: from.y - k * 5 });
        await page.waitForTimeout(16);
      }
      await touch("touchEnd");
      await page.waitForTimeout(300);
      const after = (await big(page).boundingBox())!;
      expect(after.x - before.x).toBeCloseTo(-120, 0);
      // Up and down it goes only where the zoomed image is taller than its stage: a wide image on a tall screen stays centered.
      expect(after.y - before.y).toBeCloseTo(before.height > room.height + 100 ? -50 : 0, 0);
      expect(after.width).toBeCloseTo(before.width, 0);
      expect(await step(page)).toBe("4");
      await expect(box(page)).toHaveAttribute("data-state", "open");
      expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
      expect(errors).toEqual([]);
    });
  });
}
