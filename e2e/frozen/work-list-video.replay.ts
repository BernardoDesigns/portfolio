// Generated from a passed walk. Never edit to make it pass. Re-freeze from a new passed walk.
// Walk "work-list-video": Open the field notes case study and press Play on its video. The player loads from another site, which this browser can't reach, so a blank player after pressing Play is expected.
// From .atelier/walk/work-list-video/log.json, walked 2026-12-10T14:18:36.213Z, sha256 30d26a2ff6d4c02c.
/* eslint-disable */
import { test, expect } from '@playwright/test';
import { open, isDone, dragBy, pointTo, scrollPage, typeInto } from './frozen';

const DONE_WHEN = {"selector":"iframe[src^='https://player.vimeo.com/video/201476928']"};

test.use({ viewport: {"width":1280,"height":800} });

test("Open the field notes case study and press Play on its video. The player loads from another site, which this browser can't reach, so a blank player after pressing Play is expected.", async ({ page }, testInfo) => {
  await open(page, testInfo, { baseUrl: "http://localhost:3100", start: "/work", serve: null, hostRoot: "../.." });
  expect(await isDone(page, DONE_WHEN), 'done-when must not hold before the first step').toBe(false);
  // why: open field notes case study
  await test.step("1. click link \"Sample: A field notes app for researchers 2024\"", async () => {
    const control = page.getByRole("link", { name: "Sample: A field notes app for researchers 2024", exact: true });
    await expect(control, "step 1: link \"Sample: A field notes app for researchers 2024\" should be on the page").toBeVisible();
    await control.click();
    await expect(page, "step 1: the page should be at /work/sample-field-notes").toHaveURL("http://localhost:3100/work/sample-field-notes");
  });
  // why: find the play control
  await test.step("2. scroll down", async () => {
    await scrollPage(page, "down");
    await expect(page, "step 2: the page should be at /work/sample-field-notes").toHaveURL("http://localhost:3100/work/sample-field-notes");
  });
  // why: see more of the page for a play control
  await test.step("3. scroll down", async () => {
    await scrollPage(page, "down");
    await expect(page, "step 3: the page should be at /work/sample-field-notes").toHaveURL("http://localhost:3100/work/sample-field-notes");
  });
  // why: press Play
  await test.step("4. click button \"Play video\"", async () => {
    const control = page.getByRole("button", { name: "Play video", exact: true });
    await expect(control, "step 4: button \"Play video\" should be on the page").toBeVisible();
    await control.click();
    await expect(page, "step 4: the page should be at /work/sample-field-notes").toHaveURL("http://localhost:3100/work/sample-field-notes");
  });
  await expect.poll(() => isDone(page, DONE_WHEN), { message: "done when {\"selector\":\"iframe[src^='https://player.vimeo.com/video/201476928']\"}" }).toBe(true);
});
