import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { drafted, pageTools, pastSheet } from "./chrome";
import { PUBLISH_ROOT, TEST_PASSWORD } from "./playwright.config";

/** /edit/photography is the photography page in edit mode (docs/specs/same-edit-mode.md): the same bar and Page menu as home and a case study. */
test.use({ viewport: { width: 1280, height: 800 } });
// Both tests write the photography page's one draft and its key in site.json: one after the other.
test.describe.configure({ mode: "serial" });

test("photography in edit mode: the key opens it, heading, sentence and photo columns save to its own draft, Publish lands them, and both ways out return to the page", async ({ page }) => {
  const file = path.join(PUBLISH_ROOT, "site.json");
  const site = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { schemaVersion: 1, reel: [] });
  // Only this page's key is taken out, from the file as it is now: home's e2e writes the same file from another worker.
  const unset = () => {
    const now = site();
    delete now.photography;
    fs.writeFileSync(file, JSON.stringify(now, null, 2));
  };
  unset();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);

  // The edit key on the public page opens that page's own editor, not home's.
  await page.goto("/photography");
  await expect(page.locator("html")).toHaveAttribute("data-edit-key", "on");
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL("/edit/photography", { timeout: 10_000 });

  // The page as it shipped, nothing drafted: the bar is folded to its dot, which says Live.
  const chip = page.locator(".editor-chip-wrap");
  const heading = page.getByRole("textbox", { name: "Photography heading" });
  const sentence = page.getByRole("textbox", { name: "Photography sentence" });
  await expect(heading).toHaveText("Photography");
  await expect(sentence).toHaveText("I notice things.");
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live");
  // In edit mode a photo is no link.
  await expect(page.locator(".photos a")).toHaveCount(0);

  // The edit dot wears the pointer here as on every edit page, only over what a click would edit (the heading, the
  // sentence, the photo block), and makes way over a link a click would follow.
  const dot = page.locator(".pointer-dot");
  for (const edited of [heading, sentence, page.locator(".photo-block > .editor-block > .editor-pick + *")]) {
    await edited.scrollIntoViewIfNeeded();
    await edited.hover();
    await expect(dot).toBeVisible();
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  const follows = page.locator('a[href]:not(.editor-block *, [contenteditable] *)').first();
  await page.mouse.move(...(await follows.boundingBox().then((box) => [box!.x + box!.width / 2, box!.y + box!.height / 2] as const)));
  await expect(dot).toBeHidden();

  // Heading and sentence, typed in place, save into the draft; the site keeps nothing yet.
  await heading.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("On  film");
  await page.keyboard.press("Enter");
  await drafted(page);
  await sentence.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Mostly streets.");
  await page.keyboard.press("Enter");
  await drafted(page);
  expect(site().photography).toBeUndefined();

  // The photo block: a click selects it, and its right edge steps in a column at a time, on the grid.
  const photos = page.locator(".photos");
  const width = async () => (await photos.boundingBox())!.width;
  const column = (await width()) / 8;
  await photos.click({ position: { x: 40, y: 40 } });
  await expect(page.locator(".editor-frame")).toBeVisible();
  const edge = page.getByRole("button", { name: "Resize right edge" }).first();
  await edge.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => Math.round((await width()) / column)).toBe(6);
  await drafted(page);
  // A press outside lets go of the photos.
  await page.locator(".photography header").click({ position: { x: 2, y: 2 } });
  await expect(page.locator(".editor-frame")).toHaveCount(0);

  // A reload reads the draft. The bar has Page and Publish alone, and the menu its two items.
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Photography heading" })).toHaveText("On film");
  const tools = await pageTools(page);
  await expect(tools.getByRole("button")).toHaveText(["Page", "Publish"]);
  await chip.getByRole("button", { name: "Page" }).click();
  await expect(chip.getByRole("menuitem")).toHaveText(["Set password for hidden pages…", "Hide this page…", /^Exit edit mode/, "Discard draft…"]);
  await page.keyboard.press("Escape");

  // Publish lands the three together under site.json's photography, the rest of the file kept.
  await chip.getByRole("button", { name: "Publish" }).click();
  await expect.poll(() => site().photography, { timeout: 10_000 }).toEqual({ heading: "On film", sentence: "Mostly streets.", placement: { start: 3, span: 6 } });
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live", { timeout: 10_000 });

  // Left as it began for the next run.
  unset();

  // Two ways out, both back to the page this one edits.
  await pageTools(page);
  await chip.getByRole("button", { name: "Page" }).click();
  await chip.getByRole("menuitem", { name: /^Exit edit mode/ }).click();
  await expect(page).toHaveURL("/photography", { timeout: 10_000 });
  await page.goto("/edit/photography");
  await page.getByRole("textbox", { name: "Photography sentence" }).click();
  await page.keyboard.press("ControlOrMeta+Shift+E");
  await expect(page).toHaveURL("/photography", { timeout: 10_000 });
});

test("the roll: photos dropped on the strip land first, are moved, described and removed, and Publish lands the roll", async ({ page }) => {
  // Three uploads, a reload and a publish.
  test.slow();
  const file = path.join(PUBLISH_ROOT, "site.json");
  const site = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { schemaVersion: 1, reel: [] });
  const unset = () => {
    const now = site();
    delete now.photography;
    fs.writeFileSync(file, JSON.stringify(now, null, 2));
  };
  unset();
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await page.goto("/edit/photography");

  // No photos of its own yet: the strip says the page still shows Flickr, and the feed is under it.
  const strip = page.locator(".editor-roll-strip");
  const rows = page.locator(".editor-roll .photos > li");
  await expect(strip).toContainText("Drop photos here, or choose files");
  await expect(strip.getByRole("status")).toHaveText("The page shows your Flickr photos until you add one of your own.");
  await expect(page.getByRole("link", { name: "More on Flickr" })).toBeVisible();
  // Over the strip the pointer is the browser's own, and its button is a button.
  await strip.hover({ position: { x: 8, y: 8 } });
  await expect(page.locator(".pointer-dot")).toBeHidden();

  // Three photos and a text file let go on the strip: the photos land in the order given, and the text file is named.
  const png = (color: string, width = 1200, height = 800) => sharp({ create: { width, height, channels: 3, background: color } }).png().toBuffer();
  const files = [
    { name: "street.png", type: "image/png", data: (await png("#c2b8a3")).toString("base64") },
    { name: "tower.png", type: "image/png", data: (await png("#6a7a8c", 800, 1200)).toString("base64") },
    { name: "harbor.png", type: "image/png", data: (await png("#3b3b38")).toString("base64") },
    { name: "notes.txt", type: "text/plain", data: Buffer.from("no").toString("base64") },
  ];
  const carried = await page.evaluateHandle((list) => {
    const transfer = new DataTransfer();
    for (const { name, type, data } of list) transfer.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }));
    return transfer;
  }, files);
  await strip.dispatchEvent("dragover", { dataTransfer: carried });
  await expect(strip).toHaveAttribute("data-over", "");
  await strip.dispatchEvent("drop", { dataTransfer: carried });
  await expect(rows).toHaveCount(3, { timeout: 30_000 });
  await expect(strip.getByRole("status")).toHaveText("3 photos. New ones land first.", { timeout: 15_000 });
  await expect(strip.getByRole("alert")).toContainText("notes.txt isn't an image this site takes");
  await strip.getByRole("alert").getByRole("button", { name: "OK" }).click();
  await expect(rows.locator('img[src^="/media/photography/"]')).toHaveCount(3);
  const names = () => rows.getByRole("button", { name: /^Move photo/ }).evaluateAll((grips) => grips.map((grip) => /, (.*?)\. Up/.exec(grip.getAttribute("aria-label")!)![1]));
  await expect.poll(names).toEqual(["street.png", "tower.png", "harbor.png"]);
  // Flickr has left the page.
  await expect(page.getByRole("link", { name: "More on Flickr" })).toBeHidden();
  await drafted(page);

  // The first photo's grip, Down: it is second, and focus went with it.
  await page.getByRole("button", { name: /^Move photo 1 of 3, street\.png/ }).focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(names).toEqual(["tower.png", "street.png", "harbor.png"]);
  await expect(page.getByRole("button", { name: /^Move photo 2 of 3, street\.png/ })).toBeFocused();
  // The last one's grip carried onto the first photo with a real mouse: it is first. On the way the photo under the
  // pointer is marked as where it would land, and the carried one dims.
  const grip = page.getByRole("button", { name: /^Move photo 3 of 3, harbor\.png/ });
  await grip.scrollIntoViewIfNeeded();
  const from = (await grip.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await expect(rows.nth(2)).toHaveAttribute("data-held", "");
  // Up to the window's top edge: the page scrolls back under the carried photo until the first one is there.
  await page.mouse.move(from.x + from.width / 2, 40, { steps: 6 });
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 10_000 }).toBeLessThan(400);
  await expect(async () => {
    const first = (await rows.first().boundingBox())!;
    await page.mouse.move(first.x + first.width / 2, Math.max(120, first.y + first.height / 2), { steps: 4 });
    await expect(rows.first()).toHaveAttribute("data-onto", "", { timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await page.mouse.up();
  await expect.poll(names).toEqual(["harbor.png", "tower.png", "street.png"]);
  await expect(page.locator(".editor-roll [data-held], .editor-roll [data-onto]")).toHaveCount(0);
  // Let go on itself, or off the roll, it stays where it is.
  const same = (await page.getByRole("button", { name: /^Move photo 1 of 3, harbor\.png/ }).boundingBox())!;
  await page.mouse.move(same.x + same.width / 2, same.y + same.height / 2);
  await page.mouse.down();
  await page.mouse.move(same.x + same.width / 2 + 30, same.y + same.height / 2 + 30, { steps: 3 });
  await page.mouse.up();
  await expect.poll(names).toEqual(["harbor.png", "tower.png", "street.png"]);

  // A file named like a photo on the roll, larger: it takes that photo's place and no other moves.
  const before = await rows.nth(1).locator("img").getAttribute("src");
  const again = await page.evaluateHandle(({ name, type, data }) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }));
    return transfer;
  }, { name: "tower.png", type: "image/png", data: (await png("#8c6a6a", 1600, 2400)).toString("base64") });
  await strip.dispatchEvent("drop", { dataTransfer: again });
  await expect.poll(() => rows.nth(1).locator("img").getAttribute("src"), { timeout: 30_000 }).not.toBe(before);
  await expect(rows).toHaveCount(3);
  await expect.poll(names).toEqual(["harbor.png", "tower.png", "street.png"]);
  await expect(strip.getByRole("status")).toHaveText("3 photos. New ones land first.", { timeout: 15_000 });

  // Send to top, on every photo but the first: the last one becomes the first.
  await expect(rows.first().getByRole("button", { name: /to top$/ })).toHaveCount(0);
  const top = page.getByRole("button", { name: "Send street.png to top" });
  await expect(top).toHaveAttribute("title", "Send to top");
  // The photo goes to the top and the person stays where they are: the page keeps its place.
  await top.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => window.scrollY);
  await top.click();
  await expect.poll(names).toEqual(["street.png", "harbor.png", "tower.png"]);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  // Focus did not travel to the top with it.
  await expect(page.getByRole("button", { name: /^Move photo 1 of 3/ })).not.toBeFocused();
  await drafted(page);

  // The x asks first. Keep it keeps it, Remove takes it off the roll.
  await page.getByRole("button", { name: "Remove street.png" }).click();
  await expect(rows.nth(0)).toContainText("Remove this photo?");
  await rows.nth(0).getByRole("button", { name: "Keep it" }).click();
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "Remove street.png" }).click();
  await rows.nth(0).getByRole("button", { name: "Remove", exact: true }).click();
  await expect(rows).toHaveCount(2);
  // What a photo shows, in words, under it.
  await page.getByLabel("What photo 1 shows (optional)").fill("Boats at rest in the harbor");
  await page.keyboard.press("Enter");
  await drafted(page);
  expect(site().photography).toBeUndefined();

  // A reload reads the draft.
  await page.reload();
  await expect(rows).toHaveCount(2, { timeout: 20_000 });
  await expect(rows.first().locator("img")).toHaveAttribute("alt", "Boats at rest in the harbor");
  await expect.poll(names).toEqual(["harbor.png", "tower.png"]);

  // Publish lands the two photos under site.json's photography, in order, and their files with every copy in the public folder.
  const chip = page.locator(".editor-chip-wrap");
  await pageTools(page);
  await chip.getByRole("button", { name: "Publish" }).click();
  await expect.poll(() => site().photography?.photos?.length, { timeout: 15_000 }).toBe(2);
  const kept = site().photography.photos as { src: string; alt: string; width: number; height: number; name: string }[];
  expect(kept.map(({ name, alt, width, height }) => ({ name, alt, width, height }))).toEqual([
    { name: "harbor.png", alt: "Boats at rest in the harbor", width: 1200, height: 800 },
    // The larger tower that took the first one's place.
    { name: "tower.png", alt: "", width: 1600, height: 2400 },
  ]);
  // The files stay in the media store: none is written beside the published content.
  expect(fs.existsSync(path.join(PUBLISH_ROOT, "media", "photography"))).toBe(false);
  await expect(chip.locator(".editor-chip-words")).toHaveText("Live", { timeout: 10_000 });

  // Left as it began for the next run.
  unset();
});
