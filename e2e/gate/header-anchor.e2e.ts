import { expect, test, type Page } from "@playwright/test";

// The header anchor's lines turn over around the pointer (Louvre) and come back to rest. On the public page of a sample.
const PAGE = "/work/sample-field-notes";
const turned = (page: Page) => page.locator(".case-anchor > span").evaluateAll((lines) => lines.filter((line) => (line as HTMLElement).style.clipPath !== "").length);

async function band(page: Page) {
  await page.goto(PAGE);
  const anchor = page.locator(".case-anchor");
  await anchor.scrollIntoViewIfNeeded();
  return (await anchor.boundingBox())!;
}

test("the lines turn over near the pointer and not far from it, and turn back", async ({ page }) => {
  const box = await band(page);
  expect(await turned(page)).toBe(0);
  // Hydration has no mark of its own on this page: move until the lines answer.
  await expect(async () => {
    await page.mouse.move(box.x + 400, box.y + box.height / 2);
    await page.mouse.move(box.x + 420, box.y + box.height / 2);
    expect(await turned(page)).toBeGreaterThanOrEqual(5);
  }).toPass({ timeout: 10_000 });
  // The right end of a line is well past the pointer's reach: its outline is as thick there as the line was at rest.
  const ends = await page.locator(".case-anchor").evaluate((anchor) => {
    const line = anchor.querySelector<HTMLElement>(":scope > span:last-of-type")!;
    const points = [...line.style.clipPath.matchAll(/([\d.]+)px ([\d.]+)px/g)].map(([, x, y]) => [Number(x), Number(y)]);
    const right = Math.max(...points.map(([x]) => x));
    const [top, foot] = points.filter(([x]) => x === right).map(([, y]) => y);
    line.style.height = "";
    return { cut: foot - top, rest: line.offsetHeight };
  });
  expect(ends.cut).toBeCloseTo(ends.rest, 1);
  await page.mouse.move(box.x + 420, box.y - 60);
  await expect.poll(() => turned(page), { timeout: 5_000 }).toBe(0);
});

test("under reduced motion the lines stand still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const box = await band(page);
  await page.waitForTimeout(1_500);
  await page.mouse.move(box.x + 400, box.y + box.height / 2);
  await page.mouse.move(box.x + 420, box.y + box.height / 2);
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
    await expect(async () => expect(await draw(8, 0)).toBeGreaterThanOrEqual(5)).toPass({ timeout: 10_000 });
    await expect.poll(() => turned(page), { timeout: 5_000 }).toBe(0);
    expect(await draw(0, -8)).toBe(0);
  });
});
