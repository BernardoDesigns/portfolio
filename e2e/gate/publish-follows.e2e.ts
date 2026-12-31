import fs from "node:fs";
import path from "node:path";
import { chip, fold, pageTools, status, pastSheet, publishesStudies } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// Bernardo, Dec 31, 2026: "I just made am edit to a case study page that is mid publish, then navigated back to the home
// page and it didnt alert me that a publish action was in progress." His pick on the sketch: "The publish follows you".
// A throwaway study, never a sample. The fs store's build says Live unless a .building file for the commit sits beside
// the studies, so the test leaves one for as long as the build should run.

const publish = (page: Page) => chip(page).getByRole("button", { name: "Publish", exact: true });
const note = (page: Page) => page.locator(".editor-layer");
const dot = (page: Page) => chip(page).locator(".editor-chip .editor-dot");
const record = (page: Page) => page.evaluate(() => sessionStorage.getItem("publish-watch"));
const titleOf = (slug: string) => String(JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${slug}.json`), "utf8")).root.props.title);

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** Retypes the study's first heading, whatever it says now. */
async function retype(page: Page, to: string) {
  const field = page.frameLocator("iframe").locator("h2 [contenteditable]").first();
  await field.click();
  await expect(field).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(to);
  await fold(page);
}

/** The build of this commit runs until ends(): the fs store reads the file (lib/stores/fs.ts, build). */
function building(commit: string) {
  const file = path.join(PUBLISH_ROOT, "content", `.building-${commit}`);
  fs.writeFileSync(file, "");
  return { ends: () => fs.rmSync(file, { force: true }) };
}

async function follows(page: Page, slug: string) {
  const name = `"${titleOf(slug)}"`;
  await signIn(page);
  await page.goto(`/edit/work/${slug}`);
  await retype(page, "Published, then left");
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
  await pageTools(page);
  await publish(page).click();

  // The publish is written down as its commit lands.
  await expect.poll(() => record(page), { timeout: 20_000 }).toContain(`/edit/work/${slug}`);
  const watch = JSON.parse((await record(page))!) as { to: string; name: string; commit: string; later?: boolean };
  expect(watch).toMatchObject({ to: `/edit/work/${slug}`, name });
  expect(watch.later).toBeUndefined();
  // Within the 5 s before the study first asks how the build is going.
  const build = building(watch.commit);

  // An edit while it builds is a new draft, and the record says so.
  await retype(page, "An edit made after Publish");
  await expect.poll(async () => JSON.parse((await record(page)) ?? "{}").later, { timeout: 20_000 }).toBe(true);

  // Home, mid-build: nothing asks, and the dot wears the publishing ring and says whose.
  await page.goto("/edit");
  await expect(dot(page)).toHaveAttribute("data-shape", "dashed", { timeout: 10_000 });
  await expect(status(page)).toHaveText(new RegExp(`\\. Publishing ${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  await expect(note(page)).toHaveCount(0);
  // Home's own bar is home's: nothing there says Publishing or Stop.
  await pageTools(page);
  await expect(chip(page).getByRole("button", { name: /Stop|Publishing/ })).toHaveCount(0);
  await fold(page);

  // Photography, still mid-build: the same ring.
  await page.goto("/edit/photography");
  await expect(dot(page)).toHaveAttribute("data-shape", "dashed", { timeout: 10_000 });

  // The build ends while home is open: home says so, names the later edit, and offers the way back.
  await page.goto("/edit");
  await expect(dot(page)).toHaveAttribute("data-shape", "dashed", { timeout: 10_000 });
  build.ends();
  await expect(note(page)).toHaveText(`${name} is live. The edit you made after pressing Publish is still a draft. Open it Done`, { timeout: 15_000 });
  await expect(note(page)).toHaveAttribute("role", "status");
  await expect(dot(page)).not.toHaveAttribute("data-shape", "dashed");
  // The note fits the window and its buttons can be pressed.
  const box = (await note(page).boundingBox())!;
  const wide = page.viewportSize()!.width;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(wide);

  // Unread, it waits: another load says it again.
  await page.reload();
  await expect(note(page)).toContainText(`${name} is live.`, { timeout: 15_000 });
  // Done: read, and gone for good.
  await note(page).getByRole("button", { name: "Done" }).click();
  await expect(note(page)).toHaveCount(0);
  expect(await record(page)).toBeNull();
  await page.reload();
  await expect(chip(page)).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(note(page)).toHaveCount(0);

  // Open it leads to the page that published. (The same record again, as a second publish would leave it.)
  await page.evaluate((text) => sessionStorage.setItem("publish-watch", text), JSON.stringify({ ...watch, later: true, at: Date.now() }));
  await page.reload();
  await note(page).getByRole("button", { name: "Open it" }).click();
  await expect(page).toHaveURL(`/edit/work/${slug}`, { timeout: 15_000 });
  await expect(chip(page)).toBeVisible({ timeout: 15_000 });
  expect(await record(page)).toBeNull();
  await expect(note(page)).toHaveCount(0);
  // The later edit is there, a draft.
  await expect(page.frameLocator("iframe").locator("h2 [contenteditable]").first()).toHaveText("An edit made after Publish", { timeout: 15_000 });
  expect(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${slug}.json`), "utf8")).toContain("Published, then left");
}

publishesStudies(test);

test("a publish left mid-build keeps its ring on home and Photography, and home says when it is live", async ({ page }) => {
  await follows(page, THROWAWAY.follow);
});

test("back on the study mid-build, after a load: the ring, then the note with no way back to offer", async ({ page }) => {
  const slug = THROWAWAY.follow;
  await signIn(page);
  const commit = "f".repeat(40);
  const build = building(commit);
  // A publish this tab made a minute ago, as the record keeps it.
  await page.evaluate((text) => sessionStorage.setItem("publish-watch", text), JSON.stringify({ to: `/edit/work/${slug}`, name: '"A study"', commit, at: Date.now() - 60_000 }));
  await page.goto(`/edit/work/${slug}`);
  await expect(dot(page)).toHaveAttribute("data-shape", "dashed", { timeout: 15_000 });
  build.ends();
  await expect(note(page)).toHaveText('"A study" is live. Done', { timeout: 15_000 });
  await note(page).getByRole("button", { name: "Done" }).click();
  await expect(note(page)).toHaveCount(0);
  expect(await record(page)).toBeNull();
});

test("a record an hour old is not followed", async ({ page }) => {
  await signIn(page);
  await page.evaluate((text) => sessionStorage.setItem("publish-watch", text), JSON.stringify({ to: "/edit/work/gone", name: '"Gone"', commit: "e".repeat(40), at: Date.now() - 61 * 60_000 }));
  await page.reload();
  await expect(chip(page)).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(dot(page)).not.toHaveAttribute("data-shape", "dashed");
  await expect(note(page)).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the same ring and the same note", async ({ page }) => {
    await follows(page, THROWAWAY.followPhone);
  });
});
