import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { TEXT_END, fold, menu, pageTools, status } from "./chrome";

/** The study's settings and the fixed hero (typed in place, cover selected), on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E settings ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-settings-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const popover = (page: Page) => page.getByRole("dialog", { name: "Case study · Settings" });
const hero = (page: Page) => canvas(page).locator("header.case-header");
const coverPopover = (page: Page) => page.getByRole("dialog", { name: "Cover" });
const field = (page: Page, name: string) => popover(page).getByLabel(name, { exact: true });

async function openFromMenu(page: Page) {
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: /^Settings/ }).click();
  await expect(popover(page)).toBeVisible();
}

test("study settings from Page > Settings and the fixed hero: saved, reloaded, empty optional fields save", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  // Page > Settings: the slug shows, read only, and takes first focus.
  await openFromMenu(page);
  await expect(page.getByRole("menu", { name: "Page menu" })).toHaveCount(0);
  await expect(field(page, "Slug")).toHaveValue(SLUG);
  await expect(field(page, "Slug")).toHaveAttribute("readonly", "");
  await expect(field(page, "Slug")).toBeFocused();
  await field(page, "Hidden from the work page").check();
  await field(page, "Order on the work page").fill("3");
  await field(page, "Promise, first part").fill("Made calm");
  // A press in a field takes focus there, as typing needs (the bar around it holds presses).
  await field(page, "Hover line").click();
  await expect(field(page, "Hover line")).toBeFocused();
  await page.keyboard.type("A hover");
  // Tags: commas between them. A list past the rule says why and the study keeps the last good one.
  await field(page, "Tags").fill("First tag,  Second ,");
  await field(page, "Tags").fill("First tag, Second, first tag");
  await expect(popover(page).getByRole("alert")).toHaveText('"first tag" is there twice.');
  // Esc closes the popover alone: the bar stays in page mode, and focus goes to the Page button (the menu item that
  // opened it is gone).
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  await expect(menu(page)).toHaveCount(0);
  await expect((await pageTools(page)).getByRole("button", { name: "Page" })).toBeFocused();
  // Esc from a bar control closes it too.
  await openFromMenu(page);
  await (await pageTools(page)).getByRole("button", { name: "Desktop preview" }).focus();
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  // Saved: a reload shows the same.
  await page.reload();
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });
  await openFromMenu(page);
  await expect(field(page, "Hidden from the work page")).toBeChecked();
  await expect(field(page, "Order on the work page")).toHaveValue("3");
  await expect(field(page, "Promise, first part")).toHaveValue("Made calm");
  await expect(field(page, "Promise, second part")).toHaveValue("");
  await expect(field(page, "Hover line")).toHaveValue("A hover");
  await expect(field(page, "Tags")).toHaveValue("First tag, Second");
  // Emptied optional fields never block a draft save. A half-typed order holds the last number.
  await field(page, "Promise, first part").fill("");
  await field(page, "Hover line").fill("");
  await field(page, "Tags").fill("");
  await field(page, "Order on the work page").fill("-");
  await field(page, "Order on the work page").fill("99999999999999999999");
  await page.keyboard.press("Escape");
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  // The hero's layout is fixed: its ground isn't an element. A press there opens no menu and selects nothing.
  await hero(page).locator(".case-eyebrow span[aria-hidden]").first().click();
  await expect(menu(page)).toHaveCount(0);
  await expect(canvas(page).locator(".editor-frame")).toHaveCount(0);
  // Its words are typed where they sit, with no tools: the headline takes the caret and no menu comes up.
  const headline = hero(page).locator("h1 [contenteditable]");
  await headline.click();
  await expect(headline).toBeFocused();
  await page.keyboard.press(TEXT_END);
  await page.keyboard.type(" typed");
  await expect(hero(page).locator("h1")).toHaveText(new RegExp(`^${TITLE} typed$`, "i"));
  await expect(menu(page)).toHaveCount(0);
  // The year is a field too: a whole year is kept, anything else gives the stored year back.
  const year = hero(page).getByRole("textbox", { name: "Year" });
  await year.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("2019");
  await page.keyboard.press("Enter");
  await expect(year).toHaveText("2019");
  await expect(year).not.toBeFocused();
  await year.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("soon");
  await page.keyboard.press("Enter");
  await expect(year).toHaveText("2019");
  await expect(menu(page)).toHaveCount(0);

  // The cover is the one part that is selected: a click gives image tools with Replace image, Edit and Alt text, and nothing
  // that would move, size, caption or delete it.
  const cover = hero(page).locator("> img");
  await cover.click();
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await expect(cover).toHaveAttribute("data-edit-selected", "");
  await expect(bar(page).getByRole("button")).toHaveText(["Replace image", "Edit", "Alt text"]);
  await expect(canvas(page).locator(".editor-frame, .editor-handle, .editor-point")).toHaveCount(0);
  // Alt text opens the cover's own popover at that field. Esc closes it and the cover stays selected; the next Esc
  // lets it go.
  await bar(page).getByRole("button", { name: "Alt text" }).click();
  await expect(coverPopover(page).getByLabel("Alt text")).toBeFocused();
  await coverPopover(page).getByLabel("Alt text").fill("The cover, described");
  await page.keyboard.press("Escape");
  await expect(coverPopover(page)).toHaveCount(0);
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");
  await expect(cover).toHaveAttribute("alt", "The cover, described");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(cover).not.toHaveAttribute("data-edit-selected", "");
  // By keyboard: the header's Tab stop is the cover's, and Enter selects it.
  await canvas(page).getByRole("button", { name: "Cover image", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Image tools");

  // Selecting a block lets the cover go.
  await canvas(page).getByRole("button", { name: "Text", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(canvas(page).getByText("Text selected")).toBeAttached();
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await expect(cover).not.toHaveAttribute("data-edit-selected", "");
  await fold(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  // Least room: in a short window the study's popover takes the room it has and scrolls inside it, never past the
  // window, so its last field can still be reached.
  await openFromMenu(page);
  await page.setViewportSize({ width: 1280, height: 420 });
  await expect
    .poll(async () => {
      const box = await popover(page).boundingBox();
      return !!box && box.y >= 0 && box.y + box.height <= 420;
    })
    .toBe(true);
  // It, or the layer it sits in, scrolls.
  expect(await popover(page).evaluate((el) => [el, el.parentElement!].some((at) => at.scrollHeight > at.clientHeight))).toBe(true);
  await field(page, "Tags").scrollIntoViewIfNeeded();
  await expect(field(page, "Tags")).toBeInViewport();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);

  // The header's add line puts a block first.
  await canvas(page).getByRole("button", { name: "Add block" }).first().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Divider" }).click();
  await expect(blocks(page)).toHaveCount(2);
  await expect(blocks(page).first().locator("hr")).toBeAttached();
  await fold(page);

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
