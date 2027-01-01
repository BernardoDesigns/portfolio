import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";
import { fold, menu, pageTools, settle, status, pastSheet } from "./chrome";

/**
 * An Embed block running a trusted widget (lib/content/widgets.ts), on a throwaway made with the New button and deleted at
 * the end. The widget is another site's and CI has no network, so its address is answered here by a stand-in that speaks
 * the same three messages: it says ready, and reports one height for the light theme and another for the dark, whether
 * the theme came in its address or in a message.
 *
 * This is the editor's canvas, where the page's code runs in one window and the block is drawn in another. A widget hears
 * only its parent, so here a theme change loads the widget again with the theme in its address. On the public page the
 * same change is a message to the same frame: tests/site/widget-frame.test.ts holds that.
 */
const TITLE = `E2E widget ${crypto.randomUUID().slice(0, 8)}`;
const SLUG = `e2e-widget-${TITLE.split(" ").at(-1)}`;
const ADDRESS = "https://ask-the-map.bernardodesigns.com/map/embed";
const HEIGHTS = { light: 340, dark: 300 };

const STAND_IN = `<!doctype html><html><head><meta name="color-scheme" content="light dark"><style>html,body{margin:0;background:transparent}</style></head><body><p>stand-in</p><script>
  const tell = (message) => parent.postMessage(message, "*");
  const size = (theme) => tell({ type: "ask-the-map:height", height: theme === "dark" ? ${HEIGHTS.dark} : ${HEIGHTS.light} });
  addEventListener("message", (event) => event.source === parent && event.data && event.data.type === "ask-the-map:theme" && size(event.data.theme));
  size(new URLSearchParams(location.search).get("theme"));
  tell({ type: "ask-the-map:ready" });
</script></body></html>`;

test.use({ viewport: { width: 1280, height: 800 } });

const bar = menu;
const canvas = (page: Page) => page.frameLocator("iframe");
const blocks = (page: Page) => canvas(page).locator("[data-puck-dropzone] .editor-block");
const popover = (page: Page) => page.getByRole("dialog", { name: "Embed block · Settings" });
const box = (page: Page) => canvas(page).locator(".embed .widget-box");
const frame = (page: Page) => box(page).locator("iframe");
const tall = async (page: Page) => Math.round((await box(page).boundingBox())!.height);
/** Sets the page's theme, the way the theme switch does. */
const setTheme = (page: Page, theme: "light" | "dark") => page.locator("html").evaluate((root, next) => root.setAttribute("data-theme", next), theme);

test("a widget in an Embed block: only its own address lands, locked to scripts, themed and sized by its messages alone", async ({ page }) => {
  const asked: string[] = [];
  await page.route(`${ADDRESS}**`, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: STAND_IN });
  });

  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.getByRole("button", { name: "+ New case study" }).click();
  await page.getByLabel("Case study title").fill(TITLE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(blocks(page)).toHaveCount(1, { timeout: 20_000 });

  await canvas(page).getByRole("button", { name: "Add block" }).last().click();
  await canvas(page).getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Embed", exact: true }).click();
  await expect(canvas(page).getByText("Embed selected")).toBeAttached();
  await bar(page).getByRole("button", { name: "Settings" }).click();
  const link = popover(page).getByLabel("Link to embed");

  // What it can't frame stays in the field with the reason, which names what the block takes.
  for (const not of ["https://ask-the-map.bernardodesigns.com:8443/map/embed", "http://example.com/widget", "not a link"]) {
    await link.fill(not);
    await expect(popover(page).getByRole("alert")).toContainText("Paste an https link");
    await expect(popover(page).getByRole("alert")).toContainText("one of your widgets (Ask the map)");
    await expect(canvas(page).locator(".embed iframe")).toHaveCount(0);
  }
  expect(asked).toEqual([]);

  // Any other https page is framed as it is (Bernardo, Dec 24, 2026), in the block's box and the same locked frame as
  // Figma, named by its site: never the widget's bare frame, even on a look-alike of the widget's host.
  await page.route("https://ask-the-map.bernardodesigns.com.evil.example/**", (route) => route.fulfill({ contentType: "text/html", body: "<p>Another page</p>" }));
  await link.fill("https://ask-the-map.bernardodesigns.com.evil.example/map/embed");
  await expect(popover(page).getByRole("alert")).toHaveCount(0);
  await expect(popover(page).getByText("Frames this page in the block's box.")).toBeVisible();
  const plain = canvas(page).locator(".embed .embed-box iframe");
  await expect(plain).toHaveAttribute("src", "https://ask-the-map.bernardodesigns.com.evil.example/map/embed");
  await expect(plain).toHaveAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
  await expect(plain).toHaveAttribute("title", "ask-the-map.bernardodesigns.com.evil.example");
  await expect(canvas(page).locator(".embed .widget-box")).toHaveCount(0);
  expect(asked).toEqual([]);
  await link.fill("");
  await expect(canvas(page).locator(".embed iframe")).toHaveCount(0);

  // The link as the browser gives it (Bernardo, Dec 24, 2026: it "didn't take"): any page on the widget's site means
  // the widget. The frame still loads the listed address, and the field shows that address once it is left.
  await link.fill("ask-the-map.bernardodesigns.com/map?from=home#top");
  await expect(popover(page).getByRole("alert")).toHaveCount(0);
  await expect(canvas(page).locator(".embed iframe")).toHaveAttribute("src", /^https:\/\/ask-the-map\.bernardodesigns\.com\/map\/embed\?theme=(light|dark)$/);
  await link.blur();
  await expect(link).toHaveValue(ADDRESS);
  await link.fill("");
  await expect(canvas(page).locator(".embed iframe")).toHaveCount(0);

  await link.fill(ADDRESS);
  await expect(popover(page).getByRole("alert")).toHaveCount(0);
  await expect(popover(page).getByText("Runs Ask the map on the page")).toBeVisible();
  await expect(popover(page).getByRole("list", { name: "Poster image" })).toHaveCount(0);

  // Framed from the list's address with the page's theme in it, locked to scripts alone, named, with no box around it.
  await expect(frame(page)).toHaveAttribute("src", /^https:\/\/ask-the-map\.bernardodesigns\.com\/map\/embed\?theme=(light|dark)$/);
  await expect(frame(page)).toHaveAttribute("sandbox", "allow-scripts");
  await expect(frame(page)).toHaveAttribute("title", "Ask the map");
  expect(await frame(page).getAttribute("allow")).toBeNull();
  expect(await box(page).evaluate((el) => [getComputedStyle(el).backgroundImage, getComputedStyle(el).borderTopWidth, getComputedStyle(el).outlineStyle, getComputedStyle(el.querySelector("iframe")!).borderTopWidth])).toEqual(["none", "0px", "none", "0px"]);
  await expect(canvas(page).locator(".embed .embed-box")).toHaveCount(0);

  // The frame takes the height the widget reports, and fills its box: no inner scrollbar, nothing cut off.
  const theme = new URL((await frame(page).getAttribute("src"))!).searchParams.get("theme") as "light" | "dark";
  const other = theme === "dark" ? "light" : "dark";
  await expect.poll(() => tall(page)).toBe(HEIGHTS[theme]);
  expect(Math.round((await frame(page).boundingBox())!.height)).toBe(HEIGHTS[theme]);

  // A theme change reaches the widget, and back again.
  await setTheme(page, other);
  await expect(frame(page)).toHaveAttribute("src", `${ADDRESS}?theme=${other}`);
  await expect.poll(() => tall(page)).toBe(HEIGHTS[other]);
  await setTheme(page, theme);
  await expect.poll(() => tall(page)).toBe(HEIGHTS[theme]);
  await expect(frame(page)).toHaveAttribute("sandbox", "allow-scripts");

  // A height or a ready from any other window changes nothing: the page itself, and another frame on it.
  await canvas(page).locator("html").evaluate(() => {
    window.postMessage({ type: "ask-the-map:height", height: 999 }, "*");
    window.postMessage({ type: "ask-the-map:ready" }, "*");
    const stranger = document.createElement("iframe");
    stranger.setAttribute("sandbox", "allow-scripts");
    stranger.srcdoc = '<script>parent.postMessage({ type: "ask-the-map:height", height: 999 }, "*"); parent.postMessage({ type: "stranger:done" }, "*")</script>';
    return new Promise<void>((done) => {
      addEventListener("message", (event) => event.data?.type === "stranger:done" && done());
      document.body.append(stranger);
    });
  });
  await page.waitForTimeout(300);
  expect(await tall(page)).toBe(HEIGHTS[theme]);

  // No height to set by hand: the corner points keep the columns and leave the height alone.
  await page.keyboard.press("Escape");
  await settle(page);
  const point = canvas(page).locator('.editor-point[data-corner="br"]').first();
  await point.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(await tall(page)).toBe(HEIGHTS[theme]);
  await page.keyboard.press("ArrowLeft");
  await expect(canvas(page).getByText(/^Columns \d+ to \d+ of 12$/)).toBeAttached();

  // The draft saves with the widget's address in it, and a reload brings the widget back.
  await fold(page);
  await page.waitForTimeout(2_500);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
  await page.reload();
  await expect(blocks(page)).toHaveCount(2, { timeout: 20_000 });
  await expect(frame(page)).toHaveAttribute("sandbox", "allow-scripts");
  await expect.poll(() => tall(page)).toBeLessThanOrEqual(HEIGHTS.light);

  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
  await page.getByRole("button", { name: "Delete case study" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
});
