import path from "node:path";
import { parseKept } from "../content/proofread";
import { blobDraftStore, blobHomeDraftStore, blobLabelShelf, blobLockedStore, blobMediaStore, PREVIEW_SPACE } from "./blob";
import { fsDraftStore, fsHomeDraftStore, fsLabelShelf, fsLockedStore, fsMediaStore, fsPublishedStore } from "./fs";
import { githubPublishedStore } from "./github";
import { installationTokens, type TokenSource } from "./github-app";
import { indexMoves, indexTruth, lockAware, syncIndex } from "./locked";
import type { DraftStore, HomeDraftStore, LabelShelf, LockedStore, MediaStore, PublishedStore } from "./types";
import { vercelStopper, type BuildStopper } from "./vercel";

export * from "./types";
export { indexMoves, indexTruth, lockAware, syncIndex };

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

/**
 * The folder of the private store this deployment's drafts live in: the store's root on the live site, a folder of
 * their own on previews. Every preview shares that one folder. What is published is not a draft: a publish from a
 * preview still commits to the content branch, and locked studies are read and written where the live site keeps them.
 */
export const draftSpace = (env: Env = process.env) => (env.VERCEL_ENV === "preview" ? PREVIEW_SPACE : "");

/** What remote published reads lack, by name: GitHub only, so public pages need no Blob credentials. */
export const missingPublishedEnv = (env: Env = process.env) =>
  ["GITHUB_REPO_OWNER", "GITHUB_REPO_NAME", "GITHUB_APP_ID", "GITHUB_APP_INSTALLATION_ID", "GITHUB_APP_PRIVATE_KEY"].filter((name) => !env[name]);

/** What remote drafts and media lack. Blob takes either OIDC (BLOB_STORE_ID, on Vercel) or a read-write token. */
export const missingDraftEnv = (env: Env = process.env) =>
  env.BLOB_STORE_ID || env.BLOB_READ_WRITE_TOKEN ? [] : ["BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN"];

export const missingRemoteEnv = (env: Env = process.env) => [...missingPublishedEnv(env), ...missingDraftEnv(env)];

function assertEnv(missing: string[]) {
  if (!missing.length) return;
  throw new Error(`STORE=remote needs ${missing.join(", ")} (see .env.example).`);
}

/** kept: the words he left as written at a proofread, which no later read raises again (docs/specs/proofread-at-publish.md). */
type DraftStores = { drafts: DraftStore; media: MediaStore; home: HomeDraftStore; photography: HomeDraftStore; labels: LabelShelf; kept: LabelShelf };
/** published: what is published, a locked study's private copy included. repo: the public repo alone. */
type Stores = DraftStores & { published: PublishedStore; repo: PublishedStore; locked: LockedStore };

/** Drafts and uploaded media: the private Blob store, or local folders. */
export function getDraftStores(env: Env = process.env, root: string = process.cwd()): DraftStores {
  if (storeMode(env) === "fs") {
    return {
      drafts: fsDraftStore(env.STORE_FS_DRAFTS_DIR || path.join(root, ".data/drafts")),
      media: fsMediaStore(env.STORE_FS_MEDIA_DIR || path.join(root, ".data/media")),
      // In the drafts' folder under a name that is no slug, so the folder's list of case studies skips it.
      home: fsHomeDraftStore(path.join(env.STORE_FS_DRAFTS_DIR || path.join(root, ".data/drafts"), "_home.json")),
      photography: fsHomeDraftStore(path.join(env.STORE_FS_DRAFTS_DIR || path.join(root, ".data/drafts"), "_photography.json")),
      labels: fsLabelShelf(path.join(env.STORE_FS_DRAFTS_DIR || path.join(root, ".data/drafts"), "_labels.json")),
      kept: fsLabelShelf(path.join(env.STORE_FS_DRAFTS_DIR || path.join(root, ".data/drafts"), "_kept-words.json"), parseKept),
    };
  }
  assertEnv(missingDraftEnv(env));
  const space = draftSpace(env);
  return {
    drafts: blobDraftStore(space),
    media: blobMediaStore(space),
    home: blobHomeDraftStore(`${space}home/draft.json`),
    photography: blobHomeDraftStore(`${space}photography/draft.json`),
    labels: blobLabelShelf(`${space}labels/shelf.json`),
    kept: blobLabelShelf(`${space}proofread/kept-words.json`, parseKept),
  };
}

/**
 * The live site's media folder, for a preview to read from and never write to: null on the live site and off Vercel,
 * where the media store is that folder already. A preview keeps its own uploads in its own folder, so without this it
 * draws the published photography page with no photo in it (Bernardo, Dec 27, 2026: "make the preview work as if it
 * was real so i dont have to make sure again").
 */
export function getLiveMedia(env: Env = process.env): Pick<MediaStore, "get"> | null {
  if (storeMode(env) === "fs" || draftSpace(env) === "") return null;
  assertEnv(missingDraftEnv(env));
  return { get: blobMediaStore("").get };
}

/** Locked case studies and their password: the private Blob store, or a local folder (.data/locked, gitignored). */
export function getLockedStore(env: Env = process.env, root: string = process.cwd()): LockedStore {
  if (storeMode(env) === "fs") return fsLockedStore(env.STORE_FS_LOCKED_DIR || path.join(root, ".data/locked"));
  assertEnv(missingDraftEnv(env));
  return blobLockedStore();
}

/** Published case studies in the public repo: GitHub's content branch, or the repo's own folder. Never touches Blob. */
export function getPublishedStore(env: Env = process.env, root: string = process.cwd()): PublishedStore {
  if (storeMode(env) === "fs") {
    return fsPublishedStore(
      env.STORE_FS_PUBLISHED_DIR || path.join(root, "content/case-studies"),
      env.STORE_FS_PUBLIC_MEDIA_DIR || path.join(root, "public/media"),
    );
  }
  assertEnv(missingPublishedEnv(env));
  const app = { appId: env.GITHUB_APP_ID!, installationId: env.GITHUB_APP_INSTALLATION_ID!, privateKey: env.GITHUB_APP_PRIVATE_KEY!, repo: env.GITHUB_REPO_NAME! };
  // One token source per App and installation, so reads reuse a token across requests on this instance.
  const id = `${app.appId}/${app.installationId}/${app.repo}`;
  if (!tokenSources.has(id)) tokenSources.set(id, [installationTokens(app), installationTokens(app, fetch, { statuses: "read" })]);
  const [token, statusToken] = tokenSources.get(id)!;
  return githubPublishedStore({ owner: env.GITHUB_REPO_OWNER!, repo: app.repo, branch: env.GITHUB_CONTENT_BRANCH || "main", token, statusToken });
}

/**
 * What stops a publish's build, or null when nothing can: the editor then offers no Stop. On Vercel it needs
 * BUILD_STOP_TOKEN (see .env.example). Locally nothing builds, so the fs double always says it stopped.
 */
export function getBuildStopper(env: Env = process.env): BuildStopper | null {
  if (storeMode(env) === "fs") return async () => "stopped";
  if (!env.BUILD_STOP_TOKEN) return null;
  return vercelStopper({ token: env.BUILD_STOP_TOKEN, projectId: env.VERCEL_PROJECT_ID || undefined, teamId: env.BUILD_STOP_TEAM_ID || undefined });
}

const tokenSources = new Map<string, [TokenSource, TokenSource]>();

/** Both, for the editor. Remote checks every variable first, so one error names all that are missing. */
export function getStores(env: Env = process.env, root: string = process.cwd()): Stores {
  if (storeMode(env) === "remote") assertEnv(missingRemoteEnv(env));
  const repo = getPublishedStore(env, root);
  const locked = getLockedStore(env, root);
  return { ...getDraftStores(env, root), published: lockAware(repo, locked), repo, locked };
}
