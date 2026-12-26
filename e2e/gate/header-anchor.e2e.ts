import { expect, test, type Page } from "@playwright/test";

// The header anchor's fins turn over around the pointer (Louvre) and come back to rest. On the public page of a sample.
const PAGE = "/work/sample-field-notes";
const turned = (page: Page) => page.locator(".case-anchor > span").evaluateAll((fins) => fins.filter((fin) => (fin as HTMLElement).style.getPropertyValue("--anchor-thick") !== "").length);

async function band(page: Page) {
  await page.goto(PAGE);
  const anchor = page.locator(".case-anchor");
  await anchor.scrollIntoViewIfNeeded();
  return (await anchor.boundingBox())!;
}

test("the fins near the pointer turn over, the far ones don't, and all of them turn back", async ({ page }) => {
  const box = await band(page);
  expect(await turned(page)).toBe(0);
  // Hydration has no mark of its own on this page: move until the fins answer.
  await expect(async () => {
    await page.mouse.move(box.x + 400, box.y + box.height / 2);
    await page.mouse.move(box.x + 420, box.y + box.height / 2);
    expect(await turned(page)).toBeGreaterThan(8);
  }).toPass({ timeout: 10_000 });
  expect(await turned(page)).toBeLessThan(30);
  await page.mouse.move(box.x + 420, box.y - 60);
  await expect.poll(() => turned(page), { timeout: 5_000 }).toBe(0);
});

test("under reduced motion the fins stand still", async ({ page }) => {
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

  test("a finger drawn sideways turns the fins, and a scroll up from the band leaves them alone", async ({ page }) => {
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
    await expect(async () => expect(await draw(8, 0)).toBeGreaterThan(5)).toPass({ timeout: 10_000 });
    await expect.poll(() => turned(page), { timeout: 5_000 }).toBe(0);
    expect(await draw(0, -8)).toBe(0);
  });
});
