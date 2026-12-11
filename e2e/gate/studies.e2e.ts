import { expect, test } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

/** Its own throwaway study, made with the New button: nothing here touches a sample. */
const TITLE = `E2E throwaway ${Date.now()}`;
const SLUG = `e2e-throwaway-${TITLE.split(" ").at(-1)}`;

test("New case study: a title makes a hidden draft, opens it, and the list shows where it stands", async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });

  await page.getByLabel("Title").fill(TITLE);
  await page.getByRole("button", { name: "New case study" }).click();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`, { timeout: 10_000 });
  await expect(page.frameLocator("iframe").locator("header h1")).toHaveText(TITLE);

  await page.goto("/edit");
  const row = page.getByRole("list", { name: "Case studies" }).getByRole("listitem").filter({ hasText: SLUG });
  await expect(row).toContainText(`${TITLE} ${SLUG} · Hidden · Draft`);
  await row.getByRole("link", { name: TITLE }).click();
  await expect(page).toHaveURL(`/edit/work/${SLUG}`);
});
