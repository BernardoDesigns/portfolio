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

test("a mouse gets the pill over an image, a click opens it larger, clicks walk the zoom as far as the file has pixels, and Escape puts it back", async ({ page }) => {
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
  await page.mouse.click(middle.x, middle.y);
  await expect.poll(() => step(page)).toBe("4");
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await big(page).boundingBox())!.width).toBeCloseTo(1600, -1);
  // The wheel and the plus key stop there too.
  await page.mouse.wheel(0, -4000);
  await page.keyboard.press("+");
  await page.waitForTimeout(300);
  expect((await big(page).boundingBox())!.width).toBeLessThanOrEqual(1601);
  await page.mouse.click(middle.x, middle.y);
  await expect.poll(() => step(page)).toBe("1");
  // The row of steps and the keys do the same.
  await last.click();
  await expect.poll(() => step(page)).toBe("4");
  await page.keyboard.press("0");
  await expect.poll(() => step(page)).toBe("1");

  await page.keyboard.press("Escape");
  await expect(box(page)).not.toHaveAttribute("open", "");
  await expect(page.locator("html")).not.toHaveAttribute("data-lightbox", "");
  await expect(big(page)).not.toHaveAttribute("src", /.+/);
  // A mouse opened it: focus does not land on the button the mouse cannot see, where Space would open it again.
  await expect(page.locator("figure.block-image > .zoom-open").first()).not.toBeFocused();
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
