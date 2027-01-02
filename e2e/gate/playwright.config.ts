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
 * `hidden` is the hidden study the gate and shortcut tests open.
 */
export const THROWAWAY = { loop: "e2e-throwaway-loop", media: "e2e-throwaway-media", edit: "e2e-throwaway-edit", hidden: "e2e-throwaway-hidden", tools: "e2e-throwaway-tools", unpublish: "e2e-throwaway-unpublish", unpublishPhone: "e2e-throwaway-unpublish-phone", stop: "e2e-throwaway-stop", paste: "e2e-throwaway-paste", withHome: "e2e-throwaway-with-home", phone: "e2e-throwaway-phone", edge: "e2e-throwaway-edge", follow: "e2e-throwaway-follow", followPhone: "e2e-throwaway-follow-phone", proof: "e2e-throwaway-proof", proofPhone: "e2e-throwaway-proof-phone", allOne: "e2e-all-one", allTwo: "e2e-all-two", emoji: "e2e-throwaway-emoji", emojiPhone: "e2e-throwaway-emoji-phone" } as const;
/**
 * Home's Publish all sends every study with unpublished changes. The tests share one store and run side by side, so a
 * press on home would publish the draft another test is in the middle of. Here it may send only the studies with this
 * prefix (lib/edit/slugs.ts, inPublishAll), and the one test that drafts them runs alone, after the rest.
 */
export const PUBLISH_ALL_ONLY = "e2e-all-";
export const HIDDEN_TITLE = "E2E hidden study";
const THROWAWAY_FROM = { [THROWAWAY.emoji]: "sample-clinic-scheduling", [THROWAWAY.emojiPhone]: "sample-clinic-scheduling", [THROWAWAY.proof]: "sample-clinic-scheduling", [THROWAWAY.proofPhone]: "sample-clinic-scheduling", [THROWAWAY.allOne]: "sample-clinic-scheduling", [THROWAWAY.allTwo]: "sample-clinic-scheduling", [THROWAWAY.follow]: "sample-clinic-scheduling", [THROWAWAY.followPhone]: "sample-clinic-scheduling", [THROWAWAY.edge]: "sample-clinic-scheduling", [THROWAWAY.phone]: "sample-clinic-scheduling", [THROWAWAY.withHome]: "sample-clinic-scheduling", [THROWAWAY.loop]: "sample-clinic-scheduling", [THROWAWAY.stop]: "sample-clinic-scheduling", [THROWAWAY.media]: "sample-field-notes", [THROWAWAY.edit]: "sample-field-notes", [THROWAWAY.hidden]: "sample-field-notes", [THROWAWAY.tools]: "sample-clinic-scheduling", [THROWAWAY.unpublish]: "sample-field-notes", [THROWAWAY.unpublishPhone]: "sample-field-notes", [THROWAWAY.paste]: "sample-field-notes" };
/**
 * The tests' own content only: the sample-* studies and the throwaways. The real case studies stay out of the store,
 * so a real publish (a new block, a rename, a study hidden or deleted) can never turn the gate red.
 */
if (!fs.existsSync(path.join(PUBLISH_ROOT, "content"))) {
  const from = path.join(__dirname, "../../content/case-studies");
  fs.mkdirSync(path.join(PUBLISH_ROOT, "content"), { recursive: true });
  for (const file of fs.readdirSync(from).filter((f) => f.startsWith("sample-") && f.endsWith(".json"))) {
    fs.copyFileSync(path.join(from, file), path.join(PUBLISH_ROOT, "content", file));
  }
  for (const [slug, source] of Object.entries(THROWAWAY_FROM)) {
    const study = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${source}.json`), "utf8"));
    if (slug === THROWAWAY.hidden) Object.assign(study.root.props, { title: HIDDEN_TITLE, hidden: true });
    fs.writeFileSync(path.join(PUBLISH_ROOT, "content", `${slug}.json`), JSON.stringify({ ...study, slug }, null, 2));
  }
}

/**
 * Locked case studies' private store: an empty temp folder, set once like the publish root so lock.e2e.ts can put its
 * own throwaway studies and password in it. Never the repo's .data/locked.
 */
process.env.E2E_LOCKED_DIR ??= fs.mkdtempSync(path.join(os.tmpdir(), "gate-e2e-locked-"));
export const LOCKED_DIR = process.env.E2E_LOCKED_DIR;

/**
 * The drafts folder: fresh per run and outside the repo, so runs start from published and never leave files behind.
 * Set once like the publish root, so proofread.e2e.ts can leave the reader's answer beside the drafts
 * (`_proofread.<slug>.json`, lib/proofread/reader.ts) and read the kept words there.
 */
process.env.E2E_DRAFTS_DIR ??= path.join(os.tmpdir(), `gate-e2e-drafts-${process.pid}`);
export const DRAFTS_DIR = process.env.E2E_DRAFTS_DIR;

export default defineConfig({
  testDir: ".",
  testMatch: "*.e2e.ts",
  forbidOnly: true,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  // A step that can't act fails in 15s and names its locator, instead of hanging until the test's own timeout says nothing.
  use: { browserName: "chromium", baseURL: "http://localhost:3200", actionTimeout: 15_000 },
  // The whole site's lock closes every public page for a while, for every test at once: it runs alone, after the rest.
  projects: [
    { name: "gate", testIgnore: ["site-lock.e2e.ts", "publish-all.e2e.ts"] },
    // Publish all turns home's own Publish into "Publish all" for every test while its studies wait: alone too.
    { name: "publish-all", testMatch: "publish-all.e2e.ts", dependencies: ["gate"] },
    { name: "site-lock", testMatch: "site-lock.e2e.ts", dependencies: ["publish-all"] },
  ],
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
      STORE: "fs",
      STORE_FS_DRAFTS_DIR: DRAFTS_DIR,
      // The reader is the local store's file, whatever this machine's shell holds: no test sends words out.
      ANTHROPIC_API_KEY: "",
      STORE_FS_MEDIA_DIR: path.join(os.tmpdir(), `gate-e2e-media-${process.pid}`),
      STORE_FS_PUBLISHED_DIR: path.join(PUBLISH_ROOT, "content"),
      STORE_FS_PUBLIC_MEDIA_DIR: path.join(PUBLISH_ROOT, "media"),
      STORE_FS_LOCKED_DIR: LOCKED_DIR,
      // No network in CI: Vimeo's oEmbed answers from a fixture (videos 201476928 and 76979871, nothing else).
      VIMEO_OEMBED_FAKE: "1",
      E2E_PUBLISH_ALL_ONLY: PUBLISH_ALL_ONLY,
    },
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
