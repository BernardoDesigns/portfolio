import { generateKeyPairSync } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getDraftStores, getPublishedStore, getStores, missingPublishedEnv, missingRemoteEnv, storeMode } from "../index";

const ROOT = path.resolve(__dirname, "../../..");
const APP_VARS = ["GITHUB_REPO_OWNER", "GITHUB_REPO_NAME", "GITHUB_APP_ID", "GITHUB_APP_INSTALLATION_ID", "GITHUB_APP_PRIVATE_KEY"];
// A throwaway key, made for this run: building the store parses it, and nothing is fetched.
const KEY = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs1", format: "pem" }).toString();
const github = { GITHUB_REPO_OWNER: "o", GITHUB_REPO_NAME: "r", GITHUB_APP_ID: "1", GITHUB_APP_INSTALLATION_ID: "2", GITHUB_APP_PRIVATE_KEY: KEY };

describe("picking the stores", () => {
  it("uses fs unless told otherwise, and remote by default only on Vercel previews and production", () => {
    expect(storeMode({})).toBe("fs");
    expect(storeMode({ VERCEL: "1", VERCEL_ENV: "preview" })).toBe("remote");
    expect(storeMode({ VERCEL: "1", VERCEL_ENV: "production" })).toBe("remote");
    // What `vercel env pull` leaves in .env.local on a dev machine: still fs.
    expect(storeMode({ VERCEL: "1", VERCEL_ENV: "development" })).toBe("fs");
    expect(storeMode({ VERCEL_ENV: "preview", STORE: "fs" })).toBe("fs");
    expect(storeMode({ STORE: "remote" })).toBe("remote");
    expect(() => storeMode({ STORE: "s3" })).toThrow('STORE must be "fs" or "remote"');
  });

  it("names every variable remote mode is missing, and accepts either kind of Blob credential", () => {
    expect(missingRemoteEnv({})).toEqual([...APP_VARS, "BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN"]);
    expect(missingRemoteEnv({ ...github, BLOB_STORE_ID: "store_1" })).toEqual([]);
    expect(missingRemoteEnv({ ...github, BLOB_READ_WRITE_TOKEN: "x" })).toEqual([]);
    // The old read-only token is gone: it no longer stands in for the App.
    expect(missingPublishedEnv({ GITHUB_REPO_OWNER: "o", GITHUB_REPO_NAME: "r", GITHUB_TOKEN: "t" })).toEqual(APP_VARS.slice(2));
  });

  it("refuses to build remote stores with variables missing, before any request", () => {
    expect(() => getStores({ STORE: "remote", GITHUB_REPO_OWNER: "o" })).toThrow(
      `STORE=remote needs ${[...APP_VARS.slice(1), "BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN"].join(", ")} (see .env.example)`,
    );
  });

  it("refuses a private key that isn't one, and the error doesn't echo it", () => {
    const env = { ...github, STORE: "remote", GITHUB_APP_ID: "999", GITHUB_APP_PRIVATE_KEY: "not-a-key-but-secret" };
    expect(() => getPublishedStore(env)).toThrow(/^GITHUB_APP_PRIVATE_KEY isn't a PEM private key$/);
  });

  it("reads published content with GitHub alone, and edits drafts on Production once Blob is connected", async () => {
    const production = { VERCEL_ENV: "production", ...github };
    expect(missingPublishedEnv(production)).toEqual([]);
    expect(() => getPublishedStore(production)).not.toThrow();
    // Without Blob, drafts are refused up front by naming what is missing, the same on every deployment.
    expect(() => getDraftStores(production)).toThrow(/^STORE=remote needs BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN \(see \.env\.example\)\.$/);
    // The editor opens on the live site: with the store connected, Production reads drafts.
    expect(() => getDraftStores({ ...production, BLOB_STORE_ID: "s" })).not.toThrow();
    expect(() => getPublishedStore({ STORE: "remote", BLOB_STORE_ID: "s" })).toThrow(APP_VARS.join(", "));
    expect(() => getPublishedStore({ VERCEL_ENV: "production" })).toThrow(/\(see \.env\.example\)\.$/);
    expect(() => getDraftStores({ STORE: "remote", BLOB_STORE_ID: "s" })).not.toThrow();
  });

  it("in fs mode, reads the repo's own published content", async () => {
    const { published } = getStores({}, ROOT);
    const onDisk = fs.readdirSync(path.join(ROOT, "content/case-studies")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
    expect(await published.list()).toEqual(onDisk.sort());
  });

  it("documents every variable the stores read in .env.example", () => {
    const example = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
    const source = ["index.ts", "github.ts", "github-app.ts", "blob.ts", "fs.ts"].map((f) => fs.readFileSync(path.join(ROOT, "lib/stores", f), "utf8")).join("\n");
    const read = new Set([...source.matchAll(/\benv(?:\.|\[")([A-Z][A-Z0-9_]+)/g)].map((m) => m[1]));
    const named = new Set([...source.matchAll(/"((?:STORE|BLOB|GITHUB|VERCEL)_[A-Z0-9_]+)"/g)].map((m) => m[1]));
    expect(read.size + named.size).toBeGreaterThan(5);
    for (const name of [...read, ...named]) expect(example, `${name} is missing from .env.example`).toMatch(new RegExp(`^#? ?${name}\\b`, "m"));
  });
});
