import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, status } from "./chrome";

/** The study's settings and the header's frame, on a throwaway made with the New button and deleted at the end. */
const TITLE = `E2E settings ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-settings-${TITLE.split(" ").at(-1)}`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const popover = (page: Page) => page.getByRole("dialog", { name: "Case study · Settings" });
const field = (page: Page, name: string) => popover(page).getByLabel(name, { exact: true });

async function openFromMenu(page: Page) {
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: /^Settings/ }).click();
  await expect(popover(page)).toBeVisible();
}

test("study settings from Page > Settings and the header's frame: saved, reloaded, empty optional fields save", async ({ page }) => {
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
  // Emptied optional fields never block a draft save. A half-typed order holds the last number.
  await field(page, "Promise, first part").fill("");
  await field(page, "Hover line").fill("");
  await field(page, "Order on the work page").fill("-");
  await field(page, "Order on the work page").fill("99999999999999999999");
  await page.keyboard.press("Escape");
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  // The header is framed: Tab to it, Enter selects it, and the bar has nothing to move.
  await canvas(page).getByRole("button", { name: "Case study header", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await expect(canvas(page).getByText("Case study header selected")).toBeAttached();
  // The header keeps its place: its frame draws no handle and no points.
  await expect(canvas(page).locator(".editor-frame")).toHaveCount(1);
  await expect(canvas(page).locator(".editor-handle, .editor-point")).toHaveCount(0);
  await expect(bar(page).getByRole("button", { name: "Move up" })).toHaveAttribute("aria-disabled", "true");
  await expect(bar(page).getByRole("button", { name: "Move down" })).toHaveAttribute("aria-disabled", "true");
  // Its Settings are the study's. Esc closes them and the header stays selected; the next Esc lets it go.
  await bar(page).getByRole("button", { name: "Settings" }).click();
  await expect(popover(page)).toBeVisible();
  await expect(field(page, "Hover line")).toHaveValue("");
  // Least room: in a short window the popover takes the room it has and scrolls inside it, never past the window, so
  // its last field can still be reached.
  await page.setViewportSize({ width: 1280, height: 420 });
  await expect
    .poll(async () => {
      const box = await popover(page).boundingBox();
      return !!box && box.y >= 0 && box.y + box.height <= 420;
    })
    .toBe(true);
  expect(await popover(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await field(page, "Hover line").scrollIntoViewIfNeeded();
  await expect(field(page, "Hover line")).toBeInViewport();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  await expect(bar(page)).toHaveAttribute("aria-label", "Block tools");
  await canvas(page).getByRole("button", { name: "Case study header", exact: true }).focus();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);

  // Selecting a block lets the header go.
  await canvas(page).getByRole("button", { name: "Case study header", exact: true }).focus();
  await page.keyboard.press("Enter");
  await canvas(page).getByRole("button", { name: "Text", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(canvas(page).getByText("Text selected")).toBeAttached();
  await expect(canvas(page).getByText("Case study header selected")).toHaveCount(0);
  await fold(page);

  // The header's add line puts a block first.
  await canvas(page).getByRole("button", { name: "Add block" }).first().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Quote" }).click();
  await expect(blocks(page)).toHaveCount(2);
  await expect(blocks(page).first().locator("blockquote")).toBeAttached();
  await fold(page);

  // Gone again: delete the throwaway.
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
