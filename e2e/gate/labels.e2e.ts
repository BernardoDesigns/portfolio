import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { pageTools, status, pastSheet } from "./chrome";

/** A study's labels: picked on the canvas over the eyebrow, saved. On a throwaway, deleted at the end. */
const TITLE = `E2E labels ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-labels-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const canvas = (page: Page) => page.frameLocator("iframe");
const hero = (page: Page) => canvas(page).locator("header.case-header");
const slot = (page: Page) => hero(page).locator(".editor-label-slot > button");
const picker = (page: Page) => hero(page).getByRole("dialog", { name: "Labels" });
const saved = async (page: Page) => {
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
};

test("labels: typed and ticked in a picker over the eyebrow, saved, emptied", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 20_000 });
  await expect(hero(page)).toBeVisible({ timeout: 20_000 });

  // None yet: a faint "Add a label" holds the line, over the eyebrow, and the edit dot makes way for the hand on it.
  await expect(slot(page)).toHaveText(/^Add a label$/i);
  await expect(slot(page)).toHaveCSS("opacity", "0.4");
  const top = async (selector: string) => (await hero(page).locator(selector).boundingBox())!.y;
  expect(await top(".case-labels")).toBeLessThan(await top(".case-eyebrow"));
  await hero(page).locator("h1").hover();
  await expect(page.locator(".pointer-dot")).toBeVisible();
  await slot(page).hover();
  await expect(page.locator(".pointer-dot")).toBeHidden();

  // A press opens the picker under it, with the caret in the field for a new one.
  await slot(page).click();
  await expect(picker(page)).toBeVisible();
  const field = picker(page).getByLabel("New label");
  await expect(field).toBeFocused();
  // A new label joins the list unticked, and the line is still empty: typing one names it, a tick puts it on the study.
  const box = (name: string) => picker(page).getByRole("checkbox", { name, exact: true });
  await page.keyboard.type("  Built   with AI ");
  await page.keyboard.press("Enter");
  await expect(box("Built with AI")).not.toBeChecked();
  await expect(field).toHaveValue("");
  await expect(slot(page)).toHaveText(/^Add a label$/i);
  await box("Built with AI").check();
  await expect(slot(page)).toHaveText(/^Built with AI$/i);
  await expect(slot(page)).toHaveCSS("font-weight", "700");

  // A second one, and the same word again adds no second row and ticks nothing.
  await field.fill("Designed for AI");
  await field.press("Enter");
  await field.fill("built with ai");
  await field.press("Enter");
  await expect(picker(page).getByRole("checkbox", { name: /^built with ai$/i })).toHaveCount(1);
  await expect(box("Designed for AI")).not.toBeChecked();
  await box("Designed for AI").check();
  await expect(hero(page).locator(".editor-label-slot > button > span:not([aria-hidden])")).toHaveText([/^Built with AI$/i, /^Designed for AI$/i]);

  // No more than 3 on a study: a fourth can be named, but its tick is refused in words, and the study keeps its 3.
  await field.fill("Design leadership");
  await field.press("Enter");
  await box("Design leadership").check();
  await field.fill("One too many");
  await field.press("Enter");
  await expect(box("One too many")).not.toBeChecked();
  // Full, the box reads as disabled, so the press is forced; a person can still press it, and is told why not.
  await box("One too many").click({ force: true });
  await expect(picker(page).getByRole("alert")).toHaveText("Keep it to 3 labels.");
  await expect(picker(page).getByRole("checkbox", { checked: true })).toHaveCount(3);
  await picker(page).getByRole("button", { name: "Delete the label One too many" }).click();
  await hero(page).getByRole("alertdialog").getByRole("button", { name: "Delete label" }).click();
  await expect(box("One too many")).toHaveCount(0);

  // Unticked, a label leaves the line and stays in the list to tick again.
  await picker(page).getByRole("checkbox", { name: "Design leadership" }).uncheck();
  await expect(slot(page)).not.toContainText(/Design leadership/i);
  await expect(picker(page).getByRole("checkbox", { name: "Design leadership" })).not.toBeChecked();

  // The x after a label deletes it for good, after a question that says what it changes. Keep it: nothing happens.
  const ask = hero(page).getByRole("alertdialog");
  await picker(page).getByRole("button", { name: "Delete the label Design leadership" }).click();
  await expect(ask).toContainText(`Delete the label "Design leadership"? No other study carries it. This can't be undone.`);
  await expect(ask.getByRole("button", { name: "Keep it" })).toBeFocused();
  await ask.getByRole("button", { name: "Keep it" }).click();
  await expect(picker(page).getByRole("checkbox", { name: "Design leadership" })).not.toBeChecked();
  await expect(picker(page).getByLabel("New label")).toBeFocused();
  // Delete label: its row is gone, and the two the study carries stay.
  await picker(page).getByRole("button", { name: "Delete the label Design leadership" }).click();
  await ask.getByRole("button", { name: "Delete label" }).click();
  await expect(picker(page)).toBeVisible();
  await expect(picker(page).getByRole("checkbox", { name: "Design leadership" })).toHaveCount(0);
  await expect(picker(page).getByRole("checkbox", { checked: true })).toHaveCount(2);
  // A ticked one asks the same way, and says this study loses it with its Publish; deleted, it leaves the line too.
  await field.fill("Typo lable");
  await field.press("Enter");
  await box("Typo lable").check();
  await expect(slot(page)).toContainText(/Typo lable/i);
  await picker(page).getByRole("button", { name: "Delete the label Typo lable" }).click();
  await expect(ask).toContainText("On this study it goes with your next Publish.");
  await ask.getByRole("button", { name: "Delete label" }).click();
  await expect(slot(page)).not.toContainText(/Typo lable/i);
  await expect(picker(page).getByRole("checkbox", { name: "Typo lable" })).toHaveCount(0);

  // Esc closes it and focus goes back to the line.
  await page.keyboard.press("Escape");
  await expect(picker(page)).toHaveCount(0);
  await expect(slot(page)).toBeFocused();
  await saved(page);

  // Saved: a reload shows the same two.
  await page.reload();
  await expect(slot(page)).toHaveText(/^Built with AI\s*·\s*Designed for AI$/i, { timeout: 20_000 });

  // A press outside closes the picker. Emptied, the line is "Add a label" again.
  await slot(page).click();
  await picker(page).getByRole("checkbox", { name: "Built with AI" }).uncheck();
  await picker(page).getByRole("checkbox", { name: "Designed for AI" }).uncheck();
  await expect(slot(page)).toHaveText(/^Add a label$/i);
  await hero(page).locator("h1").click();
  await expect(picker(page)).toHaveCount(0);
  await saved(page);

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
