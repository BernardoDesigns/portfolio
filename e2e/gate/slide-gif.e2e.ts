import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, pageTools, pastSheet } from "./chrome";

/**
 * A GIF in a slide show waits (Bernardo, Dec 28, 2026: "make every gif not start until the user clicks next to view
 * it"): only the slide on show plays, from its first frame, and a slide gone back to starts over. A visitor who asked
 * for less motion gets first frames only. On a throwaway made with the New button and deleted at the end.
 */
const TITLE = `E2E slide gif ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-slide-gif-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const show = (page: Page) => canvas(page).locator(".slide-show");
const playing = (img: Locator) => img.evaluate((el: HTMLImageElement) => el.currentSrc);
/** The colour in the middle of what the image shows now: "red", "green", "blue" or the numbers. */
async function colour(img: Locator) {
  const { data } = await sharp(await img.screenshot()).resize(1, 1).raw().toBuffer({ resolveWithObject: true });
  const [r, g, b] = data;
  const name = { "100": "red", "010": "green", "001": "blue", "111": "white", "000": "black", "101": "magenta" }[[r, g, b].map((part) => (part > 180 ? 1 : part < 90 ? 0 : "?")).join("")];
  return name ?? `${r},${g},${b}`;
}

test("a GIF in a slide show waits on its first frame, plays from the start when its slide is shown, and starts over when gone back to", async ({ page }) => {
  test.slow();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 20_000 });

  // Two GIFs of six frames, two seconds each: twelve seconds round, so one that kept playing while it was away could not
  // be back on its first frame when it is gone back to. The first starts red, then green; the second blue, then green.
  const frame = (background: string) => sharp({ create: { width: 900, height: 600, channels: 3, background } }).png().toBuffer();
  const gif = async (colours: string[]) =>
    (await sharp(await Promise.all(colours.map(frame)), { join: { animated: true } }).gif({ delay: colours.map(() => 2000), loop: 0 }).toBuffer()).toString("base64");
  const files = [
    { name: "one.gif", type: "image/gif", data: await gif(["#f00", "#0f0", "#00f", "#fff", "#000", "#f0f"]) },
    { name: "two.gif", type: "image/gif", data: await gif(["#00f", "#0f0", "#f00", "#fff", "#000", "#f0f"]) },
  ];

  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Slide show", exact: true }).click();
  await expect(canvas(page).getByText("Slide show selected")).toBeAttached();
  const carried = await canvas(page).locator("body").evaluateHandle((_, list) => {
    const transfer = new DataTransfer();
    for (const { name, type, data } of list) transfer.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }));
    return transfer;
  }, files);
  const target = show(page).locator("xpath=ancestor::*[contains(@class,'editor-block')][1]/..");
  await target.dispatchEvent("dragover", { dataTransfer: carried });
  await target.dispatchEvent("drop", { dataTransfer: carried });
  await expect(show(page).locator(".slide-count")).toContainText("2", { timeout: 40_000 });

  const one = show(page).locator('.slide[data-slide="0"]:not([data-copy]) img');
  const two = show(page).locator('.slide[data-slide="1"]:not([data-copy]) img');
  await show(page).scrollIntoViewIfNeeded();
  // The slide on show plays its moving file; the other waits on its first frame, and so do the loop's copies.
  await expect.poll(() => playing(one)).toMatch(/-anim(-640)?\.webp$/);
  await expect.poll(() => playing(two)).toMatch(/-anim-still\.webp$/);
  for (const copy of await show(page).locator(".slide[data-copy] img").all()) expect(await playing(copy)).toMatch(/-anim-still\.webp$/);

  // Next: the second starts at its first frame, blue, and moves on; the first has gone back to waiting.
  await expect.poll(() => colour(one), { timeout: 10_000, message: "the first plays: it reaches its second frame" }).toBe("green");
  const left = Date.now();
  await show(page).getByRole("button", { name: "Next image" }).click();
  await expect.poll(() => playing(two)).toMatch(/-anim(-640)?\.webp$/);
  await expect.poll(() => playing(one)).toMatch(/-anim-still\.webp$/);
  expect(await colour(two), "the second starts at its first frame").toBe("blue");
  await expect.poll(() => colour(two), { timeout: 8_000 }).toBe("green");

  // Back: the first starts over at red, though it had moved on when it was left.
  await show(page).getByRole("button", { name: "Previous image" }).click();
  await expect.poll(() => playing(one)).toMatch(/-anim(-640)?\.webp$/);
  await expect.poll(() => playing(two)).toMatch(/-anim-still\.webp$/);
  expect(await colour(one), "the first starts over").toBe("red");
  // It was on green or later when it was left, and under ten seconds have passed: had it kept playing it would be on a later frame.
  expect(Date.now() - left).toBeLessThan(9_000);
  const back = Date.now();
  await expect.poll(() => colour(one), { timeout: 10_000, message: "and plays again from there" }).toBe("green");
  expect(Date.now() - back, "its first frame lasts its two seconds again").toBeGreaterThan(1_000);

  // Less motion: nothing plays, on show or not.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => playing(one)).toMatch(/-anim-still\.webp$/);
  await expect.poll(() => playing(two)).toMatch(/-anim-still\.webp$/);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await fold(page);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
