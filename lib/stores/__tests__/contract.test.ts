import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ContentError } from "../../content/schema";
import { blobDraftStore, blobLockedStore } from "../blob";
import { fsDraftStore, fsLockedStore, fsPublishedStore } from "../fs";
import { githubPublishedStore } from "../github";
import { installationTokens } from "../github-app";
import { checkReadBack, DraftConflictError, gitBlobSha, MissingMediaError, PublishConflictError, serialize, type Commit, type DraftStore, type LockedStore, type PublishedStore } from "../types";

/**
 * One contract per store, run against every adapter. The fakes always run. The real adapters run when
 * STORE_CONTRACT=remote is set by hand with the remote variables from .env.example; never in CI.
 */
const ROOT = path.resolve(__dirname, "../../..");
const REMOTE = process.env.STORE_CONTRACT === "remote";
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
/** The draft fixture under any slug. */
const draft = (slug: string) => ({ ...read("e2e/fixtures/drafts/sample-draft.json"), slug });

/** With no title, it passes the draft bar and fails the publish bar. */
const untitled = (doc: ReturnType<typeof draft>) => ({ ...doc, root: { ...doc.root, props: { ...doc.root.props, title: "" } } });

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "stores-"));

// Remote runs share one real store, so they use slugs no one else would.
const run = Date.now().toString(36);

const draftAdapters: [string, () => DraftStore][] = [
  ["fs", () => fsDraftStore(path.join(tmp(), "drafts"))],
  ...(REMOTE ? ([["blob", blobDraftStore]] as [string, () => DraftStore][]) : []),
];

describe.each(draftAdapters)("DraftStore contract: %s", (name, make) => {
  let store: DraftStore;
  const a = `contract-${run}-a`;
  const b = `contract-${run}-b`;
  beforeEach(() => {
    store = make();
  });
  afterEach(async () => {
    await store.delete(a);
    await store.delete(b);
  });

  it("loads nothing for a slug with no draft", async () => {
    expect(await store.load(a)).toBeNull();
  });

  it("saves a half-written draft and loads it back with the same etag", async () => {
    const { etag } = await store.save(a, draft(a));
    const loaded = await store.load(a);
    expect(loaded?.etag).toBe(etag);
    expect(loaded?.doc.slug).toBe(a);
    expect(loaded?.doc.root.props.title).toBe(draft(a).root.props.title);
  });

  it("saves with the current etag, and refuses a stale one", async () => {
    const first = await store.save(a, draft(a));
    const second = await store.save(a, { ...draft(a), updatedAt: "2026-12-10T10:00:00Z" }, { ifMatch: first.etag });
    expect(second.etag).not.toBe(first.etag);
    await expect(store.save(a, draft(a), { ifMatch: first.etag })).rejects.toThrow(DraftConflictError);
    expect((await store.load(a))?.etag).toBe(second.etag);
  });

  it("refuses an ifMatch save when there is no draft to match", async () => {
    await expect(store.save(a, draft(a), { ifMatch: "nothing-here" })).rejects.toThrow(DraftConflictError);
    expect(await store.load(a)).toBeNull();
  });

  it("creates with ifAbsent only when there is no draft yet, so two tabs can't both start one", async () => {
    const first = await store.save(a, draft(a), { ifAbsent: true });
    await expect(store.save(a, { ...draft(a), updatedAt: "2026-12-10T10:00:00Z" }, { ifAbsent: true })).rejects.toThrow(
      DraftConflictError,
    );
    expect((await store.load(a))?.etag).toBe(first.etag);
  });

  it("never reads an empty ifMatch as no check", async () => {
    await store.save(a, draft(a));
    await expect(store.save(a, draft(a), { ifMatch: "" })).rejects.toThrow("ifMatch must be an etag");
    await expect(store.delete(a, { ifMatch: "" })).rejects.toThrow("ifMatch must be an etag");
    expect(await store.load(a)).not.toBeNull();
  });

  it("refuses an ifMatch delete when the draft is already gone", async () => {
    const { etag } = await store.save(a, draft(a));
    await store.delete(a);
    await expect(store.delete(a, { ifMatch: etag })).rejects.toThrow(DraftConflictError);
  });

  it("lets only one of two saves with the same etag through", async () => {
    const { etag } = await store.save(a, draft(a));
    const results = await Promise.allSettled([
      store.save(a, { ...draft(a), updatedAt: "2026-12-10T10:00:00Z" }, { ifMatch: etag }),
      store.save(a, { ...draft(a), updatedAt: "2026-12-10T11:00:00Z" }, { ifMatch: etag }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("refuses a doc that fails the draft bar, or belongs to another slug, and stores nothing", async () => {
    await expect(store.save(a, { ...draft(a), schemaVersion: 99 })).rejects.toThrow(ContentError);
    await expect(store.save(a, draft(b))).rejects.toThrow(`must be "${a}"`);
    expect(await store.load(a)).toBeNull();
  });

  it("lists drafts by slug with their etags", async () => {
    const eb = await store.save(b, draft(b));
    const ea = await store.save(a, draft(a));
    const mine = (await store.list()).filter((d) => d.slug.startsWith(`contract-${run}-`));
    expect(mine).toEqual([
      { slug: a, etag: ea.etag },
      { slug: b, etag: eb.etag },
    ]);
  });

  it("deletes a draft, is fine with one that isn't there, and keeps one whose etag moved", async () => {
    const first = await store.save(a, draft(a));
    await store.save(a, { ...draft(a), updatedAt: "2026-12-10T10:00:00Z" });
    await expect(store.delete(a, { ifMatch: first.etag })).rejects.toThrow(DraftConflictError);
    expect(await store.load(a)).not.toBeNull();
    await store.delete(a);
    expect(await store.load(a)).toBeNull();
    await expect(store.delete(a)).resolves.toBeUndefined();
  });

  it.each(["../escape", "Upper", "a/b", ""])(`${name} rejects the slug %j before touching storage`, async (slug) => {
    await expect(store.load(slug)).rejects.toThrow("is not a valid slug");
    await expect(store.save(slug, draft(a))).rejects.toThrow("is not a valid slug");
    await expect(store.delete(slug)).rejects.toThrow("is not a valid slug");
  });
});

const lockedAdapters: [string, () => LockedStore][] = [
  ["fs", () => fsLockedStore(path.join(tmp(), "locked"))],
  ...(REMOTE ? ([["blob", blobLockedStore]] as [string, () => LockedStore][]) : []),
];

describe.each(lockedAdapters)("LockedStore contract: %s", (name, make) => {
  let store: LockedStore;
  const a = `contract-${run}-locked-a`;
  const b = `contract-${run}-locked-b`;
  const ONE = `${"1".repeat(24)}.webp`;
  const TWO = `${"2".repeat(24)}.webp`;
  const bytesOf = (file: string) => Buffer.from(`image ${file}`);
  /** A published doc under any slug, hidden as every locked study is. */
  const study = (slug: string, title = "Locked away") => {
    const doc = read("content/case-studies/sample-field-notes.json");
    return { ...doc, slug, root: { props: { ...doc.root.props, title, hidden: true } } };
  };
  const commitOf = (slug: string, overrides: Partial<Commit> = {}): Commit => ({ slug, doc: study(slug), expect: null, media: [ONE], readMedia: async (file) => bytesOf(file), ...overrides });
  beforeEach(() => {
    store = make();
  });
  afterEach(async () => {
    await store.remove(a);
    await store.remove(b);
  });

  it("has nothing locked to begin with", async () => {
    expect(await store.has(a)).toBe(false);
    expect(await store.read(a)).toBeNull();
    expect(await store.readMedia(a, ONE)).toBeNull();
    expect((await store.list()).filter((slug) => slug.startsWith(`contract-${run}-`))).toEqual([]);
  });

  it("keeps a study and its images, and reads them back with the git sha of the stored bytes", async () => {
    const { sha } = await store.commit(commitOf(a));
    expect(await store.has(a)).toBe(true);
    const found = await store.read(a);
    expect(found?.sha).toBe(sha);
    // The same bytes every store writes for a study, so the sha is the one a draft's baseSha is compared with.
    expect(sha).toBe(gitBlobSha(Buffer.from(serialize(found!.doc))));
    expect(found?.doc.root.props.title).toBe("Locked away");
    expect(await store.readMedia(a, ONE)).toEqual(bytesOf(ONE));
  });

  it("lists locked slugs only, sorted, whatever else it keeps", async () => {
    await store.commit(commitOf(b));
    await store.commit(commitOf(a));
    await store.setPassword("scrypt:1:1:1:c2FsdA:aGFzaGhhc2hoYXNoaGFzaA");
    expect((await store.list()).filter((slug) => slug.startsWith(`contract-${run}-`))).toEqual([a, b]);
  });

  it("writes over a study only from the sha it expects: null for none yet, any to overwrite", async () => {
    const first = await store.commit(commitOf(a));
    await expect(store.commit(commitOf(a, { doc: study(a, "Second") }))).rejects.toThrow(PublishConflictError);
    await expect(store.commit(commitOf(a, { doc: study(a, "Second"), expect: "0".repeat(40) }))).rejects.toThrow(PublishConflictError);
    await expect(store.commit(commitOf(b, { expect: first.sha }))).rejects.toThrow(PublishConflictError);
    expect((await store.read(a))?.sha).toBe(first.sha);
    expect(await store.has(b)).toBe(false);
    const second = await store.commit(commitOf(a, { doc: study(a, "Second"), expect: first.sha }));
    expect((await store.read(a))?.doc.root.props.title).toBe("Second");
    const third = await store.commit(commitOf(a, { doc: study(a, "Third"), expect: "any" }));
    expect(third.sha).not.toBe(second.sha);
  });

  it("skips an image it already has, and refuses the whole commit when one is missing", async () => {
    await store.commit(commitOf(a));
    const readMedia = async (file: string) => (file === ONE ? Promise.reject(new Error("read again")) : null);
    await expect(store.commit(commitOf(a, { doc: study(a, "Not kept"), expect: "any", media: [ONE, TWO], readMedia }))).rejects.toThrow(MissingMediaError);
    expect((await store.read(a))?.doc.root.props.title).toBe("Locked away");
  });

  it("refuses a doc that fails the publish bar, belongs to another slug, or still has a baseSha, and a name that isn't a media file", async () => {
    await expect(store.commit(commitOf(a, { doc: untitled(study(a)) }))).rejects.toThrow(ContentError);
    await expect(store.commit(commitOf(a, { doc: study(b) }))).rejects.toThrow(`must be "${a}"`);
    await expect(store.commit(commitOf(a, { doc: { ...study(a), baseSha: "x" } as never }))).rejects.toThrow("baseSha");
    await expect(store.commit(commitOf(a, { media: ["../escape.webp"] }))).rejects.toThrow("is not a media file name");
    expect(await store.has(a)).toBe(false);
  });

  it("removes a study and its images, leaves the others, and is fine with one that isn't there", async () => {
    await store.commit(commitOf(a));
    await store.commit(commitOf(b));
    await store.remove(a);
    expect(await store.has(a)).toBe(false);
    expect(await store.read(a)).toBeNull();
    expect(await store.readMedia(a, ONE)).toBeNull();
    expect(await store.readMedia(b, ONE)).toEqual(bytesOf(ONE));
    await expect(store.remove(a)).resolves.toBeUndefined();
  });

  it("marks a study as never public only when told to, clears the mark, and drops it with the study", async () => {
    expect(await store.neverPublic(a)).toBe(false);
    await store.commit(commitOf(a));
    // Locking alone marks nothing: only a mark that was set says "never".
    expect(await store.neverPublic(a)).toBe(false);
    await store.setNeverPublic(a, true);
    expect(await store.neverPublic(a)).toBe(true);
    expect(await store.neverPublic(b)).toBe(false);
    // A mark is no study: the list and the lock don't see it.
    expect((await store.list()).filter((slug) => slug.startsWith(`contract-${run}-`))).toEqual([a]);
    await store.setNeverPublic(a, false);
    expect(await store.neverPublic(a)).toBe(false);
    await expect(store.setNeverPublic(a, false)).resolves.toBeUndefined();
    await store.setNeverPublic(a, true);
    await store.remove(a);
    expect(await store.neverPublic(a)).toBe(false);
  });

  it.runIf(name === "fs")("has no password until one is set, and gives each one a new version", async () => {
    expect(await store.settings()).toBeNull();
    const first = await store.setPassword("scrypt:1:1:1:c2FsdA:aGFzaGhhc2hoYXNoaGFzaA");
    expect(await store.settings()).toEqual({ hash: "scrypt:1:1:1:c2FsdA:aGFzaGhhc2hoYXNoaGFzaA", version: first.version });
    const second = await store.setPassword("scrypt:1:1:1:c2FsdA:b3RoZXJvdGhlcm90aGVyb3Ro");
    expect(second.version).not.toBe(first.version);
    expect((await store.settings())?.hash).toBe("scrypt:1:1:1:c2FsdA:b3RoZXJvdGhlcm90aGVyb3Ro");
  });

  it("closes the whole site with a mark and opens it by taking the mark away, and locks no study by it", async () => {
    expect(await store.siteClosed()).toBe(false);
    await expect(store.setSiteClosed(false)).resolves.toBeUndefined();
    await store.setSiteClosed(true);
    await store.setSiteClosed(true);
    expect(await store.siteClosed()).toBe(true);
    expect(await store.list()).toEqual([]);
    await store.setSiteClosed(false);
    expect(await store.siteClosed()).toBe(false);
  });

  it("puts the photography page behind the password with a mark of its own, apart from the site's", async () => {
    expect(await store.photosClosed()).toBe(false);
    await expect(store.setPhotosClosed(false)).resolves.toBeUndefined();
    await store.setPhotosClosed(true);
    await store.setPhotosClosed(true);
    expect(await store.photosClosed()).toBe(true);
    expect(await store.siteClosed()).toBe(false);
    expect(await store.list()).toEqual([]);
    await store.setPhotosClosed(false);
    expect(await store.photosClosed()).toBe(false);
  });

  it.each(["../escape", "Upper", "a/b", ""])(`${name} rejects the slug %j before touching storage`, async (slug) => {
    await expect(store.has(slug)).rejects.toThrow("is not a valid slug");
    await expect(store.read(slug)).rejects.toThrow("is not a valid slug");
    await expect(store.commit(commitOf(a, { slug }))).rejects.toThrow("is not a valid slug");
    await expect(store.readMedia(slug, ONE)).rejects.toThrow("is not a valid slug");
    await expect(store.neverPublic(slug)).rejects.toThrow("is not a valid slug");
    await expect((async () => store.setNeverPublic(slug, true))()).rejects.toThrow("is not a valid slug");
  });
});

describe("the fs locked store's own edges", () => {
  it("reads a settings file that isn't a hash and a version as no password at all", async () => {
    const dir = path.join(tmp(), "locked");
    fs.mkdirSync(dir, { recursive: true });
    const store = fsLockedStore(dir);
    for (const bad of ["not json", JSON.stringify({ hash: "x" }), JSON.stringify({ hash: "", version: "v" }), "null"]) {
      fs.writeFileSync(path.join(dir, "_settings.json"), bad);
      expect(await store.settings()).toBeNull();
    }
    expect(await store.list()).toEqual([]);
  });

  it("only trusts a written file that reads back as the same bytes", () => {
    const written = Buffer.from("the image");
    expect(() => checkReadBack("x.webp", written, Buffer.from("the image"))).not.toThrow();
    expect(() => checkReadBack("x.webp", written, Buffer.from("the imagE"))).toThrow("x.webp didn't read back");
    expect(() => checkReadBack("x.webp", written, null)).toThrow("x.webp didn't read back");
  });
});

/** A folder of published files: both samples, one invalid study, and files a listing must skip. */
function publishedDir() {
  const dir = tmp();
  for (const slug of ["sample-clinic-scheduling", "sample-field-notes"]) {
    fs.copyFileSync(path.join(ROOT, "content/case-studies", `${slug}.json`), path.join(dir, `${slug}.json`));
  }
  fs.writeFileSync(path.join(dir, "broken.json"), JSON.stringify(untitled(draft("broken"))));
  fs.writeFileSync(path.join(dir, "README.md"), "not a case study");
  fs.writeFileSync(path.join(dir, "Bad Name.json"), "{}");
  return dir;
}

/** GitHub's contents API, served from a folder: what the adapter sees, without the network. */
function fakeGitHub(dir: string): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    const file = url.pathname.split("/contents/content/case-studies")[1] ?? "";
    if (file === "") {
      const entries = fs.readdirSync(dir).map((name) => ({ name, type: "file" }));
      return Response.json([...entries, { name: "nested", type: "dir" }]);
    }
    const full = path.join(dir, decodeURIComponent(file.slice(1)));
    if (!fs.existsSync(full)) return new Response("Not Found", { status: 404 });
    const bytes = fs.readFileSync(full);
    return Response.json({ type: "file", encoding: "base64", content: bytes.toString("base64"), sha: gitBlobSha(bytes) });
  }) as typeof fetch;
}

/** The real App's tokens on a remote run (never in CI); a stand-in for the fake. */
const github = (env: NodeJS.ProcessEnv) => ({
  owner: env.GITHUB_REPO_OWNER ?? "",
  repo: env.GITHUB_REPO_NAME ?? "",
  branch: env.GITHUB_CONTENT_BRANCH || "main",
  token: REMOTE
    ? installationTokens({ appId: env.GITHUB_APP_ID!, installationId: env.GITHUB_APP_INSTALLATION_ID!, privateKey: env.GITHUB_APP_PRIVATE_KEY!, repo: env.GITHUB_REPO_NAME! })
    : async () => "t",
});

const publishedAdapters: [string, (dir: string) => PublishedStore, boolean][] = [
  ["fs", (dir) => fsPublishedStore(dir), true],
  ["github (fake fetch)", (dir) => githubPublishedStore(github(process.env), fakeGitHub(dir)), true],
  ...(REMOTE ? ([["github", () => githubPublishedStore(github(process.env)), false]] as [string, (dir: string) => PublishedStore, boolean][]) : []),
];

describe.each(publishedAdapters)("PublishedStore contract: %s", (_name, make, local) => {
  let dir: string;
  let store: PublishedStore;
  beforeEach(() => {
    dir = publishedDir();
    store = make(dir);
  });

  it("reads a published study with the sha GitHub reports for its bytes", async () => {
    const found = await store.read("sample-field-notes");
    expect(found?.doc.slug).toBe("sample-field-notes");
    const bytes = fs.readFileSync(path.join(local ? dir : path.join(ROOT, "content/case-studies"), "sample-field-notes.json"));
    if (local) expect(found?.sha).toBe(gitBlobSha(bytes));
    else expect(found?.sha).toMatch(/^[0-9a-f]{40}$/);
  });

  it("reads nothing for an unknown slug", async () => {
    expect(await store.read("no-such-case-study")).toBeNull();
  });

  it("lists case study slugs only, sorted", async () => {
    const slugs = await store.list();
    expect(slugs).toEqual(expect.arrayContaining(["sample-clinic-scheduling", "sample-field-notes"]));
    expect(slugs).toEqual([...slugs].sort());
    expect(slugs.every((slug) => /^[a-z0-9-]+$/.test(slug))).toBe(true);
  });

  it.runIf(local)("fails loudly on a file that doesn't pass the publish bar", async () => {
    await expect(store.read("broken")).rejects.toThrow(ContentError);
  });

  it("rejects a bad slug before building a path", async () => {
    await expect(store.read("../secrets")).rejects.toThrow("is not a valid slug");
  });
});

describe("the GitHub adapter's edges", () => {
  const config = { owner: "o", repo: "r", branch: "main", token: async () => "t" };
  const answering = (status: number, body: unknown = {}) => (async () => Response.json(body, { status })) as unknown as typeof fetch;

  it("computes the sha git and GitHub use (a known vector, not its own output)", () => {
    expect(gitBlobSha(Buffer.from("hello\n"))).toBe("ce013625030ba8dba906f756967f9e9ca394464a");
  });

  it("reads a 404 on one file as not published, but a 404 on the folder as misconfigured", async () => {
    const store = githubPublishedStore(config, answering(404));
    expect(await store.read("sample-field-notes")).toBeNull();
    await expect(store.list()).rejects.toThrow("content/case-studies: not found on o/r@main");
  });

  it("surfaces other failures with their status, and never the token", async () => {
    const error = await githubPublishedStore(config, answering(401)).read("sample-field-notes").catch((e: Error) => e);
    expect(String(error)).toContain("401");
    expect(String(error)).not.toContain("Bearer");
  });

  it("refuses a file without inline content (over 1 MB) instead of guessing", async () => {
    const store = githubPublishedStore(config, answering(200, { type: "file", encoding: "none", content: "", sha: "x" }));
    await expect(store.read("sample-field-notes")).rejects.toThrow("not a readable file");
  });
});
