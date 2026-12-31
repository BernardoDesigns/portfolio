import { createPrivateKey, generateKeyPairSync, randomBytes, verify } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { migrate } from "../../content/migrations";
import type { CaseStudy } from "../../content/schema";
import { fsDraftStore, fsHomeDraftStore, fsPublishedStore } from "../fs";
import { githubPublishedStore } from "../github";
import { appJwt, installationTokens, type TokenSource } from "../github-app";
import { gitBlobSha, MissingMediaError, PublishConflictError, serialize, type Commit, type PublishedStore } from "../types";

const ROOT = path.resolve(__dirname, "../../..");
const SLUG = "sample-clinic-scheduling";
const FILE = `content/case-studies/${SLUG}.json`;
const sample = (): CaseStudy => JSON.parse(fs.readFileSync(path.join(ROOT, FILE), "utf8"));
const OLD = "a".repeat(24) + ".webp"; // already published
const NEW = "b".repeat(24) + ".webp"; // only in the media store
const bytesOf = (name: string) => Buffer.from(`image ${name}`);

type FakeRepo = {
  head: string;
  calls: { method: string; path: string; auth: string }[];
  beforeUpdate?: () => void;
  files(sha?: string): Map<string, string>;
  file(p: string): Buffer | undefined;
  message(): string;
  /** Who the head commit says made it, as the request gave it: undefined when the request named nobody. */
  people(): { author?: unknown; committer?: unknown };
  push(changes: Record<string, Buffer>, message?: string): void;
};

/**
 * GitHub's git data and contents APIs over an in-memory repo: commits point at flat trees (path → blob sha), main is a
 * ref, and a ref update that isn't a fast-forward gets 422, as on GitHub. Every call is recorded with its token.
 */
function fakeRepo(files: Record<string, Buffer>) {
  const blobs = new Map<string, Buffer>();
  const trees = new Map<string, Map<string, string>>();
  const commits = new Map<string, { tree: string; parents: string[]; message: string; author?: unknown; committer?: unknown }>();
  const id = () => randomBytes(20).toString("hex");
  const addBlob = (bytes: Buffer) => (blobs.set(gitBlobSha(bytes), bytes), gitBlobSha(bytes));
  const addCommit = (tree: Map<string, string>, parents: string[], message: string) => {
    const [t, c] = [id(), id()];
    trees.set(t, tree);
    commits.set(c, { tree: t, parents, message });
    return c;
  };
  const repo: FakeRepo = {
    head: addCommit(new Map(Object.entries(files).map(([p, b]): [string, string] => [p, addBlob(b)])), [], "initial"),
    calls: [] as { method: string; path: string; auth: string }[],
    /** Runs once, just before the next ref update: someone else pushing in between. */
    beforeUpdate: undefined,
    files(sha = repo.head) {
      return trees.get(commits.get(sha)!.tree)!;
    },
    file(p: string) {
      const sha = repo.files().get(p);
      return sha ? blobs.get(sha)! : undefined;
    },
    message: () => commits.get(repo.head)!.message,
    people: () => ({ author: commits.get(repo.head)!.author, committer: commits.get(repo.head)!.committer }),
    /** Another commit on main, changing these files. */
    push(changes: Record<string, Buffer>, message = "someone else") {
      const tree = new Map(repo.files());
      for (const [p, b] of Object.entries(changes)) tree.set(p, addBlob(b));
      repo.head = addCommit(tree, [repo.head], message);
    },
  };

  const fetcher = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = init.method ?? "GET";
    const p = decodeURIComponent(url.pathname.replace("/repos/o/r/", ""));
    repo.calls.push({ method, path: p, auth: String((init.headers as Record<string, string>).Authorization) });
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    if (method === "GET" && p === "git/ref/heads/main") return Response.json({ object: { sha: repo.head } });
    if (method === "GET" && p.startsWith("git/commits/")) return Response.json({ tree: { sha: commits.get(p.slice(12))!.tree } });
    if (method === "GET" && p.startsWith("contents/")) {
      const ref = url.searchParams.get("ref")!;
      const tree = repo.files(ref === "main" ? repo.head : ref);
      const want = p.slice("contents/".length);
      const blob = tree.get(want);
      if (blob) return Response.json({ type: "file", encoding: "base64", content: blobs.get(blob)!.toString("base64"), sha: blob });
      const children = [...tree.keys()].filter((k) => k.startsWith(`${want}/`)).map((k) => ({ name: k.slice(want.length + 1), type: "file" }));
      return children.length ? Response.json(children) : new Response("Not Found", { status: 404 });
    }
    if (method === "POST" && p === "git/blobs") return Response.json({ sha: addBlob(Buffer.from(body.content, "base64")) });
    if (method === "POST" && p === "git/trees") {
      const tree = new Map(trees.get(body.base_tree)!);
      for (const entry of body.tree) {
        if (entry.sha === null) tree.delete(entry.path);
        else tree.set(entry.path, entry.content !== undefined ? addBlob(Buffer.from(entry.content)) : entry.sha);
      }
      const t = id();
      trees.set(t, tree);
      return Response.json({ sha: t });
    }
    if (method === "POST" && p === "git/commits") {
      const c = id();
      commits.set(c, { tree: body.tree, parents: body.parents, message: body.message, author: body.author, committer: body.committer });
      return Response.json({ sha: c });
    }
    if (method === "PATCH" && p === "git/refs/heads/main") {
      const before = repo.beforeUpdate;
      repo.beforeUpdate = undefined;
      before?.(); // may re-arm itself: main that never stops moving
      if (body.force || commits.get(body.sha)!.parents[0] !== repo.head) {
        return Response.json({ message: "Update is not a fast forward" }, { status: 422, statusText: "Unprocessable Entity" });
      }
      repo.head = body.sha;
      return Response.json({ object: { sha: body.sha } });
    }
    return new Response("Not Found", { status: 404 });
  }) as typeof fetch;
  return { repo, fetcher };
}

const published = () => ({ [FILE]: fs.readFileSync(path.join(ROOT, FILE)), [`public/media/${SLUG}/${OLD}`]: bytesOf(OLD) });
const PUBLISHED_SHA = gitBlobSha(fs.readFileSync(path.join(ROOT, FILE)));

function commitOf(overrides: Partial<Commit> = {}): Commit {
  const doc = sample();
  doc.root.props.title = "Published by the test";
  return { slug: SLUG, doc, expect: PUBLISHED_SHA, media: [OLD, NEW], readMedia: async (name) => (name === NEW ? bytesOf(NEW) : null), ...overrides };
}

describe("GitHub commit", () => {
  let repo: ReturnType<typeof fakeRepo>["repo"];
  let store: PublishedStore;
  let token: ReturnType<typeof vi.fn<TokenSource>>;
  beforeEach(() => {
    const fake = fakeRepo(published());
    repo = fake.repo;
    let n = 0;
    token = vi.fn<TokenSource>(async (fresh) => (fresh ? `fresh-${++n}` : "cached"));
    store = githubPublishedStore({ owner: "o", repo: "r", branch: "main", token }, fake.fetcher);
  });

  it("makes one commit with the JSON and only the media main lacks, under one fresh token", async () => {
    const before = repo.head;
    const { sha, commit } = await store.commit(commitOf());
    expect(commit).toBe(repo.head);
    expect(repo.message()).toBe(`publish: ${SLUG}`);
    expect(repo.files().size).toBe(3);
    expect(JSON.parse(repo.file(FILE)!.toString()).root.props.title).toBe("Published by the test");
    expect(sha).toBe(gitBlobSha(repo.file(FILE)!));
    expect(repo.file(`public/media/${SLUG}/${NEW}`)).toEqual(bytesOf(NEW));
    // One commit on top of the old head, and only the new image was uploaded.
    expect(repo.calls.filter((c) => c.path === "git/blobs")).toHaveLength(1);
    expect(repo.calls.filter((c) => c.path === "git/commits" && c.method === "POST")).toHaveLength(1);
    expect(before).not.toBe(repo.head);
    expect(token).toHaveBeenCalledExactlyOnceWith(true);
    expect(new Set(repo.calls.map((c) => c.auth))).toEqual(new Set(["Bearer fresh-1"]));
  });

  it("refuses when the published file isn't the one the draft began from, and commits nothing", async () => {
    const before = repo.head;
    await expect(store.commit(commitOf({ expect: "c".repeat(40) }))).rejects.toThrow(PublishConflictError);
    // Never published as far as the draft knows, but it is now.
    await expect(store.commit(commitOf({ expect: null }))).rejects.toThrow(PublishConflictError);
    expect(repo.head).toBe(before);
    expect(repo.calls.filter((c) => c.method !== "GET")).toEqual([]);
  });

  it("overwrites a file that moved, with expect any", async () => {
    repo.push({ [FILE]: Buffer.from(serialize({ ...sample(), updatedAt: "2026-12-11T00:00:00Z" })) });
    await expect(store.commit(commitOf())).rejects.toThrow(PublishConflictError);
    await store.commit(commitOf({ expect: "any" }));
    expect(repo.message()).toBe(`publish: ${SLUG}`);
    expect(JSON.parse(repo.file(FILE)!.toString()).root.props.title).toBe("Published by the test");
  });

  it("gives up after three tries when main never stops moving, and says why", async () => {
    const move = () => {
      repo.push({ "README.md": randomBytes(8) });
      repo.beforeUpdate = move;
    };
    repo.beforeUpdate = move;
    await expect(store.commit(commitOf())).rejects.toThrow("GitHub PATCH git/refs/heads/main: 422");
    expect(repo.calls.filter((c) => c.path === "git/commits" && c.method === "POST")).toHaveLength(3);
    expect(repo.message()).toBe("someone else");
  });

  it("never reads a 404 on a write as success", async () => {
    const fake = fakeRepo(published());
    const refusing = (async (input: string, init: RequestInit = {}) =>
      init.method === "PATCH" ? new Response("Not Found", { status: 404, statusText: "Not Found" }) : fake.fetcher(input, init)) as unknown as typeof fetch;
    const s = githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "t" }, refusing);
    await expect(s.commit(commitOf())).rejects.toThrow("GitHub PATCH git/refs/heads/main: 404");
  });

  it("publishes a study that was never published (expect null)", async () => {
    const doc = { ...sample(), slug: "brand-new" };
    const { sha } = await store.commit(commitOf({ slug: "brand-new", doc, expect: null, media: [] }));
    expect(gitBlobSha(repo.file("content/case-studies/brand-new.json")!)).toBe(sha);
  });

  it("retries when someone else pushes in between, and keeps their commit", async () => {
    repo.beforeUpdate = () => repo.push({ "README.md": Buffer.from("hi") });
    await store.commit(commitOf());
    expect(repo.message()).toBe(`publish: ${SLUG}`);
    expect(repo.file("README.md")?.toString()).toBe("hi");
    // The image was uploaded once, not once per try.
    expect(repo.calls.filter((c) => c.path === "git/blobs")).toHaveLength(1);
  });

  it("re-checks on the retry: a push that changed this study is a conflict", async () => {
    repo.beforeUpdate = () => repo.push({ [FILE]: Buffer.from(serialize({ ...sample(), updatedAt: "2026-12-11T00:00:00Z" })) });
    await expect(store.commit(commitOf())).rejects.toThrow(PublishConflictError);
    expect(repo.message()).toBe("someone else");
  });

  it("refuses an image the media store doesn't have, and commits nothing", async () => {
    const before = repo.head;
    await expect(store.commit(commitOf({ readMedia: async () => null }))).rejects.toThrow(MissingMediaError);
    expect(repo.head).toBe(before);
  });

  it("refuses a draft with its baseSha, a doc below the publish bar, and a media name that isn't ours", async () => {
    const draft = { ...sample(), baseSha: PUBLISHED_SHA } as unknown as Commit["doc"];
    await expect(store.commit(commitOf({ doc: draft }))).rejects.toThrow("commit the checked doc");
    const bare = sample();
    bare.root.props.title = "";
    await expect(store.commit(commitOf({ doc: bare }))).rejects.toThrow("title is required");
    await expect(store.commit(commitOf({ media: ["../../secrets"] }))).rejects.toThrow("is not a media file name");
    expect(repo.calls).toEqual([]);
  });

  it("surfaces a failure with its status, never the token", async () => {
    const failing = githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "secret-token" }, (async () =>
      new Response("nope", { status: 500, statusText: "Server Error" })) as unknown as typeof fetch);
    const error = await failing.commit(commitOf()).catch((e: Error) => e);
    expect(String(error)).toContain("500");
    expect(String(error)).not.toContain("secret-token");
  });
});

describe("GitHub order list", () => {
  const SITE = "content/site.json";
  const site = (extra: object = {}) => Buffer.from(JSON.stringify({ schemaVersion: 1, reel: [{ src: "/a.webm", poster: "/a.png", alt: "A" }], ...extra }));
  const made = (files: Record<string, Buffer>) => {
    const fake = fakeRepo(files);
    return { repo: fake.repo, store: githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "t" }, fake.fetcher) };
  };

  it("has no order with no site.json, or none kept in it; reads the list, slugs only and each once", async () => {
    expect(await made(published()).store.order()).toEqual([]);
    expect(await made({ ...published(), [SITE]: site() }).store.order()).toEqual([]);
    expect(await made({ ...published(), [SITE]: site({ order: ["b", "a", "b", "Not A Slug", 3] }) }).store.order()).toEqual(["b", "a"]);
  });

  it("writes the list as one commit and leaves the rest of site.json as it was", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site() });
    const before = repo.head;
    const { commit } = await store.setOrder(["b", "a"]);
    expect(commit).toBe(repo.head);
    expect(repo.head).not.toBe(before);
    expect(repo.message()).toBe("reorder: case studies");
    expect(JSON.parse(repo.file(SITE)!.toString())).toEqual({ ...JSON.parse(site().toString()), order: ["b", "a"] });
    expect(repo.file(FILE)).toEqual(published()[FILE]);
    expect(await store.order()).toEqual(["b", "a"]);
  });

  it("keeps a reel change someone pushed in between, and makes a site.json when there is none", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site() });
    const pushed = site({ reel: [] });
    repo.beforeUpdate = () => repo.push({ [SITE]: pushed });
    await store.setOrder(["a"]);
    expect(JSON.parse(repo.file(SITE)!.toString())).toEqual({ schemaVersion: 1, reel: [], order: ["a"] });
    const fresh = made(published());
    await fresh.store.setOrder(["a"]);
    expect(JSON.parse(fresh.repo.file(SITE)!.toString())).toEqual({ schemaVersion: 1, reel: [], order: ["a"] });
  });

  it("refuses anything that isn't a slug, and commits nothing", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site() });
    const before = repo.head;
    await expect(store.setOrder(["a", "../etc"])).rejects.toThrow("not a valid slug");
    expect(repo.head).toBe(before);
  });

  it("writes the home sentence as one commit, made one plain line, and leaves the rest of site.json as it was", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site({ order: ["b", "a"] }) });
    expect(await store.sentence()).toBe("");
    const { commit } = await store.setSentence("  I make  hard things\nfeel calm. ");
    expect(commit).toBe(repo.head);
    expect(repo.message()).toBe("home: sentence");
    expect(JSON.parse(repo.file(SITE)!.toString())).toEqual({ ...JSON.parse(site({ order: ["b", "a"] }).toString()), sentence: "I make hard things feel calm." });
    expect(await store.sentence()).toBe("I make hard things feel calm.");
  });

  it("keeps a home sentence of any length: the bio has no limit", async () => {
    const { store } = made({ ...published(), [SITE]: site() });
    await store.setSentence("a".repeat(900));
    expect(await store.sentence()).toBe("a".repeat(900));
  });

  it("writes the home story's lines as one commit, each one plain line, emptied ones dropped, the rest of site.json as it was", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site({ order: ["b", "a"] }) });
    expect(await store.lines()).toEqual([]);
    const { commit } = await store.setLines(["  Understand  it ", "", "Ship\nit"]);
    expect(commit).toBe(repo.head);
    expect(repo.message()).toBe("home: story lines");
    expect(JSON.parse(repo.file(SITE)!.toString())).toEqual({ ...JSON.parse(site({ order: ["b", "a"] }).toString()), lines: ["Understand it", "Ship it"] });
    expect(await store.lines()).toEqual(["Understand it", "Ship it"]);
  });

  it("refuses no lines, more than six, or a line over 40 characters, and commits nothing", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site() });
    const before = repo.head;
    await expect(store.setLines([" ", ""])).rejects.toThrow("at least one line");
    await expect(store.setLines(Array(7).fill("Line"))).rejects.toThrow("6 at most");
    await expect(store.setLines(["a".repeat(41)])).rejects.toThrow("40 at most");
    expect(repo.head).toBe(before);
  });
});

describe("GitHub home publish", () => {
  const SITE = "content/site.json";
  const site = (extra: object = {}) => Buffer.from(`${JSON.stringify({ schemaVersion: 1, reel: [], ...extra }, null, 2)}\n`);
  const made = (files: Record<string, Buffer>) => {
    const fake = fakeRepo(files);
    return { repo: fake.repo, store: githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "t" }, fake.fetcher) };
  };

  it("lands the sentence, the lines, the order and an eye as one commit, each study with only its flag changed", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site({ order: [SLUG] }) });
    const was = JSON.parse(repo.file(FILE)!.toString());
    const before = repo.head;
    const { commit, shas } = await store.publishHome({ sentence: " Calm,  shipped. ", lines: ["Sketch it", "Ship it"], order: ["b", SLUG], hidden: { [SLUG]: !was.root.props.hidden, "not-published": true } });
    expect(commit).toBe(repo.head);
    expect(repo.calls.filter((call) => call.method === "PATCH")).toHaveLength(1);
    expect(repo.head).not.toBe(before);
    expect(repo.message()).toBe("home: publish");
    expect(JSON.parse(repo.file(SITE)!.toString())).toEqual({ schemaVersion: 1, reel: [], order: ["b", SLUG], sentence: "Calm, shipped.", lines: ["Sketch it", "Ship it"] });
    const now = JSON.parse(repo.file(FILE)!.toString());
    expect(now.root.props.hidden).toBe(!was.root.props.hidden);
    // The file is read through migrate, so it lands at the current schema version: nothing else of the study changes.
    expect({ ...now, updatedAt: "", root: { props: { ...now.root.props, hidden: was.root.props.hidden } } }).toEqual({ ...migrate(was), updatedAt: "" });
    expect(shas).toEqual({ [SLUG]: gitBlobSha(repo.file(FILE)!) });
  });

  it("commits nothing when the site already has it all", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site({ sentence: "Calm, shipped." }) });
    const hidden = JSON.parse(repo.file(FILE)!.toString()).root.props.hidden;
    const before = repo.head;
    expect(await store.publishHome({ sentence: "Calm, shipped.", hidden: { [SLUG]: hidden } })).toEqual({ commit: null, shas: {} });
    expect(repo.head).toBe(before);
  });

  it("refuses a bad change, and commits nothing", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site() });
    const before = repo.head;
    await expect(store.publishHome({ order: ["../etc"] })).rejects.toThrow("not a valid slug");
    await expect(store.publishHome({ lines: [] })).rejects.toThrow("at least one line");
    expect(repo.head).toBe(before);
  });
});

describe("GitHub home publish that moves a study (a lock or an unlock)", () => {
  const SITE = "content/site.json";
  const MEDIA = `public/media/${SLUG}/${OLD}`;
  const made = (files: Record<string, Buffer>) => {
    const fake = fakeRepo(files);
    return { repo: fake.repo, store: githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "t" }, fake.fetcher) };
  };
  const site = () => Buffer.from(`${JSON.stringify({ schemaVersion: 1, reel: [] }, null, 2)}\n`);

  it("takes a study's JSON and all its media out in the same one commit as the rest", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site() });
    const { commit, shas } = await store.publishHome({ sentence: "Calm, shipped.", hidden: { [SLUG]: true } }, { remove: [{ slug: SLUG, expect: PUBLISHED_SHA }] });
    expect(commit).toBe(repo.head);
    expect(repo.calls.filter((call) => call.method === "PATCH")).toHaveLength(1);
    expect(repo.message()).toBe("home: publish");
    expect(repo.file(FILE)).toBeUndefined();
    expect(repo.file(MEDIA)).toBeUndefined();
    expect(JSON.parse(repo.file(SITE)!.toString()).sentence).toBe("Calm, shipped.");
    // The eye on a study that is leaving writes nothing: there is no file left to carry the flag.
    expect(shas).toEqual({});
  });

  it("removes nothing, and commits nothing at all, when the study isn't the one that was copied", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site() });
    const before = repo.head;
    await expect(store.publishHome({ sentence: "Not landed." }, { remove: [{ slug: SLUG, expect: "0".repeat(40) }] })).rejects.toThrow(PublishConflictError);
    await expect(store.publishHome({}, { remove: [{ slug: "never-published", expect: PUBLISHED_SHA }] })).rejects.toThrow(PublishConflictError);
    await expect(store.publishHome({}, { remove: [{ slug: "../etc", expect: PUBLISHED_SHA }] })).rejects.toThrow("not a valid slug");
    expect(repo.head).toBe(before);
    expect(repo.file(FILE)).toBeDefined();
  });

  it("re-checks the removal when someone pushes in between: a study that changed meanwhile stays", async () => {
    const { repo, store } = made({ ...published(), [SITE]: site() });
    repo.beforeUpdate = () => repo.push({ [FILE]: Buffer.from(serialize({ ...sample(), updatedAt: "2026-12-24T00:00:00Z" })) });
    await expect(store.publishHome({}, { remove: [{ slug: SLUG, expect: PUBLISHED_SHA }] })).rejects.toThrow(PublishConflictError);
    expect(repo.file(FILE)).toBeDefined();
    expect(repo.file(MEDIA)).toBeDefined();
  });

  it("puts a study and its media back in the same one commit, and commits nothing when the repo already has all of it", async () => {
    const { repo, store } = made({ [SITE]: site() });
    const back = commitOf({ expect: "any", media: [NEW] });
    const { commit, shas } = await store.publishHome({ order: [SLUG] }, { add: [back] });
    expect(commit).toBe(repo.head);
    expect(repo.calls.filter((call) => call.method === "PATCH")).toHaveLength(1);
    expect(JSON.parse(repo.file(FILE)!.toString()).root.props.title).toBe("Published by the test");
    expect(repo.file(`public/media/${SLUG}/${NEW}`)).toEqual(bytesOf(NEW));
    expect(shas).toEqual({ [SLUG]: gitBlobSha(repo.file(FILE)!) });
    const head = repo.head;
    expect(await store.publishHome({ order: [SLUG] }, { add: [back] })).toEqual({ commit: null, shas });
    expect(repo.head).toBe(head);
  });

  it("puts nothing back when an image is missing, or the doc isn't one to publish", async () => {
    const { repo, store } = made({ [SITE]: site() });
    const before = repo.head;
    await expect(store.publishHome({ sentence: "Not landed." }, { add: [commitOf({ expect: "any", media: [NEW], readMedia: async () => null })] })).rejects.toThrow(MissingMediaError);
    await expect(store.publishHome({}, { add: [commitOf({ doc: { ...sample(), baseSha: "x" } as never })] })).rejects.toThrow("baseSha");
    expect(repo.head).toBe(before);
    expect(repo.file(FILE)).toBeUndefined();
  });
});

describe.each(["GitHub", "fs"] as const)("%s home publish with the locked studies' cards", (kind) => {
  const SITE = "content/site.json";
  const CARD = { slug: "big-client", title: "Big client, redesigned", client: "Big Client", role: "Lead designer", year: 2026, summary: "How a team of six rebuilt the checkout." };
  const OTHER = { ...CARD, slug: "a-second-one", title: "A second one" };
  const site = (extra: object = {}) => Buffer.from(`${JSON.stringify({ schemaVersion: 1, reel: [], ...extra }, null, 2)}\n`);
  /** The store over a repo that starts with these files, how many commits it has made, and site.json as it stands. */
  function made(siteFile: Buffer | null) {
    if (kind === "GitHub") {
      const fake = fakeRepo({ ...published(), ...(siteFile ? { [SITE]: siteFile } : {}) });
      const store = githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "t" }, fake.fetcher);
      return { store, commits: () => fake.repo.calls.filter((call) => call.method === "PATCH").length, now: () => JSON.parse(fake.repo.file(SITE)!.toString()), has: (p: string) => fake.repo.file(p) !== undefined, message: () => fake.repo.message() };
    }
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "cards-"));
    fs.mkdirSync(path.join(root, "content/case-studies"), { recursive: true });
    fs.copyFileSync(path.join(ROOT, FILE), path.join(root, FILE));
    if (siteFile) fs.writeFileSync(path.join(root, SITE), siteFile);
    const store = fsPublishedStore(path.join(root, "content/case-studies"), path.join(root, "public/media"));
    let commits = 0;
    const counted: PublishedStore = { ...store, publishHome: async (...args) => {
      const landed = await store.publishHome(...args);
      if (landed.commit) commits++;
      return landed;
    } };
    return { store: counted, commits: () => commits, now: () => JSON.parse(fs.readFileSync(path.join(root, SITE), "utf8")), has: (p: string) => fs.existsSync(path.join(root, p)), message: () => "" };
  }

  it("sets the whole list, sorted by slug, in the same one commit as the rest, and touches nothing else of site.json", async () => {
    const { store, commits, now } = made(site({ order: ["x", "big-client"], sentence: "Before." }));
    const { commit } = await store.publishHome({ sentence: "Calm, shipped." }, { cards: [CARD, OTHER] });
    expect(commit).toEqual(expect.any(String));
    expect(commits()).toBe(1);
    expect(now()).toEqual({ schemaVersion: 1, reel: [], order: ["x", "big-client"], sentence: "Calm, shipped.", locked: [OTHER, CARD] });
  });

  it("takes a locked study's file out and puts its card in, in that one commit", async () => {
    const { store, commits, now, has } = made(site());
    await store.publishHome({}, { remove: [{ slug: SLUG, expect: PUBLISHED_SHA }], cards: [{ ...CARD, slug: SLUG }] });
    expect(commits()).toBe(1);
    expect(has(FILE)).toBe(false);
    expect(now().locked).toEqual([{ ...CARD, slug: SLUG }]);
  });

  it("commits nothing when the list already says so, and drops the key with the last card", async () => {
    const { store, commits, now } = made(site({ locked: [OTHER, CARD] }));
    expect(await store.publishHome({}, { cards: [CARD, OTHER] })).toEqual({ commit: null, shas: {} });
    expect(commits()).toBe(0);
    await store.publishHome({}, { cards: [CARD] });
    expect(now().locked).toEqual([CARD]);
    await store.publishHome({}, { cards: [] });
    expect(now()).toEqual({ schemaVersion: 1, reel: [] });
    // Left out, the list is not touched.
    const kept = made(site({ locked: [CARD] }));
    await kept.store.publishHome({ sentence: "Only this." });
    expect(kept.now().locked).toEqual([CARD]);
  });

  it("takes unlisted slugs out of the order, whether the change set it or it was there", async () => {
    const { store, now } = made(site({ order: ["a", "hidden-locked", "b"] }));
    await store.publishHome({}, { cards: [], unlist: ["hidden-locked"] });
    expect(now().order).toEqual(["a", "b"]);
    await store.publishHome({ order: ["hidden-locked", "b", "a"] }, { cards: [], unlist: ["hidden-locked"] });
    expect(now().order).toEqual(["b", "a"]);
    expect(await store.publishHome({}, { cards: [], unlist: ["hidden-locked"] })).toEqual({ commit: null, shas: {} });
  });

  it("refuses a card that carries anything but its six fields, or a field of the wrong kind, and commits nothing", async () => {
    const { store, commits, now } = made(site({ sentence: "Before." }));
    for (const bad of [{ ...CARD, cover: "/media/big-client/x.webp" }, { ...CARD, tags: ["fintech"] }, { ...CARD, seo: {} }, { ...CARD, content: [] }, { ...CARD, summary: { type: "doc" } }, { ...CARD, slug: "../etc" }, { ...CARD, year: "2026" }]) {
      await expect(store.publishHome({ sentence: "Not landed." }, { cards: [bad as never] })).rejects.toThrow(/site\.json locked/);
    }
    expect(commits()).toBe(0);
    expect(now()).toEqual({ schemaVersion: 1, reel: [], sentence: "Before." });
  });

  it("writes a list over one that can't be read, and makes a site.json when there is none", async () => {
    const broken = made(site({ locked: [{ ...CARD, body: "leaked once by hand" }] }));
    await broken.store.publishHome({}, { cards: [CARD] });
    expect(broken.now().locked).toEqual([CARD]);
    const none = made(null);
    expect(await none.store.publishHome({}, { cards: [] })).toEqual({ commit: null, shas: {} });
    await none.store.publishHome({}, { cards: [CARD] });
    expect(none.now()).toEqual({ schemaVersion: 1, reel: [], locked: [CARD] });
  });

  it.runIf(kind === "GitHub")("says what the commit is when it isn't a home publish", async () => {
    const { store, message } = made(site());
    await store.publishHome({}, { cards: [CARD], message: "index: locked case studies" });
    expect(message()).toBe("index: locked case studies");
  });
});

describe("fs home publish that moves a study (dev and e2e)", () => {
  function folders() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fs-moves-"));
    fs.mkdirSync(path.join(root, "case-studies"));
    fs.mkdirSync(path.join(root, "media", SLUG), { recursive: true });
    fs.copyFileSync(path.join(ROOT, FILE), path.join(root, "case-studies", `${SLUG}.json`));
    fs.writeFileSync(path.join(root, "media", SLUG, OLD), bytesOf(OLD));
    return { root, store: fsPublishedStore(path.join(root, "case-studies"), path.join(root, "media")) };
  }

  it("takes a study out with its media folder, and puts one back with its images", async () => {
    const { root, store } = folders();
    const { sha } = (await store.read(SLUG))!;
    const out = await store.publishHome({ sentence: "Calm, shipped." }, { remove: [{ slug: SLUG, expect: sha }] });
    expect(out.commit).toEqual(expect.any(String));
    expect(await store.read(SLUG)).toBeNull();
    expect(fs.existsSync(path.join(root, "media", SLUG))).toBe(false);
    const back = await store.publishHome({}, { add: [commitOf({ expect: null, media: [NEW] })] });
    expect(back.shas[SLUG]).toBe((await store.read(SLUG))!.sha);
    expect(await store.readMedia(SLUG, NEW)).toEqual(bytesOf(NEW));
    expect(await store.publishHome({}, { add: [commitOf({ expect: "any", media: [NEW] })] })).toEqual({ commit: null, shas: back.shas });
  });

  it("checks everything before it writes anything: a moved study or a missing image leaves the folder as it was", async () => {
    const { root, store } = folders();
    await expect(store.publishHome({ sentence: "Not landed." }, { remove: [{ slug: SLUG, expect: "0".repeat(40) }] })).rejects.toThrow(PublishConflictError);
    await expect(store.publishHome({ sentence: "Not landed." }, { add: [commitOf({ slug: "another", doc: { ...sample(), slug: "another" }, expect: null, media: [NEW], readMedia: async () => null })] })).rejects.toThrow(MissingMediaError);
    expect(await store.sentence()).toBe("");
    expect(await store.read(SLUG)).not.toBeNull();
    expect(fs.existsSync(path.join(root, "media", SLUG, OLD))).toBe(true);
    expect(await store.read("another")).toBeNull();
  });
});

describe("fs build (dev and e2e)", () => {
  it("says Live, unless a browser test left a .building file for that commit", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fs-build-"));
    fs.mkdirSync(path.join(root, "case-studies"));
    const store = fsPublishedStore(path.join(root, "case-studies"));
    expect(await store.build("abc123")).toBe("live");
    fs.writeFileSync(path.join(root, "case-studies", ".building-abc123"), "");
    expect(await store.build("abc123")).toBe("building");
    expect(await store.build("def456")).toBe("live");
    // The marker is not a study.
    expect(await store.list()).toEqual([]);
    // A commit that is no name for a file is never read as a path.
    expect(await store.build("../abc123")).toBe("live");
    fs.rmSync(path.join(root, "case-studies", ".building-abc123"));
    expect(await store.build("abc123")).toBe("live");
    // Before a publish has its commit: every build runs.
    fs.writeFileSync(path.join(root, "case-studies", ".building"), "");
    expect(await store.build("def456")).toBe("building");
    expect(await store.list()).toEqual([]);
    fs.rmSync(path.join(root, "case-studies", ".building"));
    expect(await store.build("def456")).toBe("live");
  });
});

describe("fs home publish and draft (dev and e2e)", () => {
  it("writes site.json and the study's flag, says nothing changed the second time, and keeps one draft", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fs-home-"));
    fs.mkdirSync(path.join(root, "case-studies"));
    fs.copyFileSync(path.join(ROOT, FILE), path.join(root, "case-studies", `${SLUG}.json`));
    const store = fsPublishedStore(path.join(root, "case-studies"));
    const hidden = !(await store.read(SLUG))!.doc.root.props.hidden;
    const change = { sentence: "Calm, shipped.", order: [SLUG], hidden: { [SLUG]: hidden } };
    const first = await store.publishHome(change);
    expect(first.commit).toEqual(expect.any(String));
    expect((await store.read(SLUG))!.doc.root.props.hidden).toBe(hidden);
    expect(first.shas[SLUG]).toBe((await store.read(SLUG))!.sha);
    expect(await store.sentence()).toBe("Calm, shipped.");
    expect(await store.order()).toEqual([SLUG]);
    expect(await store.publishHome(change)).toEqual({ commit: null, shas: {} });

    const home = fsHomeDraftStore(path.join(root, "drafts", "_home.json"));
    expect(await home.load()).toBeNull();
    const saved = await home.save({ sentence: "  One  line. ", extra: "dropped" });
    expect(saved).toEqual({ sentence: "One line.", updatedAt: expect.any(String) });
    expect(await home.load()).toEqual(saved);
    await expect(home.save({ hidden: { [SLUG]: "yes" } })).rejects.toThrow("must be true or false");
    await home.delete();
    await home.delete();
    expect(await home.load()).toBeNull();
    // The drafts folder still lists case studies only.
    await home.save({ order: [SLUG] });
    expect(await fsDraftStore(path.join(root, "drafts")).list()).toEqual([]);
  });
});

describe("GitHub commit author", () => {
  const SITE = "content/site.json";
  /**
   * Written out here, not imported: on a private repo Vercel deploys a commit only when its author is on the Vercel
   * team, so a change to the store's author has to fail a test. No date, so GitHub stamps now. No committer, so GitHub
   * takes the author for it.
   */
  const BERNARDO = { author: { name: "Bernardo Garcia", email: "BernardoDesigns@users.noreply.github.com" }, committer: undefined };
  const site = () => Buffer.from(`${JSON.stringify({ schemaVersion: 1, reel: [] }, null, 2)}\n`);
  const writes: [string, (store: PublishedStore) => Promise<{ commit: string | null }>][] = [
    ["a publish", (store) => store.commit(commitOf())],
    ["a home publish", (store) => store.publishHome({ sentence: "Calm, shipped." })],
    ["a home publish that takes a study out", (store) => store.publishHome({}, { remove: [{ slug: SLUG, expect: PUBLISHED_SHA }] })],
    ["a reorder", (store) => store.setOrder(["b", "a"])],
    ["a home sentence", (store) => store.setSentence("Calm, shipped.")],
    ["the home story's lines", (store) => store.setLines(["Sketch it", "Ship it"])],
    ["a delete", (store) => store.remove(SLUG, PUBLISHED_SHA)],
  ];

  it.each(writes)("%s is authored by Bernardo, not the App's bot", async (_name, write) => {
    const fake = fakeRepo({ ...published(), [SITE]: site() });
    const store = githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "t" }, fake.fetcher);
    const before = fake.repo.head;
    const { commit } = await write(store);
    expect(commit).toBe(fake.repo.head);
    expect(fake.repo.head).not.toBe(before);
    expect(fake.repo.people()).toEqual(BERNARDO);
  });

  it("keeps the author on the commit that lands after a retry", async () => {
    const fake = fakeRepo(published());
    const store = githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "t" }, fake.fetcher);
    fake.repo.beforeUpdate = () => fake.repo.push({ "README.md": Buffer.from("hi") });
    await store.commit(commitOf());
    expect(fake.repo.message()).toBe(`publish: ${SLUG}`);
    expect(fake.repo.people()).toEqual(BERNARDO);
  });
});

describe("GitHub build status", () => {
  const COMMIT = "c".repeat(40);
  const answering = (statuses: { context: string; state: string }[], seen: string[] = []) =>
    githubPublishedStore(
      { owner: "o", repo: "r", branch: "main", token: async () => "contents", statusToken: async () => "statuses" },
      (async (input: string, init: RequestInit) => {
        seen.push(`${input} ${(init.headers as Record<string, string>).Authorization}`);
        return Response.json({ statuses });
      }) as unknown as typeof fetch,
    );

  it("reads Vercel's commit status with a statuses token: pending or none is building, success live, failure or error failed", async () => {
    const seen: string[] = [];
    expect(await answering([{ context: "Vercel", state: "pending" }], seen).build(COMMIT)).toBe("building");
    expect(seen).toEqual([`https://api.github.com/repos/o/r/commits/${COMMIT}/status Bearer statuses`]);
    expect(await answering([]).build(COMMIT)).toBe("building");
    expect(await answering([{ context: "ci", state: "failure" }, { context: "Vercel", state: "success" }]).build(COMMIT)).toBe("live");
    expect(await answering([{ context: "Vercel", state: "failure" }]).build(COMMIT)).toBe("failed");
    expect(await answering([{ context: "Vercel", state: "error" }]).build(COMMIT)).toBe("failed");
    // Another project's status isn't this one's.
    expect(await answering([{ context: "Vercel – storybook", state: "success" }]).build(COMMIT)).toBe("building");
  });

  it("refuses anything but a commit sha, before any call", async () => {
    const seen: string[] = [];
    await expect(answering([], seen).build("../contents/x")).rejects.toThrow("not a commit sha");
    expect(seen).toEqual([]);
  });
});

describe("fs commit (dev and e2e)", () => {
  let dir: string;
  let media: string;
  let store: PublishedStore;
  beforeEach(() => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fs-commit-"));
    dir = path.join(root, "content");
    media = path.join(root, "media");
    fs.mkdirSync(dir);
    fs.copyFileSync(path.join(ROOT, FILE), path.join(dir, `${SLUG}.json`));
    fs.mkdirSync(path.join(media, SLUG), { recursive: true });
    fs.writeFileSync(path.join(media, SLUG, OLD), bytesOf(OLD));
    store = fsPublishedStore(dir, media);
  });

  it("writes the JSON and the missing media, and reads back the sha it returned", async () => {
    const readMedia = vi.fn(async (name: string) => (name === NEW ? bytesOf(NEW) : null));
    const { sha } = await store.commit(commitOf({ readMedia }));
    expect((await store.read(SLUG))?.sha).toBe(sha);
    expect(fs.readFileSync(path.join(media, SLUG, NEW))).toEqual(bytesOf(NEW));
    expect(readMedia).toHaveBeenCalledExactlyOnceWith(NEW);
  });

  it("refuses a draft with its baseSha, a doc below the bar, and a foreign media name, as a rejection", async () => {
    const draft = { ...sample(), baseSha: PUBLISHED_SHA } as unknown as Commit["doc"];
    await expect(store.commit(commitOf({ doc: draft }))).rejects.toThrow("commit the checked doc");
    const bare = sample();
    bare.root.props.title = "";
    await expect(store.commit(commitOf({ doc: bare }))).rejects.toThrow("title is required");
    await expect(store.commit(commitOf({ media: ["../../secrets"] }))).rejects.toThrow("is not a media file name");
    expect((await store.read(SLUG))?.sha).toBe(PUBLISHED_SHA);
  });

  it("refuses a moved file or a missing image, and writes nothing", async () => {
    await expect(store.commit(commitOf({ expect: null }))).rejects.toThrow(PublishConflictError);
    await expect(store.commit(commitOf({ readMedia: async () => null }))).rejects.toThrow(MissingMediaError);
    expect((await store.read(SLUG))?.sha).toBe(PUBLISHED_SHA);
    expect(fs.existsSync(path.join(media, SLUG, NEW))).toBe(false);
  });
});

describe("fs order list (dev and e2e)", () => {
  it("has none until one is set, then keeps it beside the studies' folder with the rest of site.json", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fs-order-"));
    fs.mkdirSync(path.join(root, "case-studies"));
    const store = fsPublishedStore(path.join(root, "case-studies"));
    expect(await store.order()).toEqual([]);
    await store.setOrder(["b", "a"]);
    expect(await store.order()).toEqual(["b", "a"]);
    fs.writeFileSync(path.join(root, "site.json"), JSON.stringify({ schemaVersion: 1, reel: [{ src: "/a.webm", poster: "/a.png", alt: "A" }], order: ["b", "a"] }));
    await store.setOrder(["a", "b"]);
    expect(JSON.parse(fs.readFileSync(path.join(root, "site.json"), "utf8"))).toEqual({ schemaVersion: 1, reel: [{ src: "/a.webm", poster: "/a.png", alt: "A" }], order: ["a", "b"] });
    await expect(store.setOrder(["Not A Slug"])).rejects.toThrow("not a valid slug");
    await store.setSentence("Calm, shipped.");
    expect(await store.sentence()).toBe("Calm, shipped.");
    await store.setLines(["Sketch it", " ", "Ship it"]);
    expect(await store.lines()).toEqual(["Sketch it", "Ship it"]);
    expect(await store.sentence()).toBe("Calm, shipped.");
    expect(await store.order()).toEqual(["a", "b"]);
  });
});

describe("GitHub App installation tokens", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
  const config = { appId: "6155573", installationId: "191384047", privateKey: pem, repo: "portfolio" };

  function github() {
    const requests: { url: string; jwt: string; body: unknown }[] = [];
    let n = 0;
    const fetcher = (async (input: string, init: RequestInit) => {
      const jwt = String((init.headers as Record<string, string>).Authorization).replace("Bearer ", "");
      requests.push({ url: input, jwt, body: JSON.parse(String(init.body)) });
      return Response.json({ token: `ghs_${++n}`, expires_at: new Date(Date.now() + 3600_000).toISOString() }, { status: 201 });
    }) as unknown as typeof fetch;
    return { requests, fetcher };
  }

  it("signs a JWT GitHub can verify, for this App, and asks for a token narrowed to one repo and Contents", async () => {
    const { requests, fetcher } = github();
    expect(await installationTokens(config, fetcher)()).toBe("ghs_1");
    const [{ url, jwt, body }] = requests;
    expect(url).toBe("https://api.github.com/app/installations/191384047/access_tokens");
    const [head, payload, signature] = jwt.split(".");
    expect(verify("sha256", Buffer.from(`${head}.${payload}`), publicKey, Buffer.from(signature, "base64url"))).toBe(true);
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
    expect(claims.iss).toBe("6155573");
    expect(body).toEqual({ repositories: ["portfolio"], permissions: { contents: "read" } });
  });

  it("backdates the JWT 60s for clock drift, and gives it 10 minutes", () => {
    const now = Date.UTC(2026, 11, 10, 12, 0, 0);
    const claims = JSON.parse(Buffer.from(appJwt("1", createPrivateKey(pem), now).split(".")[1], "base64url").toString());
    expect(claims).toEqual({ iat: now / 1000 - 60, exp: now / 1000 + 540, iss: "1" });
  });

  it("reuses a read-only token for reads; each publish mints its own write token, which no read ever gets", async () => {
    const { requests, fetcher } = github();
    const tokens = installationTokens(config, fetcher);
    expect([await tokens(), await tokens(), await tokens(true), await tokens()]).toEqual(["ghs_1", "ghs_1", "ghs_2", "ghs_1"]);
    expect(requests.map((r) => (r.body as { permissions: unknown }).permissions)).toEqual([{ contents: "read" }, { contents: "write" }]);
  });

  it("asks a build-status source for commit statuses alone, no Contents", async () => {
    const { requests, fetcher } = github();
    await installationTokens(config, fetcher, { statuses: "read" })();
    expect(requests[0].body).toEqual({ repositories: ["portfolio"], permissions: { statuses: "read" } });
  });

  it("takes the key with its newlines escaped, the way an env var may hold it", async () => {
    const { fetcher } = github();
    expect(await installationTokens({ ...config, privateKey: pem.replace(/\n/g, "\\n") }, fetcher)()).toBe("ghs_1");
  });

  it("never puts the key in an error", async () => {
    const broken = pem.slice(0, 200);
    const error = (() => {
      try {
        installationTokens({ ...config, privateKey: broken });
      } catch (e) {
        return e as Error;
      }
    })();
    expect(error?.message).toBe("GITHUB_APP_PRIVATE_KEY isn't a PEM private key");
    expect(error?.cause).toBeUndefined();
    const refused = (async () => new Response("bad", { status: 401, statusText: "Unauthorized" })) as unknown as typeof fetch;
    const failed = await installationTokens(config, refused)().catch((e: Error) => e);
    expect(String(failed)).toBe("Error: GitHub App token: 401 Unauthorized");
  });
});

describe("GitHub remove", () => {
  let repo: ReturnType<typeof fakeRepo>["repo"];
  let store: PublishedStore;
  beforeEach(() => {
    const fake = fakeRepo({ ...published(), "content/case-studies/other.json": Buffer.from("{}") });
    repo = fake.repo;
    store = githubPublishedStore({ owner: "o", repo: "r", branch: "main", token: async () => "t" }, fake.fetcher);
  });

  it("reads a published image, then deletes the JSON and its media in one commit", async () => {
    expect(String(await store.readMedia(SLUG, OLD))).toBe(`image ${OLD}`);
    expect(await store.readMedia(SLUG, NEW)).toBeNull();
    const { commit } = await store.remove(SLUG, PUBLISHED_SHA);
    expect(commit).toBe(repo.head);
    expect(repo.message()).toBe(`delete: ${SLUG}`);
    expect([...repo.files().keys()]).toEqual(["content/case-studies/other.json"]);
  });

  it("stops when the file isn't the one the editor began from, even if main moves first", async () => {
    await expect(store.remove(SLUG, "f".repeat(40))).rejects.toThrow(PublishConflictError);
    repo.beforeUpdate = () => repo.push({ [FILE]: Buffer.from("{}") });
    await expect(store.remove(SLUG, PUBLISHED_SHA)).rejects.toThrow(PublishConflictError);
    expect(repo.file(FILE)).toBeDefined();
  });
});
