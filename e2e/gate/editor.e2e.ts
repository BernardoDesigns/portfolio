import { expect, test } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

test("signed in → the list → a case study opens in Puck → typing into a heading changes it, unsaved", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });

  await page.getByRole("link", { name: "sample-clinic-scheduling" }).click();
  await expect(page).toHaveURL("/edit/work/sample-clinic-scheduling");
  await expect(page.getByText("Not saved yet.")).toBeVisible();
  await expect(page.getByText("Opened from the published page.")).toBeVisible();

  // The canvas is Puck's iframe here (no WALK): the heading lives inside it.
  const canvas = page.frameLocator("iframe");
  const heading = canvas.locator("h2", { hasText: "Front desks were booking by memory" });
  await expect(heading).toBeVisible({ timeout: 20_000 });
  // The next/font classes reach the iframe's <html>, so the canvas has the site's fonts.
  const fonts = (await page.locator("html").getAttribute("class"))!.split(" ").filter(Boolean);
  expect(fonts.length).toBeGreaterThan(0);
  for (const name of fonts) await expect(canvas.locator("html")).toHaveClass(new RegExp(`\\b${name}\\b`));
  // Puck makes the field editable ("plaintext-only") only while it's hovered or focused, so no value in the selector.
  const editable = heading.locator("[contenteditable]");
  await editable.click();
  await expect(editable).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Typed on the canvas");

  await expect(canvas.locator("h2", { hasText: "Typed on the canvas" })).toBeVisible();
  // The side panel reads the same data, so the edit reached Puck's state, not only the DOM.
  // Puck mounts the panel twice (one per layout), so take the first copy of this block's field.
  await expect(page.locator("#sh-problem_text_title").first()).toHaveValue("Typed on the canvas");

  // The header is the root's render, a different path from a block: its title types inline too.
  const title = canvas.locator("h1 [contenteditable]");
  await title.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("New case study title");
  await expect(canvas.locator("h1")).toHaveText("New case study title");

  // In memory only: a reload brings the published text back.
  await page.reload();
  await expect(page.frameLocator("iframe").locator("h2", { hasText: "Front desks were booking by memory" })).toBeVisible({ timeout: 20_000 });
});
