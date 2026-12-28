import { expect, test, type Page } from "@playwright/test";

// The header anchor's lines turn over around the pointer (Louvre) and come back to rest. On the public page of a sample.
const PAGE = "/work/sample-field-notes";
const turned = (page: Page) => page.locator(".case-anchor > span").evaluateAll((lines) => lines.filter((line) => (line as HTMLElement).style.clipPath !== "").length);

/** The band's box, and the middle of its longest line: since Dec 28, 2026 a line has its own length and place, and the longest is over 82 percent of the window. */
async function band(page: Page) {
  await page.goto(PAGE);
  const anchor = page.locator(".case-anchor");
  await anchor.scrollIntoViewIfNeeded();
  const box = (await anchor.boundingBox())!;
  const long = await anchor.evaluate((el) => {
    const lines = [...el.querySelectorAll<HTMLElement>(":scope > span")];
    const n = lines.reduce((best, line, k) => (line.offsetWidth > lines[best].offsetWidth ? k : best), 0);
    return { n, mid: lines[n].offsetLeft + lines[n].offsetWidth / 2 };
  });
  return { ...box, long: long.n, mid: box.x + long.mid };
}

/** How many lines lie under a point across the band, at rest. */
const under = (page: Page, x: number) =>
  page.locator(".case-anchor > span").evaluateAll((lines, x) => lines.filter((line) => { const box = line.getBoundingClientRect(); return box.left <= x && x <= box.right; }).length, x);

test("the lines under the pointer turn over, a line's far end does not, and they turn back", async ({ page }) => {
  const box = await band(page);
  expect(await turned(page)).toBe(0);
  const here = await under(page, box.mid);
  expect(here).toBeGreaterThanOrEqual(1);
  // Hydration has no mark of its own on this page: move until the lines answer.
  await expect(async () => {
    await page.mouse.move(box.mid - 20, box.y + box.height / 2);
    await page.mouse.move(box.mid, box.y + box.height / 2);
    expect(await turned(page)).toBeGreaterThanOrEqual(here);
  }).toPass({ timeout: 10_000 });
  // The right end of the longest line is well past the pointer's reach: its outline is as thick there as the line was at rest.
  const ends = await page.locator(".case-anchor").evaluate((anchor, n) => {
    const line = anchor.querySelectorAll<HTMLElement>(":scope > span")[n];
    const points = [...line.style.clipPath.matchAll(/([\d.]+)px ([\d.]+)px/g)].map(([, x, y]) => [Number(x), Number(y)]);
    const right = Math.max(...points.map(([x]) => x));
    const [top, foot] = points.filter(([x]) => x === right).map(([, y]) => y);
    line.style.height = "";
    return { cut: foot - top, rest: line.offsetHeight };
  }, box.long);
  expect(ends.cut).toBeCloseTo(ends.rest, 1);
  await page.mouse.move(box.mid, box.y - 60);
  await expect.poll(() => turned(page), { timeout: 5_000 }).toBe(0);
});

test("every line floats: it starts and stops where the page says, clear of the window's edges, and the slab and ground line cross it", async ({ page }) => {
  const box = await band(page);
  const lines = await page.locator(".case-anchor > span").evaluateAll((all) =>
    all.map((line) => ({ left: (line as HTMLElement).offsetLeft, width: (line as HTMLElement).offsetWidth, from: Number((line as HTMLElement).style.getPropertyValue("--from")), to: Number((line as HTMLElement).style.getPropertyValue("--to")) })),
  );
  expect(lines).toHaveLength(5);
  for (const line of lines) {
    expect(Math.abs(line.left - (line.from / 100) * box.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(line.left + line.width - (line.to / 100) * box.width)).toBeLessThanOrEqual(1);
    expect(line.left).toBeGreaterThan(0);
    expect(line.left + line.width).toBeLessThan(box.width);
  }
  expect(new Set(lines.map((line) => line.width)).size).toBe(5);
  for (const rule of [".case-anchor-slab", ".case-anchor-foot"]) expect((await page.locator(rule).boundingBox())!.width).toBeCloseTo(box.width, 0);
});

test("while the band is still being drawn the pointer leaves the lines alone, and turns them once it is drawn", async ({ page }) => {
  const box = await band(page);
  const y = box.y + box.height / 2;
  // Hydrated and drawn: the lines answer.
  await expect(async () => {
    await page.mouse.move(box.mid - 20, y);
    await page.mouse.move(box.mid, y);
    expect(await turned(page)).toBeGreaterThanOrEqual(1);
  }).toPass({ timeout: 10_000 });
  await page.mouse.move(box.mid, box.y - 60);
  await expect.poll(() => turned(page), { timeout: 5_000 }).toBe(0);
  // Draw it again and hold the drawing at its start: the stylesheet's cut is on every piece.
  const anchor = page.locator(".case-anchor");
  await anchor.evaluate((el) => {
    for (const piece of el.children) {
      (piece as HTMLElement).style.animationName = "none";
      void (piece as HTMLElement).offsetWidth;
      (piece as HTMLElement).style.animationName = "";
    }
    for (const run of el.getAnimations({ subtree: true })) run.pause();
  });
  expect(await anchor.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(7);
  await page.mouse.move(box.mid - 20, y);
  await page.mouse.move(box.mid, y);
  await page.waitForTimeout(300);
  // No line was made taller or cut by the script.
  expect(await page.locator(".case-anchor > span").evaluateAll((lines) => lines.filter((line) => (line as HTMLElement).style.height !== "" || (line as HTMLElement).style.clipPath !== "").length)).toBe(0);
  // Let the drawing end: the next move turns them.
  await anchor.evaluate((el) => { for (const run of el.getAnimations({ subtree: true })) run.finish(); });
  await expect(async () => {
    await page.mouse.move(box.mid - 20, y);
    await page.mouse.move(box.mid, y);
    expect(await turned(page)).toBeGreaterThanOrEqual(1);
  }).toPass({ timeout: 10_000 });
});

test("under reduced motion the lines stand still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const box = await band(page);
  await page.waitForTimeout(1_500);
  await page.mouse.move(box.mid - 20, box.y + box.height / 2);
  await page.mouse.move(box.mid, box.y + box.height / 2);
  await page.waitForTimeout(300);
  expect(await turned(page)).toBe(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a finger drawn sideways turns the lines, and a scroll up from the band leaves them alone", async ({ page }) => {
    const box = await band(page);
    const y = box.y + box.height / 2;
    const finger = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
    const draw = async (dx: number, dy: number) => {
      let most = 0;
      await touch("touchStart", { x: 150, y });
      for (let k = 1; k <= 12; k++) {
        await touch("touchMove", { x: 150 + k * dx, y: y + k * dy });
        await page.waitForTimeout(20);
        most = Math.max(most, await turned(page));
      }
      await touch("touchEnd");
      return most;
    };
    // Every line the finger ends on turns: the longest is over 82 percent of the window, so at least that one.
    const here = await under(page, 150 + 12 * 8);
    expect(here).toBeGreaterThanOrEqual(1);
    await expect(async () => expect(await draw(8, 0)).toBeGreaterThanOrEqual(here)).toPass({ timeout: 10_000 });
    await expect.poll(() => turned(page), { timeout: 5_000 }).toBe(0);
    expect(await draw(0, -8)).toBe(0);
  });
});
