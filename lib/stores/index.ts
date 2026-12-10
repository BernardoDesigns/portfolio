import path from "node:path";
import { blobDraftStore, blobMediaStore } from "./blob";
import { fsDraftStore, fsMediaStore, fsPublishedStore } from "./fs";
import { githubPublishedStore } from "./github";
import type { DraftStore, MediaStore, PublishedStore } from "./types";

export * from "./types";

type Env = Record<string, string | undefined>;
export type StoreMode = "fs" | "remote";

/**
 * STORE=fs or STORE=remote. Unset: remote on Vercel previews and production, fs everywhere else, so dev, walks and
 * CI stay off the network. VERCEL_ENV, not VERCEL: `vercel env pull` writes VERCEL=1 into .env.local on a dev machine.
 */
export function storeMode(env: Env = process.env): StoreMode {
  const value = env.STORE;
  if (value === "fs" || value === "remote") return value;
  if (value) throw new Error(`STORE must be "fs" or "remote" (got "${value}")`);
  return env.VERCEL_ENV === "preview" || env.VERCEL_ENV === "production" ? "remote" : "fs";
}

/** Every variable remote mode lacks, by name. Blob takes either OIDC (BLOB_STORE_ID, on Vercel) or a read-write token. */
export function missingRemoteEnv(env: Env = process.env): string[] {
  const missing = ["GITHUB_REPO_OWNER", "GITHUB_REPO_NAME", "GITHUB_TOKEN"].filter((name) => !env[name]);
  if (!env.BLOB_STORE_ID && !env.BLOB_READ_WRITE_TOKEN) missing.push("BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN");
  return missing;
}

type Stores = { drafts: DraftStore; published: PublishedStore; media: MediaStore };

export function getStores(env: Env = process.env, root: string = process.cwd()): Stores {
  if (storeMode(env) === "fs") {
    return {
      drafts: fsDraftStore(env.STORE_FS_DRAFTS_DIR || path.join(root, ".data/drafts")),
      published: fsPublishedStore(path.join(root, "content/case-studies")),
      media: fsMediaStore(env.STORE_FS_MEDIA_DIR || path.join(root, ".data/media")),
    };
  }
  const missing = missingRemoteEnv(env);
  if (missing.length) throw new Error(`STORE=remote needs ${missing.join(", ")} (see .env.example)`);
  return {
    drafts: blobDraftStore(),
    media: blobMediaStore(),
    published: githubPublishedStore({
      owner: env.GITHUB_REPO_OWNER!,
      repo: env.GITHUB_REPO_NAME!,
      branch: env.GITHUB_CONTENT_BRANCH || "main",
      token: env.GITHUB_TOKEN!,
    }),
  };
}
