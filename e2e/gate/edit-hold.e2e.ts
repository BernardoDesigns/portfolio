import { expect, test, type Page } from "@playwright/test";

/**
 * A finger held still on a case study page opens the editor, with home's pink ring around the finger (Bernardo, Dec 30,
 * 2026). Only in a browser that has opened the editor before (his pick the same day, "Anywhere, on your phone only"):
 * a visitor's phone keeps its own long press and sees no ring. Read only, on a sample study: nothing is saved.
 */
const STUDY = "/work/sample-field-notes";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

/** One event of a finger on the page, `dx` to the right of where it landed. */
const finger = (page: Page, type: string, dx = 0, selector = "main") =>
  page.locator(selector).first().evaluate(
    (el, [type, dx]) => {
      const box = el.getBoundingClientRect();
      const x = Math.min(innerWidth - 20, box.left + 40) + (dx as number);
      const y = Math.max(120, Math.min(innerHeight - 120, box.top + 40));
      el.dispatchEvent(new PointerEvent(type as string, { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y }));
    },
    [type, dx] as const,
  );

const ring = (page: Page) => page.locator(".edit-hold");
const ready = (page: Page) => expect(page.locator("html")).toHaveAttribute("data-edit-key", "on", { timeout: 15_000 });

test("a visitor's phone: a finger held on a case study brings no ring and opens nothing", async ({ page }) => {
  await page.goto(STUDY);
  await ready(page);
  await expect(page.locator("html")).not.toHaveAttribute("data-edit-hold", "on");
  await finger(page, "pointerdown");
  // Longer than the whole hold: the wait and the ring's fill.
  await page.waitForTimeout(2200);
  await expect(ring(page)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(STUDY);
  // The page's own long press is left alone.
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("-webkit-user-select"))).toBe("");
});

test("a phone that knows the editor: a finger that moves opens nothing, a slow press on a link is not a tap, and a finger held still fills the ring and opens the editor's sign-in", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("edit-known", "1"));
  await page.goto(STUDY);
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("data-edit-hold", "on");
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("-webkit-user-select"))).toBe("none");

  // A finger that moves is reading the page.
  await finger(page, "pointerdown");
  for (let dx = 12; dx <= 120; dx += 12) {
    await finger(page, "pointermove", dx);
    await page.waitForTimeout(100);
  }
  await finger(page, "pointerup", 120);
  await expect(ring(page)).not.toHaveAttribute("data-held", "on");
  expect(new URL(page.url()).pathname).toBe(STUDY);

  // Held for more than a third of the ring on a link, then let go: the link is not followed.
  const link = "main a[href^='/work/']";
  await page.locator(link).first().scrollIntoViewIfNeeded();
  await finger(page, "pointerdown", 0, link);
  await expect(ring(page)).toHaveAttribute("data-held", "on");
  await expect.poll(() => ring(page).evaluate((el) => Number((el as HTMLElement).style.getPropertyValue("--held")))).toBeGreaterThan(0.4);
  // The lift and the click it brings, in one go as a browser sends them. `true`: the click was taken from the page.
  const tap = (selector: string) =>
    page.locator(selector).first().evaluate((el) => {
      const box = el.getBoundingClientRect();
      const at = { bubbles: true, cancelable: true, clientX: box.left + 10, clientY: box.top + 10 };
      el.dispatchEvent(new PointerEvent("pointerup", { ...at, pointerId: 7, pointerType: "touch", isPrimary: true }));
      const click = new MouseEvent("click", { ...at, detail: 1 });
      // Whether the click got as far as the link. One that does must not leave the page under the test.
      let reached = false;
      const stay = (event: Event) => {
        reached = true;
        event.preventDefault();
      };
      el.addEventListener("click", stay);
      el.dispatchEvent(click);
      el.removeEventListener("click", stay);
      return !reached && click.defaultPrevented;
    });
  expect(await tap(link)).toBe(true);
  expect(new URL(page.url()).pathname).toBe(STUDY);
  // The ring drains, and the next tap on the link is the page's: only the hold's own click was taken.
  await expect(ring(page)).not.toHaveAttribute("data-held", "on");
  expect(await tap(link)).toBe(false);

  // No hold starts on the before and after box (a finger there drags the grip) or on an image opened larger.
  if (await page.locator(".ba-box").count()) {
    await page.locator(".ba-box").first().scrollIntoViewIfNeeded();
    await finger(page, "pointerdown", 0, ".ba-box");
    await page.waitForTimeout(600);
    await expect(ring(page)).not.toHaveAttribute("data-held", "on");
    await finger(page, "pointerup", 0, ".ba-box");
  }

  // Held still: the ring is around the finger, it fills, and the way in opens. Signed out, that is sign-in.
  await page.evaluate(() => scrollTo(0, 300));
  await finger(page, "pointerdown");
  await expect(ring(page)).toHaveAttribute("data-held", "on");
  const at = await ring(page).evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { x: Math.round(box.left), y: Math.round(box.top), z: getComputedStyle(el).zIndex };
  });
  // The ring's middle is the finger (60px in from the page's edge at least, 120px or more down the window), over the page.
  expect(at.x).toBeGreaterThanOrEqual(40);
  expect(at.y).toBeGreaterThanOrEqual(120);
  expect(at.y).toBeLessThanOrEqual(844 - 120);
  expect(at.z).toBe("900");
  await expect(page).toHaveURL(/\/edit\/sign-in/, { timeout: 10_000 });
  await expect(page.getByLabel("Password")).toBeVisible();
});
