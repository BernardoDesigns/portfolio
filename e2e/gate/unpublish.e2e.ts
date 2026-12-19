import { devices, expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";
import { chip, pageTools } from "./chrome";

/** Unpublish in a study's Page menu: a live study goes off the site and stays whole. On throwaways, never a sample. */
const FRESH = `E2E status ${crypto.randomUUID().slice(0, 8)}`;
const item = (page: Page) => page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Unpublish" });
const row = (page: Page, slug: string) => page.locator("li.index-edit-row", { has: page.locator(`a[href="/edit/work/${slug}"]`) });

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
}

test("Unpublish takes a live study off the site, says so, and is offered only while it is live", async ({ page }) => {
  await signIn(page);
  const slug = THROWAWAY.unpublish;
  await expect(row(page, slug)).not.toHaveAttribute("data-hidden", "true");

  // A study that isn't on the site has nothing to take down: no item.
  await page.goto(`/edit/work/${THROWAWAY.hidden}`);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await expect(page.getByRole("menu", { name: "Page menu" })).toBeVisible();
  await expect(item(page)).toHaveCount(0);

  await page.goto(`/edit/work/${slug}`);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await item(page).click();
  await expect(chip(page)).toContainText("Unpublished. It's off the site", { timeout: 20_000 });
  await chip(page).getByRole("button", { name: "Done" }).click();
  // Done once: the item is gone, the study still opens here, and its row on the index is a hidden one.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await expect(page.getByRole("menu", { name: "Page menu" })).toBeVisible();
  await expect(item(page)).toHaveCount(0);
  await page.goto("/edit");
  await expect(row(page, slug)).toHaveAttribute("data-hidden", "true");

  // The index says where each study stands: a new one is a Draft, one with edits waiting says so, a clean one says nothing.
  await expect(row(page, slug)).not.toContainText(/Draft|Unpublished changes/);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(FRESH);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/edit\/work\/e2e-status-/, { timeout: 10_000 });
  const fresh = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.goto("/edit");
  await expect(row(page, fresh)).toContainText("Draft");
  await page.goto(`/edit/work/${fresh}`);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});

test.describe("on a phone", () => {
  const { defaultBrowserType: _engine, ...iphone } = devices["iPhone 13"];
  test.use(iphone);

  test("Unpublish is in reach of a thumb and a tap does it", async ({ page }) => {
    await signIn(page);
    const slug = THROWAWAY.unpublishPhone;
    await page.goto(`/edit/work/${slug}`);
    const wrap = page.locator(".editor-chip-wrap");
    await wrap.locator(".editor-chip > button").tap();
    await wrap.getByRole("group", { name: "Page tools" }).getByRole("button", { name: /^Page/ }).tap();
    await expect(item(page)).toBeVisible();
    // On screen where it is drawn, before the tap: a tap that had to scroll to it would pass here and fail in a hand.
    const box = (await item(page).boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.y >= 0 && box.y + box.height <= view.height && box.x >= 0 && box.x + box.width <= view.width).toBe(true);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(chip(page)).toContainText("Unpublished. It's off the site", { timeout: 20_000 });
  });
});
