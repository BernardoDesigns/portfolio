import fs from "node:fs";
import path from "node:path";
import { chip, fold, pageTools, status, pastSheet } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";

// Bernardo, Jan 1, 2027: "if I have unpublished changes and navigate to the home page I should be able to publish all
// the changes from there as well instead of from individual pages". Two throwaway studies of its own, never a sample.
// It runs alone (its own project): while its studies wait, home's Publish reads Publish all for every test.
// docs/specs/publish-all-from-home.md.

test.setTimeout(240_000);

const rows = (page: Page) => page.getByRole("region", { name: "Case studies" });
const row = (page: Page, slug: string) => rows(page).locator("li", { has: page.locator(`a[href='/edit/work/${slug}']`) });
// A row says where its study stands only while something waits: a published one has no words.
const words = (page: Page, slug: string) => row(page, slug).locator(".index-status-words");
const heading = (slug: string) => fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${slug}.json`), "utf8");
const all = (page: Page) => chip(page).getByRole("button", { name: "Publish all", exact: true });
const plain = (page: Page) => chip(page).getByRole("button", { name: "Publish", exact: true });

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** Retypes the study's first heading and waits for the draft to be kept. */
async function edit(page: Page, slug: string, to: string) {
  await page.goto(`/edit/work/${slug}`);
  const field = page.frameLocator("iframe").locator("h2 [contenteditable]").first();
  await field.click();
  await expect(field).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(to);
  await fold(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
}

test("with no study waiting home's Publish is plain and grey; with two waiting one press publishes both", async ({ page }) => {
  await signIn(page);
  // The tests before this one may have left home a draft of its own: it goes first, so nothing at all waits.
  await pageTools(page);
  if (await plain(page).isEnabled()) await plain(page).click();
  // Nothing waits: as it always was. (The bar folds by itself after a publish, so it is opened until it stays.)
  await expect(async () => {
    await pageTools(page);
    await expect(plain(page)).toBeDisabled({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await expect(all(page)).toHaveCount(0);

  await edit(page, THROWAWAY.allOne, "Sent from home, one");
  await edit(page, THROWAWAY.allTwo, "Sent from home, two");

  // Home, with nothing of its own changed: the two rows say so, the dot is pink and Publish reads Publish all.
  await page.goto("/edit");
  await expect(words(page, THROWAWAY.allOne)).toHaveText("Unpublished changes");
  await expect(words(page, THROWAWAY.allTwo)).toHaveText("Unpublished changes");
  await expect(chip(page).locator(".editor-chip .editor-dot")).toHaveAttribute("data-shape", "ready", { timeout: 10_000 });
  await pageTools(page);
  await expect(status(page)).toHaveText("Unpublished changes");
  await expect(all(page)).toBeEnabled();
  expect(heading(THROWAWAY.allOne)).not.toContain("Sent from home, one");

  await all(page).click();

  // Both are on the site, their rows say Published with no load, and the button is plain and grey again.
  await expect(words(page, THROWAWAY.allOne)).toHaveCount(0, { timeout: 30_000 });
  await expect(words(page, THROWAWAY.allTwo)).toHaveCount(0);
  expect(heading(THROWAWAY.allOne)).toContain("Sent from home, one");
  expect(heading(THROWAWAY.allTwo)).toContain("Sent from home, two");
  await expect(status(page)).toHaveText("Live", { timeout: 30_000 });
  // (The bar folds by itself once it has said Published, so it is opened until it stays.)
  await expect(async () => {
    await pageTools(page);
    await expect(plain(page)).toBeDisabled({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await expect(all(page)).toHaveCount(0);
  await expect(page.locator(".editor-layer[role='alert']")).toHaveCount(0);

  // A load agrees: the drafts are gone.
  await page.reload();
  await expect(words(page, THROWAWAY.allOne)).toHaveCount(0);
  await expect(words(page, THROWAWAY.allTwo)).toHaveCount(0);
});

test("a study that isn't ready is left a draft and named, and the other still goes", async ({ page }) => {
  await signIn(page);
  await edit(page, THROWAWAY.allOne, "Goes on its own");
  // The second has no title: its own Publish would walk him to it.
  await page.goto(`/edit/work/${THROWAWAY.allTwo}`);
  const title = page.frameLocator("iframe").locator("h1 [contenteditable]").first();
  await title.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await fold(page);
  await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });

  await page.goto("/edit");
  await pageTools(page);
  await all(page).click();

  await expect(words(page, THROWAWAY.allOne)).toHaveCount(0, { timeout: 30_000 });
  await expect(words(page, THROWAWAY.allTwo)).toHaveText("Unpublished changes");
  await expect(page.locator(".editor-layer[role='alert']")).toContainText("wasn't published: Title: the study needs a title. Open it to fix.");
  expect(heading(THROWAWAY.allOne)).toContain("Goes on its own");
  // It still waits, so once the build of the one that went is over the button offers it again.
  await expect(async () => {
    await pageTools(page);
    await expect(all(page)).toBeEnabled({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await expect(status(page)).toHaveText("Unpublished changes");

  // Put right from its own editor, so nothing is left waiting for the tests that follow.
  await page.goto(`/edit/work/${THROWAWAY.allTwo}`);
  await pageTools(page);
  await chip(page).getByRole("button", { name: "Page", exact: true }).click();
  await page.getByRole("menuitem", { name: /Discard/ }).click();
  await page.getByRole("button", { name: "Discard draft", exact: true }).click();
  // The editor loads again as published: only then is it left, or the two loads cross.
  await expect(status(page)).toHaveText("Live", { timeout: 15_000 });
  await page.goto("/edit");
  await expect(words(page, THROWAWAY.allTwo)).toHaveCount(0);
});
