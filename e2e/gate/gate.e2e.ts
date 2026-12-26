import { pastSheet } from "./chrome";
import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD, THROWAWAY } from "./playwright.config";

const WRONG = "That password didn't work.";

/** Submits the dialog and resolves with how long the server took to answer a wrong password, in ms. */
async function wrong(page: Page, password: string) {
  const dialog = page.getByRole("dialog", { name: "Enter Content Manager" });
  await dialog.getByLabel("Password").fill(password);
  const started = Date.now();
  await dialog.getByRole("button", { name: "Start editing" }).click();
  await expect(dialog.getByRole("button", { name: "Checking…" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Start editing" })).toBeVisible({ timeout: 10_000 });
  // Inside the dialog: Next's route announcer is a role="alert" too.
  await expect(dialog.getByRole("alert")).toHaveText(WRONG);
  await expect(dialog.getByLabel("Password")).toHaveAccessibleDescription(WRONG);
  return Date.now() - started;
}

test("signed out → redirected, wrong → slowed, right → in, session gone → out", async ({ page, request }) => {
  // Signed out: pages go to sign-in, carrying where they were going; the API says 401.
  await page.goto("/edit");
  await expect(page).toHaveURL("/edit/sign-in?next=%2Fedit");
  expect((await request.get("/api/edit/session")).status()).toBe(401);

  // Wrong twice: the same text both times, and the second waits the 1s step on top of the 500ms floor.
  const first = await wrong(page, "not it");
  const second = await wrong(page, "still not it");
  expect(first).toBeGreaterThanOrEqual(500);
  expect(second).toBeGreaterThanOrEqual(1500);
  expect(second - first).toBeGreaterThanOrEqual(800);

  // Right (after a 2.5s wait for the two misses): in, with a cookie the page script can't read.
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
  await expect(page.getByRole("heading", { name: "Edit" })).toBeVisible();
  const [session] = (await page.context().cookies()).filter((c) => c.name === "edit_session");
  expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: "Strict" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("edit_session");
  expect((await page.request.get("/api/edit/session")).status()).toBe(200);

  // Signed in, the sign-in page steps aside to wherever it was sent.
  await page.goto(`/edit/sign-in?next=%2Fedit%2Fwork%2F${THROWAWAY.hidden}`);
  await expect(page).toHaveURL(`/edit/work/${THROWAWAY.hidden}`);

  // The editor has no Sign out (one editor, his own devices): Exit edit mode is the way out, and the session ends by
  // itself. With the session gone, /edit sends us back.
  await page.goto("/edit");
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
  await page.context().clearCookies({ name: "edit_session" });
  await page.goto("/edit");
  await expect(page).toHaveURL("/edit/sign-in?next=%2Fedit");
});
