import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";
import { chip, fold, menu, pastSheet } from "./chrome";

/**
 * Four things Bernardo asked for on Dec 27, 2026: a password manager can fill the sign-in, the draft sheet seen before
 * the sign-in dialog does not come down again after the password, a study opened from a row in edit mode plays its
 * header in as the public page does, and a selected block wore a pinned edit dot at its top center. And what he asked
 * for on Dec 28, after using it: the dot is the mouse all over the page and parks in the open element's menu instead,
 * every block's menu has the move arrows, and pasted Markdown lands formatted. Only the last two tests save, to a
 * throwaway of their own.
 */
const SLUG = THROWAWAY.hidden;
const EDITED = THROWAWAY.paste;
const sheet = (page: Page) => page.locator(".draft-sheet");
const canvas = (page: Page) => page.frameLocator("iframe");
const dot = (page: Page) => page.locator(".pointer-dot");

test.use({ viewport: { width: 1280, height: 800 } });

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

test("the sign-in form gives a password manager a name and a password to file, and shows only the password", async ({ page }) => {
  await page.goto("/edit/sign-in");
  const form = page.locator(".editor-dialog form");
  const name = form.locator("input[autocomplete='username']");
  await expect(name).toHaveAttribute("name", "username");
  await expect(name).toHaveAttribute("type", "text");
  await expect(name).not.toHaveValue("");
  await expect(name).toBeHidden();
  const password = form.locator("input[autocomplete='current-password']");
  await expect(password).toHaveAttribute("name", "password");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toBeFocused();
  // The name comes before the password in the form, where a manager looks for it, and Tab never lands on it.
  expect(await form.evaluate((el) => [...el.querySelectorAll("input")].map((input) => input.name))).toEqual(["username", "password"]);
  await expect(page.getByRole("textbox")).toHaveCount(1);
});

test("the sheet seen on the way to the sign-in dialog does not come down again after the password", async ({ page }) => {
  // A browser that has edited before, signed out: the key lowers the sheet over the public page, then sign-in asks.
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("edit-known", "1"));
  await expect(page.locator("html")).toHaveAttribute("data-edit-key", "on");
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(sheet(page)).toHaveAttribute("data-way", "in");
  await expect(page).toHaveURL(/\/edit\/sign-in/, { timeout: 10_000 });
  await expect(sheet(page)).toHaveCount(0);
  // A second sheet would clear by itself after its 3 seconds, and a look at the end would miss it. So every sheet put on
  // the page from here on is counted. The way in from the dialog loads no new document, so the count lasts.
  await page.evaluate(() => {
    const seen = window as unknown as { sheets?: number };
    seen.sheets = 0;
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes)
        for (const node of addedNodes) if (node instanceof Element && node.matches(".draft-sheet")) seen.sheets! += 1;
    }).observe(document.body, { childList: true });
  });
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  // The editor is up and takes a press, and no sheet came down over it on the way.
  await expect(chip(page)).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => (window as unknown as { sheets?: number }).sheets)).toBe(0);
  expect(await page.evaluate(() => sessionStorage.getItem("draft-sheet-seen"))).toBeNull();
});

test("a study opened from an index row in edit mode drains the list, then its headline slides in and the rest fades in", async ({ page }) => {
  await signIn(page);
  const row = page.locator(`a[href='/edit/work/${SLUG}']`).first();
  // Pressed a fifth of the way along the row, well off the middle, so the pour's first board says where the press was.
  const pressed = (await row.boundingBox())!;
  const share = (pressed.x + pressed.width * 0.2) / 1280;
  await row.click({ position: { x: pressed.width * 0.2, y: pressed.height / 2 } });
  // The list drains before the page goes, as the public index does.
  await expect(page.locator("[data-case-drain]")).toHaveCount(1);
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  const root = canvas(page).locator("html");
  await expect(root).toHaveAttribute("data-case-open", "", { timeout: 20_000 });
  // Behind it the 14 boards pour, as on the public page, each with its own turn counted from the row's press.
  await expect(root).toHaveAttribute("data-pouring", "");
  const boards = await canvas(page).locator(".pour > i").evaluateAll((all) =>
    all.map((board) => {
      const box = board.getBoundingClientRect();
      const width = board.ownerDocument.documentElement.clientWidth;
      return { turn: Number((board as HTMLElement).style.getPropertyValue("--turn")), from: box.left / width, to: box.right / width };
    }),
  );
  expect(boards.map((board) => board.turn).sort((a, b) => a - b)).toEqual(Array.from({ length: 14 }, (_, k) => k));
  // The first board is the one under the press, which crossed the page load as a share of the window's width.
  const first = boards.find((board) => board.turn === 0)!;
  expect(first.from).toBeLessThanOrEqual(share);
  expect(first.to).toBeGreaterThanOrEqual(share);
  expect(await canvas(page).locator("main.seam").evaluate((main) => getComputedStyle(main, "::before").backgroundImage)).toBe("none");
  // While the mark is on, the headline is sliding and fading in and the rest of the header fades in after it: the
  // public page's own keyframes, read off the running animations.
  const running = await canvas(page).locator(".case-header").evaluate((header) => {
    const names = (el: Element) => el.getAnimations().map((animation) => (animation as CSSAnimation).animationName);
    return { h1: names(header.querySelector(":scope > h1")!), rest: [...header.children].filter((el) => el.tagName !== "H1").map(names) };
  });
  expect(running.h1.sort()).toEqual(["case-fade", "case-slide"]);
  expect(running.rest.length).toBeGreaterThan(0);
  for (const names of running.rest) expect(names).toEqual(["case-fade"]);
  // The public page's own values, with no wait for a drain that is already over.
  const h1 = canvas(page).locator(".case-header > h1");
  await expect(root).not.toHaveAttribute("data-case-open", "", { timeout: 5000 });
  await expect(h1).toHaveCSS("opacity", "1");
  await expect(h1).toHaveCSS("translate", "none");
  // The pour ends by itself and the canvas's seams are their own drawing again.
  await expect(root).not.toHaveAttribute("data-pouring", "", { timeout: 6000 });
  expect(await canvas(page).locator("main.seam").evaluate((main) => getComputedStyle(main, "::before").backgroundImage)).not.toBe("none");
  // Only a row does it: the same editor loaded again plays nothing.
  await page.reload();
  await expect(canvas(page).locator(".case-header > h1")).toBeVisible({ timeout: 20_000 });
  await expect(canvas(page).locator("html")).not.toHaveAttribute("data-case-open", "");
  await expect(canvas(page).locator("html")).not.toHaveAttribute("data-pouring", "");
  expect(await canvas(page).locator(".case-header > h1").evaluate((el) => el.getAnimations().length)).toBe(0);
});

test("the mouse wears the edit dot all over the page; an open element parks it in its menu, and a press outside lets it go", async ({ page }) => {
  await signIn(page);
  await page.goto(`/edit/work/${SLUG}`);
  const block = canvas(page).locator("[data-puck-dropzone] .editor-block").first();
  await expect(block).toBeVisible({ timeout: 20_000 });
  await block.scrollIntoViewIfNeeded();
  const root = canvas(page).locator("html");
  const cursorAt = (x: number, y: number) => root.evaluate((_, [left, top]) => getComputedStyle(document.elementFromPoint(left, top)!).cursor, [x, y]);
  const spot = async () => {
    const on = await dot(page).boundingBox();
    return on ? [Math.round(on.x + on.width / 2), Math.round(on.y + on.height / 2)] : null;
  };
  // The page's ground, in the gutter beside the blocks: nothing there to edit, and the dot is the mouse all the same
  // (Bernardo, Dec 28, 2026).
  const box = (await block.boundingBox())!;
  const ground = [12, Math.round(box.y + box.height / 2)] as const;
  await page.mouse.move(ground[0] + 20, ground[1]);
  await page.mouse.move(...ground, { steps: 3 });
  await expect(dot(page)).toBeVisible();
  await expect.poll(spot, { timeout: 5000 }).toEqual([...ground]);
  expect(await cursorAt(...ground)).toBe("none");
  // Over the block too.
  const inside = [Math.round(box.x + 80), Math.round(box.y + box.height / 2)] as const;
  await page.mouse.move(...inside, { steps: 3 });
  await expect.poll(spot, { timeout: 5000 }).toEqual([...inside]);
  expect(await cursorAt(...inside)).toBe("none");
  await expect(root).not.toHaveAttribute("data-edit-parked", "");

  // Selected from its Tab stop, so no caret opens in its text: the menu comes up with the dot parked at its head, the
  // mouse lets go of its own, and the browser's pointer is back, on the block and on the ground alike.
  await block.locator("> .editor-pick").focus();
  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeVisible();
  const parked = menu(page).locator("> .editor-lead > .editor-parked");
  await expect(parked).toBeVisible();
  await expect(root).toHaveAttribute("data-edit-parked", "");
  await expect(dot(page)).toBeHidden();
  await page.mouse.move(inside[0] + 10, inside[1], { steps: 2 });
  await expect(dot(page)).toBeHidden();
  expect(await cursorAt(inside[0] + 10, inside[1])).not.toBe("none");
  expect(await cursorAt(...ground)).not.toBe("none");
  // Nothing is drawn on the block itself any more: it covered too much of a small one.
  await expect(canvas(page).locator(".editor-pin")).toHaveCount(0);
  // The parked dot is the first thing in the pill, 32px, beside the tools and clear of them.
  const seat = await menu(page).evaluate((bar) => {
    const [pill, on, first] = [bar.getBoundingClientRect(), bar.querySelector(".editor-parked")!.getBoundingClientRect(), bar.querySelector(".editor-btn")!.getBoundingClientRect()];
    return { size: Math.round(on.width), inside: on.left >= pill.left && on.top >= pill.top && on.bottom <= pill.bottom, before: on.right <= first.left, centered: Math.abs(on.top + on.height / 2 - (pill.top + pill.height / 2)) < 1 };
  });
  expect(seat).toEqual({ size: 32, inside: true, before: true, centered: true });

  // A scroll: the menu is placed again inside the scroll event itself, so it is never a frame behind its block.
  const gap = async (scroll: number) => {
    const inFrame = page.frames().find((each) => each !== page.mainFrame())!;
    return inFrame.evaluate(
      (by) =>
        new Promise<number>((done) => {
          const read = () => window.parent.document.querySelector(".editor-pointer")!.getBoundingClientRect().top - document.querySelector(".editor-frame")!.getBoundingClientRect().bottom;
          if (!by) return done(read());
          window.addEventListener("scroll", () => done(read()), { once: true });
          window.scrollBy(0, by);
        }),
      scroll,
    );
  };
  const before = await gap(0);
  expect(await gap(48)).toBeCloseTo(before, 0);
  expect(await gap(-31)).toBeCloseTo(before, 0);

  // A press on the ground lets go: the menu folds, and the dot is back on the mouse where the mouse is, with no move.
  await page.mouse.move(...ground, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
  await expect(menu(page)).toHaveCount(0);
  await expect(root).not.toHaveAttribute("data-edit-parked", "");
  await expect(dot(page)).toBeVisible();
  await expect.poll(spot, { timeout: 5000 }).toEqual([...ground]);
  expect(await cursorAt(...ground)).toBe("none");
});

test("a field that opens the menu with no frame parks the dot too, nothing is left in the page's corner, and a wheel scroll moves page and menu as one", async ({ page }) => {
  await signIn(page);
  await page.goto(`/edit/work/${SLUG}`);
  // The header's summary: rich text, so it opens the text tools, and the header draws no frame around it.
  const summary = canvas(page).locator(".case-header .ProseMirror[contenteditable=true]").first();
  await expect(summary).toBeVisible({ timeout: 20_000 });
  await summary.click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  await expect(canvas(page).locator(".editor-frame")).toHaveCount(0);
  await expect(menu(page).locator(".editor-parked")).toBeVisible();
  await expect(canvas(page).locator("html")).toHaveAttribute("data-edit-parked", "");
  await expect(dot(page)).toBeHidden();
  // The summary is text but no block: nothing to move, copy or delete, so no arrows here.
  await expect(menu(page).getByRole("button", { name: "Move up" })).toHaveCount(0);
  const inFrame = () => page.frames().find((each) => each !== page.mainFrame())!;
  const gapNow = () =>
    inFrame().evaluate(() => {
      const field = document.querySelector(".case-header .ProseMirror[contenteditable=true]")!.getBoundingClientRect();
      return Math.round(window.parent.document.querySelector(".editor-pointer")!.getBoundingClientRect().top - field.bottom);
    });
  const gap = await gapNow();
  // A wheel over the page: the scroll is made by the editor, in step with the menu, and the browser's own is called off.
  await inFrame().evaluate(() => {
    const kept = ((window as unknown as { __wheels: boolean[] }).__wheels = [] as boolean[]);
    window.addEventListener("wheel", (event) => kept.push(event.defaultPrevented));
  });
  const box = (await summary.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 10);
  const from = await inFrame().evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 90);
  await expect.poll(() => inFrame().evaluate(() => window.scrollY)).toBe(from + 90);
  expect(await inFrame().evaluate(() => (window as unknown as { __wheels: boolean[] }).__wheels)).toEqual([true]);
  expect(await gapNow()).toBe(gap);
  // Let go of the field. Nothing the editor drew is left on the page: the dot that used to be set on a field stayed
  // behind in the page's top corner when its field went away (Bernardo, Dec 28, 2026).
  await fold(page);
  await expect(canvas(page).locator(".editor-pin")).toHaveCount(0);
  expect(await inFrame().evaluate(() => [...document.body.children].filter((el) => el.matches("span")).length)).toBe(0);
});

test("a text block's menu has the two move arrows, and they move the block", async ({ page }) => {
  await signIn(page);
  await page.goto(`/edit/work/${EDITED}`);
  const blocks = canvas(page).locator("[data-puck-dropzone] > * > .editor-block");
  await expect(blocks.first()).toBeVisible({ timeout: 20_000 });
  // Each block by its words, in page order.
  const ids = () => blocks.evaluateAll((all) => all.map((el) => (el.textContent ?? "").slice(0, 60)));
  // A rich text block, typed in: the caret opens the text tools.
  const text = canvas(page).locator("[data-puck-dropzone] .editor-block .ProseMirror[contenteditable=true]").first();
  await text.scrollIntoViewIfNeeded();
  await text.click();
  await expect(menu(page)).toHaveAttribute("aria-label", "Text tools");
  const [up, down] = [menu(page).getByRole("button", { name: "Move up" }), menu(page).getByRole("button", { name: "Move down" })];
  await expect(up).toBeVisible();
  await expect(down).toBeVisible();
  const order = await ids();
  const mine = await text.evaluate((el) => (el.closest(".editor-block")!.textContent ?? "").slice(0, 60));
  const at = order.indexOf(mine);
  // Down one place, then back up: the block trades places with its neighbour each time.
  const moved = at < order.length - 1 ? down : up;
  const back = moved === down ? up : down;
  await moved.click();
  const step = moved === down ? 1 : -1;
  await expect.poll(async () => (await ids()).indexOf(mine)).toBe(at + step);
  await expect(menu(page)).toBeVisible();
  await menu(page).getByRole("button", { name: back === up ? "Move up" : "Move down" }).click();
  await expect.poll(ids).toEqual(order);
});

test("Markdown pasted into rich text lands formatted, and into a plain field as its words", async ({ page }) => {
  await signIn(page);
  await page.goto(`/edit/work/${EDITED}`);
  const paste = (text: string) =>
    page.frames().find((each) => each !== page.mainFrame())!.evaluate((plain) => {
      const data = new DataTransfer();
      data.setData("text/plain", plain);
      const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
      document.activeElement!.dispatchEvent(event);
      return event.defaultPrevented;
    }, text);
  // The header's summary is rich text.
  const summary = canvas(page).locator(".case-header .ProseMirror[contenteditable=true]").first();
  await expect(summary).toBeVisible({ timeout: 20_000 });
  await summary.click();
  await page.keyboard.press("ControlOrMeta+A");
  expect(await paste("## A heading\n\nSome **bold**, an *aside* and a [link](https://example.com).\n\n- one\n- two\n\n> quoted")).toBe(true);
  await expect(summary.locator("h2")).toHaveText("A heading");
  await expect(summary.locator("strong")).toHaveText("bold");
  await expect(summary.locator("em")).toHaveText("aside");
  await expect(summary.locator("a")).toHaveAttribute("href", "https://example.com");
  await expect(summary.locator("ul > li")).toHaveText(["one", "two"]);
  await expect(summary.locator("blockquote")).toHaveText("quoted");
  // Not one mark is left to delete.
  expect(await summary.innerText()).not.toMatch(/[#*>[\]]|^- /m);
  // The headline holds plain text: the words go in, the marks don't.
  const title = canvas(page).locator(".case-header h1 [contenteditable]");
  await title.click();
  await page.keyboard.press("ControlOrMeta+A");
  expect(await paste("## Six seats, **one** job each")).toBe(true);
  await expect(canvas(page).locator(".case-header h1")).toHaveText(/^six seats, one job each$/i);
  await fold(page);
});

