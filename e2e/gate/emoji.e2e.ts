import { devices, expect, test, type Page } from "@playwright/test";
import { fold, menu, pageTools, pastSheet, status, TEXT_END } from "./chrome";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";

/**
 * The emoji picker in the text bar (docs/specs/emoji-picker.md; Bernardo's pick, Jan 2, 2027: "opt-1: A picker in the
 * bar"). The face after Link opens a layer in the link layer's place; a press puts an emoji at the caret and the layer
 * stays open. With a mouse only: a touch screen's bar has no face. Edits a throwaway study's draft only.
 */
const canvas = (page: Page) => page.frameLocator("iframe");
const text = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror").first();
const face = (page: Page) => menu(page).getByRole("button", { name: "Emoji", exact: true });
const layer = (page: Page) => page.getByRole("dialog", { name: "Emoji" });
const search = (page: Page) => layer(page).getByRole("textbox", { name: "Search emoji" });
const cell = (page: Page, name: string) => layer(page).getByRole("button", { name, exact: true });
const lately = (page: Page) =>
  layer(page).getByRole("region", { name: "Lately" }).getByRole("button").evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")));

async function signIn(page: Page, slug: string) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.goto(`/edit/work/${slug}`);
  await expect(text(page)).toBeVisible({ timeout: 20_000 });
}

test.describe("with a mouse", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the face after Link opens the picker: search, a press places at the caret, the layer stays, Esc hands the caret back", async ({ page }) => {
    await signIn(page, THROWAWAY.emoji);
    await text(page).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Launch day");
    await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");

    // The face sits right after Link, and says what it opens.
    const names = await menu(page).getByRole("button").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label") ?? b.textContent));
    expect(names[names.indexOf("Link") + 1]).toBe("Emoji");
    await expect(face(page)).toHaveAttribute("aria-expanded", "false");
    await face(page).click();
    await expect(layer(page)).toBeVisible();
    await expect(face(page)).toHaveAttribute("aria-expanded", "true");
    await expect(face(page)).toHaveAttribute("aria-pressed", "true");
    await expect(search(page)).toBeFocused();
    // The whole list, by group, with no Lately yet. The face is upright, not turned as a caret is.
    await expect(layer(page).getByRole("heading")).toHaveText(
      ["Smileys and feelings", "People", "Animals and nature", "Food and drink", "Travel and places", "Activities", "Objects", "Symbols", "Flags"],
      { timeout: 15_000 },
    );
    expect(await face(page).locator("svg").evaluate((svg) => getComputedStyle(svg).transform)).toBe("none");
    // The layer hangs under the bar at its left edge, and its list scrolls inside it: the field stays in view.
    const [bar, box] = [(await menu(page).boundingBox())!, (await layer(page).boundingBox())!];
    expect(Math.abs(box.x - bar.x)).toBeLessThanOrEqual(2);
    expect(box.y + box.height).toBeLessThanOrEqual(800 - 8 + 1);
    expect(await layer(page).locator(".editor-emoji-list").evaluate((list) => list.scrollHeight > list.clientHeight)).toBe(true);

    // Search, Down, Return: the rocket goes in after the words, and the layer is still there.
    await page.keyboard.type("rocket");
    await expect(layer(page).getByRole("heading")).toHaveCount(0);
    await expect(layer(page).getByRole("button").first()).toHaveAttribute("aria-label", "rocket");
    await page.keyboard.press("ArrowDown");
    await expect(cell(page, "rocket")).toBeFocused();
    // The cell the arrows are on shows it, though the key came from a typed field.
    expect(await cell(page, "rocket").evaluate((one) => getComputedStyle(one).outlineStyle)).toBe("solid");
    await page.keyboard.press("Enter");
    await expect(text(page)).toHaveText("Launch day🚀");
    await expect(layer(page)).toBeVisible();

    // A press with the mouse places the next one right after it, and leaves focus where it was.
    await page.keyboard.press("ArrowUp");
    await expect(search(page)).toBeFocused();
    await search(page).fill("check mark button");
    await cell(page, "check mark button").click();
    await expect(text(page)).toHaveText("Launch day🚀✅");
    await expect(search(page)).toBeFocused();
    await expect(layer(page)).toBeVisible();

    // Esc closes the layer alone: the bar stays, the caret is back in the text after what went in.
    await page.keyboard.press("Escape");
    await expect(layer(page)).toHaveCount(0);
    await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
    await expect(face(page)).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.type("!");
    await expect(text(page)).toHaveText("Launch day🚀✅!");

    // Opened again: Lately, the newest first. The face closes it too.
    await face(page).click();
    await expect.poll(() => lately(page)).toEqual(["check mark button", "rocket"]);
    await face(page).click();
    await expect(layer(page)).toHaveCount(0);

    // With words selected, a press replaces them.
    await page.keyboard.press(TEXT_END);
    // Three steps back: the "!", the check and the rocket, each one step though the rocket is two code units.
    for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowLeft");
    await face(page).click();
    await cell(page, "rocket").first().click();
    await expect(text(page)).toHaveText("Launch day🚀");

    // Another tool closes the layer: one layer hangs from the bar at a time.
    await menu(page).getByRole("button", { name: "Link", exact: true }).click();
    await expect(layer(page)).toHaveCount(0);
    await expect(page.getByLabel("Link address")).toBeVisible();
    await page.keyboard.press("Escape");

    // Undo in the search field is the field's own: the page's last edit stays.
    await text(page).click();
    await face(page).click();
    await expect(search(page)).toBeFocused();
    await page.keyboard.type("zz");
    await expect(search(page)).toHaveValue("zz");
    await page.keyboard.press("ControlOrMeta+z");
    // The field's own typing is what went, and after a wait for anything late the page's words are as they were.
    await expect(search(page)).not.toHaveValue("zz");
    await page.waitForTimeout(500);
    await expect(text(page)).toHaveText("Launch day🚀");
    await expect(layer(page)).toBeVisible();

    // A press on a picture, which takes no caret, closes the layer: the bar is the picture's, not the old text's.
    await canvas(page).locator("[data-puck-dropzone] .editor-block figure img").first().click();
    await expect(layer(page)).toHaveCount(0);
    await expect(menu(page)).toHaveAttribute("aria-label", "Image tools");

    // A press on the page outside closes it, with the bar.
    await text(page).click();
    await face(page).click();
    await expect(layer(page)).toBeVisible();
    await fold(page);
    await expect(layer(page)).toHaveCount(0);

    // Saved as the plain characters they are, and Lately is this browser's: both are there after a reload.
    await page.waitForTimeout(2_500);
    await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
    await page.reload();
    await expect(text(page)).toHaveText("Launch day🚀", { timeout: 20_000 });
    await text(page).click();
    await face(page).click();
    await expect.poll(() => lately(page)).toEqual(["rocket", "check mark button"]);
    await page.keyboard.press("Escape");

    // Undo, from the page tools, takes the last one out again. An emoji is a step of its own once the editor has
    // noted it, as typing is: a second and a half, which is waited here.
    await text(page).click();
    await page.keyboard.press(TEXT_END);
    await face(page).click();
    await cell(page, "rocket").first().click();
    await expect(text(page)).toHaveText("Launch day🚀🚀");
    await page.waitForTimeout(1_500);
    await page.keyboard.press("Escape");
    await fold(page);
    await (await pageTools(page)).getByRole("button", { name: "Undo" }).click();
    await expect(text(page)).toHaveText("Launch day🚀");
  });
});

test.describe("on a phone, by touch", () => {
  const { defaultBrowserType: _engine, ...iphone } = devices["iPhone 13"];
  test.use(iphone);

  test("the text bar has no face: the keyboard has its own emoji key", async ({ page }) => {
    await signIn(page, THROWAWAY.emojiPhone);
    await text(page).scrollIntoViewIfNeeded();
    const at = (await text(page).boundingBox())!;
    await page.touchscreen.tap(at.x + 40, at.y + 12);
    await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
    await expect(menu(page).getByRole("button", { name: "Link", exact: true })).toHaveCount(1);
    // Left out whole: no box, no Tab stop, nothing for the strip to count.
    await expect(menu(page).locator(".editor-emoji-tool")).toBeHidden();
    await expect(face(page)).toHaveCount(0);
  });
});
