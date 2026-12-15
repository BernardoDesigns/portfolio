import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

/**
 * The edit gate, end to end, against a production build. The password and secret here are throwaway values for this
 * run only: EDIT_TEST_PASSWORD is ignored wherever VERCEL_ENV is preview or production. CI passes the walk password
 * in EDIT_TEST_PASSWORD; without it the throwaway below is used.
 */
export const TEST_PASSWORD = process.env.EDIT_TEST_PASSWORD || "e2e-gate-password";

/**
 * Publish's fake GitHub: published content and its media in a temp folder, seeded from the repo, so a publish never
 * writes the working tree. Set once in the runner; workers inherit it, so tests can read what was published.
 */
process.env.E2E_PUBLISH_ROOT ??= fs.mkdtempSync(path.join(os.tmpdir(), "gate-e2e-publish-"));
export const PUBLISH_ROOT = process.env.E2E_PUBLISH_ROOT;
/**
 * Every publish in e2e goes to a throwaway study, never a sample: copies of two samples under their own slugs, in the
 * temp published folder only. Not in the build, so they have no public page; the editor reads them from the store.
 */
export const THROWAWAY = { loop: "e2e-throwaway-loop", media: "e2e-throwaway-media", edit: "e2e-throwaway-edit" } as const;
const THROWAWAY_FROM = { [THROWAWAY.loop]: "sample-clinic-scheduling", [THROWAWAY.media]: "sample-field-notes", [THROWAWAY.edit]: "sample-field-notes" };
if (!fs.existsSync(path.join(PUBLISH_ROOT, "content"))) {
  fs.cpSync(path.join(__dirname, "../../content/case-studies"), path.join(PUBLISH_ROOT, "content"), { recursive: true });
  for (const [slug, from] of Object.entries(THROWAWAY_FROM)) {
    const study = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${from}.json`), "utf8"));
    fs.writeFileSync(path.join(PUBLISH_ROOT, "content", `${slug}.json`), JSON.stringify({ ...study, slug }, null, 2));
  }
}

export default defineConfig({
  testDir: ".",
  testMatch: "*.e2e.ts",
  forbidOnly: true,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  // A step that can't act fails in 15s and names its locator, instead of hanging until the test's own timeout says nothing.
  use: { browserName: "chromium", baseURL: "http://localhost:3200", actionTimeout: 15_000 },
  webServer: {
    command: "npm run build && npm run start",
    cwd: "../..",
    url: "http://localhost:3200",
    env: {
      PORT: "3200",
      EDIT_TEST_PASSWORD: TEST_PASSWORD,
      EDIT_SESSION_SECRET: "e2e-only-secret-not-used-anywhere-else",
      EDIT_PASSWORD_HASH: "",
      VERCEL_ENV: "",
      // A fresh drafts folder per run, outside the repo, so runs start from published and never leave files behind.
      STORE: "fs",
      STORE_FS_DRAFTS_DIR: path.join(os.tmpdir(), `gate-e2e-drafts-${process.pid}`),
      STORE_FS_MEDIA_DIR: path.join(os.tmpdir(), `gate-e2e-media-${process.pid}`),
      STORE_FS_PUBLISHED_DIR: path.join(PUBLISH_ROOT, "content"),
      STORE_FS_PUBLIC_MEDIA_DIR: path.join(PUBLISH_ROOT, "media"),
      // No network in CI: Vimeo's oEmbed answers from a fixture (videos 201476928 and 76979871, nothing else).
      VIMEO_OEMBED_FAKE: "1",
    },
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
