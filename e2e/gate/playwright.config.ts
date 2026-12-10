import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

/**
 * The edit gate, end to end, against a production build. The password and secret here are throwaway values for this
 * run only: EDIT_TEST_PASSWORD is ignored wherever VERCEL_ENV is preview or production. CI passes the walk password
 * in EDIT_TEST_PASSWORD; without it the throwaway below is used.
 */
export const TEST_PASSWORD = process.env.EDIT_TEST_PASSWORD || "e2e-gate-password";

export default defineConfig({
  testDir: ".",
  testMatch: "*.e2e.ts",
  forbidOnly: true,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  use: { browserName: "chromium", baseURL: "http://localhost:3200" },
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
      // No network in CI: Vimeo's oEmbed answers from a fixture (videos 201476928 and 76979871, nothing else).
      VIMEO_OEMBED_FAKE: "1",
    },
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
