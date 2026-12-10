import { expect, test, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

const WRONG = "That password didn't work.";

/** Submits the form and resolves with how long the server took to answer a wrong password, in ms. */
async function wrong(page: Page, password: string) {
  await page.getByLabel("Password").fill(password);
  const started = Date.now();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Checking…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({ timeout: 10_000 });
  // By id: Next's route announcer is a role="alert" too.
  await expect(page.locator("#password-error")).toHaveText(WRONG);
  return Date.now() - started;
}

test("signed out → redirected, wrong → slowed, right → in, sign out → out", async ({ page, request }) => {
  // Signed out: pages go to sign-in, the API says 401.
  await page.goto("/edit");
  await expect(page).toHaveURL("/edit/sign-in");
  expect((await request.get("/api/edit/session")).status()).toBe(401);

  // Wrong twice: the same text both times, and the second waits the 1s step on top of the 500ms floor.
  const first = await wrong(page, "not it");
  const second = await wrong(page, "still not it");
  expect(first).toBeGreaterThanOrEqual(500);
  expect(second).toBeGreaterThanOrEqual(1500);
  expect(second - first).toBeGreaterThanOrEqual(800);

  // Right (after a 2.5s wait for the two misses): in, with a cookie the page script can't read.
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Edit" })).toBeVisible();
  const [session] = (await page.context().cookies()).filter((c) => c.name === "edit_session");
  expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: "Strict" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("edit_session");
  expect((await page.request.get("/api/edit/session")).status()).toBe(200);

  // Sign out: out, and /edit sends us back.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/edit/sign-in");
  expect((await page.context().cookies()).some((c) => c.name === "edit_session")).toBe(false);
  await page.goto("/edit");
  await expect(page).toHaveURL("/edit/sign-in");
});
