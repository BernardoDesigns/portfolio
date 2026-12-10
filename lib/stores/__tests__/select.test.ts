import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getDraftStores, getPublishedStore, getStores, missingPublishedEnv, missingRemoteEnv, storeMode } from "../index";

const ROOT = path.resolve(__dirname, "../../..");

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
    expect(missingRemoteEnv({})).toEqual(["GITHUB_REPO_OWNER", "GITHUB_REPO_NAME", "GITHUB_TOKEN", "BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN"]);
    const github = { GITHUB_REPO_OWNER: "o", GITHUB_REPO_NAME: "r", GITHUB_TOKEN: "t" };
    expect(missingRemoteEnv({ ...github, BLOB_STORE_ID: "store_1" })).toEqual([]);
    expect(missingRemoteEnv({ ...github, BLOB_READ_WRITE_TOKEN: "x" })).toEqual([]);
  });

  it("refuses to build remote stores with variables missing, before any request", () => {
    expect(() => getStores({ STORE: "remote", GITHUB_TOKEN: "t" })).toThrow(
      "STORE=remote needs GITHUB_REPO_OWNER, GITHUB_REPO_NAME, BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN (see .env.example)",
    );
  });

  it("reads published content with GitHub alone: no Blob credentials, as on Production", async () => {
    const production = { VERCEL_ENV: "production", GITHUB_REPO_OWNER: "o", GITHUB_REPO_NAME: "r", GITHUB_TOKEN: "t" };
    expect(missingPublishedEnv(production)).toEqual([]);
    expect(() => getPublishedStore(production)).not.toThrow();
    // Drafts there are refused up front, and the words say where they live.
    expect(() => getDraftStores(production)).toThrow(
      "STORE=remote needs BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN (see .env.example). Drafts live on Preview deployments, not Production.",
    );
    expect(() => getPublishedStore({ STORE: "remote", BLOB_STORE_ID: "s" })).toThrow("GITHUB_REPO_OWNER, GITHUB_REPO_NAME, GITHUB_TOKEN");
    // Missing GitHub on Production is about GitHub: no word about drafts.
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
    const source = ["index.ts", "github.ts", "blob.ts", "fs.ts"].map((f) => fs.readFileSync(path.join(ROOT, "lib/stores", f), "utf8")).join("\n");
    const read = new Set([...source.matchAll(/\benv(?:\.|\[")([A-Z][A-Z0-9_]+)/g)].map((m) => m[1]));
    const named = new Set([...source.matchAll(/"((?:STORE|BLOB|GITHUB|VERCEL)_[A-Z0-9_]+)"/g)].map((m) => m[1]));
    expect(read.size + named.size).toBeGreaterThan(5);
    for (const name of [...read, ...named]) expect(example, `${name} is missing from .env.example`).toMatch(new RegExp(`^#? ?${name}\\b`, "m"));
  });
});
