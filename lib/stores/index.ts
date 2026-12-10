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

/** What remote published reads lack, by name: GitHub only, so Production needs no Blob credentials. */
export const missingPublishedEnv = (env: Env = process.env) =>
  ["GITHUB_REPO_OWNER", "GITHUB_REPO_NAME", "GITHUB_TOKEN"].filter((name) => !env[name]);

/** What remote drafts and media lack. Blob takes either OIDC (BLOB_STORE_ID, on Vercel) or a read-write token. */
export const missingDraftEnv = (env: Env = process.env) =>
  env.BLOB_STORE_ID || env.BLOB_READ_WRITE_TOKEN ? [] : ["BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN"];

export const missingRemoteEnv = (env: Env = process.env) => [...missingPublishedEnv(env), ...missingDraftEnv(env)];

function assertEnv(missing: string[], env: Env) {
  if (!missing.length) return;
  // Blob is connected to Preview and Development only: on Production there are no drafts to edit.
  const blobless = missingDraftEnv(env).some((name) => missing.includes(name));
  const where = blobless && env.VERCEL_ENV === "production" ? " Drafts live on Preview deployments, not Production." : "";
  throw new Error(`STORE=remote needs ${missing.join(", ")} (see .env.example).${where}`);
}

type DraftStores = { drafts: DraftStore; media: MediaStore };
type Stores = DraftStores & { published: PublishedStore };

/** Drafts and uploaded media: the private Blob store, or local folders. */
export function getDraftStores(env: Env = process.env, root: string = process.cwd()): DraftStores {
  if (storeMode(env) === "fs") {
    return {
      drafts: fsDraftStore(env.STORE_FS_DRAFTS_DIR || path.join(root, ".data/drafts")),
      media: fsMediaStore(env.STORE_FS_MEDIA_DIR || path.join(root, ".data/media")),
    };
  }
  assertEnv(missingDraftEnv(env), env);
  return { drafts: blobDraftStore(), media: blobMediaStore() };
}

/** Published case studies: GitHub's content branch, or the repo's own folder. Never touches Blob. */
export function getPublishedStore(env: Env = process.env, root: string = process.cwd()): PublishedStore {
  if (storeMode(env) === "fs") return fsPublishedStore(path.join(root, "content/case-studies"));
  assertEnv(missingPublishedEnv(env), env);
  return githubPublishedStore({
    owner: env.GITHUB_REPO_OWNER!,
    repo: env.GITHUB_REPO_NAME!,
    branch: env.GITHUB_CONTENT_BRANCH || "main",
    token: env.GITHUB_TOKEN!,
  });
}

/** Both, for the editor. Remote checks every variable first, so one error names all that are missing. */
export function getStores(env: Env = process.env, root: string = process.cwd()): Stores {
  if (storeMode(env) === "remote") assertEnv(missingRemoteEnv(env), env);
  return { ...getDraftStores(env, root), published: getPublishedStore(env, root) };
}
