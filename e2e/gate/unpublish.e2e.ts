import { devices, expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";
import fs from "node:fs";
import path from "node:path";
import { PUBLISH_ROOT } from "./playwright.config";
import { chip, pageTools, rowMenu, rowPick, pastSheet } from "./chrome";

/** Unpublish in a study's Page menu: a live study goes off the site and stays whole. On throwaways, never a sample. */
const FRESH = `E2E status ${crypto.randomUUID().slice(0, 8)}`;
const item = (page: Page) => page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Unpublish…" });
const row = (page: Page, slug: string) => page.locator("li.index-edit-row", { has: page.locator(`a[href="/edit/work/${slug}"]`) });

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

test("Unpublish takes a live study off the site, says so, and is offered only while it is live", async ({ page }) => {
  await signIn(page);
  const slug = THROWAWAY.unpublish;
  await expect(row(page, slug)).not.toHaveAttribute("data-hidden", "true");

  // A hidden study still opens by its link, so it can be taken down too: the item is there.
  await page.goto(`/edit/work/${THROWAWAY.hidden}`);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await expect(item(page)).toBeVisible();

  await page.goto(`/edit/work/${slug}`);
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await item(page).click();
  // It asks first, and tells the truth: an open study's text and images stay in the public repo. Keep it goes back.
  const question = page.getByRole("alertdialog");
  await expect(question).toContainText(/^Unpublish ".+"\? Its page goes offline and you keep it here\. Its text and images stay in the public GitHub repo\./);
  await expect(question.getByRole("button", { name: "Keep it" })).toBeFocused();
  await question.getByRole("button", { name: "Keep it" }).click();
  await expect(item(page)).toBeFocused();
  await page.goto("/edit");
  await expect(row(page, slug)).not.toHaveAttribute("data-hidden", "true");

  // From its row on home (Bernardo, Dec 24, 2026): the dots' menu has the same line, asks the same question in the
  // menu's place, and Keep it goes back to the line. The eye pressed first waits in the home draft, to be dropped.
  const props = () => JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${slug}.json`), "utf8")).root.props;
  await rowPick(page, row(page, slug), "Unpublish…");
  const asked = rowMenu(page).getByRole("alertdialog");
  await expect(asked).toContainText(/^Unpublish ".+"\? Its page goes offline and you keep it here\. Its text and images stay in the public GitHub repo\./);
  await expect(asked.getByRole("button", { name: "Keep it" })).toBeFocused();
  await asked.getByRole("button", { name: "Keep it" }).click();
  await expect(rowMenu(page).getByRole("menuitem", { name: "Unpublish…" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(row(page, slug).locator(".index-edit-more")).toBeFocused();
  expect(props().offSite).toBeFalsy();
  await rowPick(page, row(page, slug), "Unpublish…");
  await rowMenu(page).getByRole("alertdialog").getByRole("button", { name: "Unpublish", exact: true }).click();
  // The bar says what is under way, then the page loads again as the stores have it: the row is a hidden one.
  await expect(row(page, slug)).toHaveAttribute("data-hidden", "true", { timeout: 20_000 });
  expect(props()).toMatchObject({ hidden: true, offSite: true });
  // Done once: neither menu offers it again, and the study still opens here.
  await row(page, slug).locator(".index-edit-more").click();
  await expect(rowMenu(page).getByRole("menuitem")).toHaveText(["Show in the index", "Lock behind the password", "Duplicate case study", "Delete case study…"]);
  await page.keyboard.press("Escape");
  await page.goto(`/edit/work/${slug}`);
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
  // A draft never published: the one delete question that may say no copy is left.
  await expect(page.getByRole("alertdialog")).toContainText("It was never on GitHub, so no copy is left. This cannot be undone.");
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
    // The question stands where the menu was, its buttons in reach too.
    const yes = page.getByRole("alertdialog").getByRole("button", { name: "Unpublish", exact: true });
    const at = (await yes.boundingBox())!;
    expect(at.y >= 0 && at.y + at.height <= view.height && at.x >= 0 && at.x + at.width <= view.width).toBe(true);
    await yes.tap();
    await expect(chip(page)).toContainText("Unpublished. It's off the site", { timeout: 20_000 });
  });
});
