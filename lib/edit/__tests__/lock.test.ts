import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import type { DraftStore, LockedStore, PublishedStore } from "../../stores";
import { pictureOf, withPicture } from "../../content/__tests__/picture";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
  notFound: () => {
    throw new Error("404");
  },
}));
/** The real fs stores, with `broken.repo`, `broken.locked` or `broken.drafts` laid over them when a test needs a step to fail. */
const broken = vi.hoisted(() => ({ repo: {} as Partial<PublishedStore>, locked: {} as Partial<LockedStore>, drafts: {} as Partial<DraftStore> }));
vi.mock("../../stores", async (original) => {
  const stores = await original<typeof import("../../stores")>();
  return {
    ...stores,
    getStores: () => {
      const all = stores.getStores();
      const repo = { ...all.repo, ...broken.repo };
      const locked = { ...all.locked, ...broken.locked };
      return { ...all, drafts: { ...all.drafts, ...broken.drafts }, repo, locked, published: stores.lockAware(repo, locked) };
    },
    getLockedStore: () => ({ ...stores.getLockedStore(), ...broken.locked }),
  };
});
const { discardHomeDraft, publishHome, saveHomeDraft } = await import("../home");
const { discardDraft, publishDraft } = await import("../actions");
const { lockPasswordSet, photosLocked, setLockPassword, setPhotosLocked, setSiteLocked, siteLocked } = await import("../lock");
const { createStudy, deleteStudy, duplicateStudy, hideStudy, reorderStudies } = await import("../studies");
const { homeForEditing, listForEditing, loadForEditing } = await import("../load");
const { issueSession } = await import("../../auth/tokens");
const { verifyPassword } = await import("../../auth/password");
const { getStores, serialize, gitBlobSha } = await import("../../stores");

const SLUG = "test-secret";
const TITLE = "The secret study";
const HASH = "c".repeat(24);
const COVER = `${HASH}.webp`;
/** The cover's family for a 700px base: what publish put in public/media, and what a lock must carry over. */
const FAMILY = [COVER, `${HASH}.avif`, `${HASH}-640.avif`, `${HASH}-640.webp`];
const bytesOf = (name: string) => Buffer.from(`image ${name}`);
const PASSWORD = "throwaway words";
/** A study that only ever was a draft. */
const NEW = "test-never-public";

const study = (hidden = true, slug = SLUG) => {
  const doc = structuredClone({ ...getPublicCaseStudy("sample-field-notes")!, slug });
  doc.root.props.title = TITLE;
  // No video, so a publish asks Vimeo nothing: these tests stay off the network.
  doc.content = doc.content.filter((block) => block.type !== "Video");
  withPicture(doc, { src: `/media/${slug}/${COVER}`, width: 700, height: 400 });
  doc.root.props.hidden = hidden;
  return doc;
};
let tmp: string;
const repoFile = (slug = SLUG) => path.join(tmp, "content", "case-studies", `${slug}.json`);
const repoMedia = (slug = SLUG) => path.join(tmp, "public-media", slug);
const there = (file: string) => fs.access(file).then(() => true, () => false);
const everythingInTheRepo = async () => (await fs.readdir(tmp, { recursive: true })).filter((f) => f.startsWith("content") || f.startsWith("public-media")).join("\n");

/** Puts the study in the repo as a publish would have: its JSON and its cover's whole family. */
async function publishToRepo(doc = study()) {
  await fs.writeFile(repoFile(doc.slug), serialize(doc));
  await fs.mkdir(repoMedia(doc.slug), { recursive: true });
  for (const name of FAMILY) await fs.writeFile(path.join(repoMedia(doc.slug), name), bytesOf(name));
}
/** Locks the study the way the editor does: the press, saved, then Publish. */
async function lockIt() {
  await setLockPassword(PASSWORD);
  expect(await saveHomeDraft({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
  expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
}

beforeEach(async () => {
  broken.repo = {};
  broken.locked = {};
  broken.drafts = {};
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "edit-lock-"));
  vi.stubEnv("STORE_FS_DRAFTS_DIR", path.join(tmp, "drafts"));
  vi.stubEnv("STORE_FS_MEDIA_DIR", path.join(tmp, "media"));
  vi.stubEnv("STORE_FS_PUBLISHED_DIR", path.join(tmp, "content", "case-studies"));
  vi.stubEnv("STORE_FS_PUBLIC_MEDIA_DIR", path.join(tmp, "public-media"));
  vi.stubEnv("STORE_FS_LOCKED_DIR", path.join(tmp, "locked"));
  await fs.mkdir(path.join(tmp, "content", "case-studies"), { recursive: true });
  for (const sample of ["sample-field-notes", "sample-clinic-scheduling"]) {
    await fs.copyFile(path.join(import.meta.dirname, "../../../content/case-studies", `${sample}.json`), repoFile(sample));
  }
  await publishToRepo();
  cookie.value = issueSession();
});

describe("the password for locked studies", () => {
  it("is set by the editor, 8 characters at least, kept only as a scrypt hash, and never sent back", async () => {
    expect(await lockPasswordSet()).toBe(false);
    expect((await homeForEditing()).passwordSet).toBe(false);
    expect(await setLockPassword("short12")).toEqual({ ok: false, error: "Use at least 8 characters." });
    expect(await setLockPassword(12345678)).toMatchObject({ ok: false });
    expect(await setLockPassword("x".repeat(201))).toMatchObject({ ok: false });
    expect(await lockPasswordSet()).toBe(false);
    const logged = vi.spyOn(console, "log");
    const errors = vi.spyOn(console, "error");
    expect(await setLockPassword(PASSWORD)).toEqual({ ok: true });
    expect(await lockPasswordSet()).toBe(true);
    expect((await homeForEditing()).passwordSet).toBe(true);
    const stored = await fs.readFile(path.join(tmp, "locked", "_settings.json"), "utf8");
    expect(stored).not.toContain(PASSWORD);
    const { hash } = JSON.parse(stored);
    expect(hash).toMatch(/^scrypt:/);
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
    expect(JSON.stringify([...logged.mock.calls, ...errors.mock.calls])).not.toContain(PASSWORD);
  });

  it("gets a new version when it changes, which is what signs every visitor out", async () => {
    await setLockPassword(PASSWORD);
    const before = (await getStores().locked.settings())!;
    await setLockPassword("another throwaway");
    const after = (await getStores().locked.settings())!;
    expect(after.version).not.toBe(before.version);
    expect(await verifyPassword(PASSWORD, after.hash)).toBe(false);
  });

  it("says so when the store can't keep it, and needs a session", async () => {
    broken.locked = { setPassword: async () => Promise.reject(new Error("store down")) };
    expect(await setLockPassword(PASSWORD)).toEqual({ ok: false, error: "Couldn't save the password: store down" });
    cookie.value = undefined;
    await expect(setLockPassword(PASSWORD)).rejects.toThrow("Unauthorized");
    await expect(lockPasswordSet()).rejects.toThrow("Unauthorized");
  });
});

describe("the lock's rules, when a press is saved", () => {
  it("locks a hidden study, or one hidden in the same draft, and nothing reaches the site until Publish", async () => {
    expect(await saveHomeDraft({ locked: { [SLUG]: true } })).toEqual({ ok: true, savedAt: expect.any(String), change: { locked: { [SLUG]: true } } });
    await publishToRepo(study(false));
    expect(await saveHomeDraft({ hidden: { [SLUG]: true }, locked: { [SLUG]: true } })).toMatchObject({ ok: true });
    expect(await getStores().locked.has(SLUG)).toBe(false);
    expect(await there(repoFile())).toBe(true);
    const home = await homeForEditing();
    expect(home.studies.find((s) => s.slug === SLUG)).toMatchObject({ locked: true, hidden: true });
    expect(home.change.locked).toEqual({ [SLUG]: true });
  });

  it("locks a study that is listed too: the eye decides whether it is listed, the lock whether it opens", async () => {
    await publishToRepo(study(false));
    expect(await saveHomeDraft({ locked: { [SLUG]: true } })).toEqual({ ok: true, savedAt: expect.any(String), change: { locked: { [SLUG]: true } } });
    expect(await saveHomeDraft({ hidden: { [SLUG]: false }, locked: { [SLUG]: true } })).toMatchObject({ ok: true });
    const home = await homeForEditing();
    expect(home.studies.find((s) => s.slug === SLUG)).toMatchObject({ locked: true, hidden: false });
    // Nothing moved yet.
    expect(await getStores().locked.has(SLUG)).toBe(false);
    expect(await there(repoFile())).toBe(true);
  });

  it("lets a locked study be shown or hidden, with or without its lock changing", async () => {
    expect(await saveHomeDraft({ hidden: { [SLUG]: false }, locked: { [SLUG]: true } })).toMatchObject({ ok: true });
    await lockIt();
    expect(await saveHomeDraft({ hidden: { [SLUG]: false } })).toMatchObject({ ok: true });
    expect(await saveHomeDraft({ hidden: { [SLUG]: true } })).toMatchObject({ ok: true });
    expect(await saveHomeDraft({ hidden: { [SLUG]: false }, locked: { [SLUG]: false } })).toMatchObject({ ok: true });
  });

  it("refuses a slug that is no study, and a sample; an unlock is always allowed; and it needs a session", async () => {
    expect(await saveHomeDraft({ locked: { "test-no-such-study": true } })).toEqual({ ok: false, error: `"test-no-such-study" isn't a case study any more, so there is nothing to lock.` });
    expect(await saveHomeDraft({ locked: { "sample-field-notes": true } })).toMatchObject({ ok: false, error: expect.stringContaining("Sample") });
    expect(await saveHomeDraft({ locked: { [SLUG]: "yes" } })).toMatchObject({ ok: false, error: expect.stringContaining("must be true or false") });
    expect(await saveHomeDraft({ locked: { [SLUG]: false } })).toMatchObject({ ok: true });
    cookie.value = undefined;
    await expect(saveHomeDraft({ locked: { [SLUG]: true } })).rejects.toThrow("Unauthorized");
  });

  it("locks a hidden draft that was never published, once it is ready to publish", async () => {
    const { drafts } = getStores();
    await drafts.save(NEW, study(true, NEW));
    expect(await saveHomeDraft({ locked: { [NEW]: true } })).toMatchObject({ ok: true, change: { locked: { [NEW]: true } } });
    expect((await homeForEditing()).studies.find((s) => s.slug === NEW)).toMatchObject({ locked: true, status: "Draft" });
    // Nothing moved yet.
    expect(await getStores().locked.list()).toEqual([]);
    expect(await drafts.load(NEW)).not.toBeNull();
  });

  it("refuses a never-published draft that isn't ready, naming the first problem, and one that can't be read", async () => {
    const { drafts } = getStores();
    const unready = study(true, NEW);
    unready.root.props.title = "";
    await drafts.save(NEW, unready);
    const refused = await saveHomeDraft({ locked: { [NEW]: true } });
    expect(refused).toEqual({ ok: false, error: expect.stringMatching(new RegExp(`^"${NEW}" isn't ready to publish yet: .*title`, "i")) });
    expect(await getStores().home.load()).toBeNull();
    // One that is shown locks like any other: hidden and locked don't wait on each other.
    await drafts.save(NEW, study(false, NEW));
    expect(await saveHomeDraft({ locked: { [NEW]: true } })).toMatchObject({ ok: true });
    expect(await saveHomeDraft({ hidden: { [NEW]: true }, locked: { [NEW]: true } })).toMatchObject({ ok: true });
    await fs.writeFile(path.join(tmp, "drafts", `${NEW}.json`), "{ not json");
    expect(await saveHomeDraft({ locked: { [NEW]: true } })).toEqual({ ok: false, error: `The draft of "${NEW}" can't be read, so it can't be locked.` });
  });

  it("says so, and saves nothing, when the private store can't be asked", async () => {
    broken.locked = { list: async () => Promise.reject(new Error("store down")) };
    expect(await saveHomeDraft({ locked: { [SLUG]: true } })).toEqual({ ok: false, error: "Couldn't save: store down" });
    expect(await getStores().home.load()).toBeNull();
  });
});

describe("locking on Publish", () => {
  it("refuses in plain words while no password is set, and moves nothing", async () => {
    const before = await everythingInTheRepo();
    await saveHomeDraft({ sentence: "Not landed.", locked: { [SLUG]: true } });
    expect(await publishHome()).toEqual({ ok: false, error: "Set a password for locked case studies before locking one: without it nobody could open them." });
    expect(await everythingInTheRepo()).toBe(before);
    expect(await getStores().repo.sentence()).toBe("");
    expect(await getStores().locked.list()).toEqual([]);
    expect(await getStores().home.load()).not.toBeNull();
  });

  it("copies the study and every image to the private store, then takes them out of the repo with the rest of the publish", async () => {
    const { drafts, home, locked, repo, published } = getStores();
    const base = (await repo.read(SLUG))!.sha;
    await drafts.save(SLUG, { ...study(), baseSha: base });
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ sentence: "Calm, shipped.", locked: { [SLUG]: true } });
    const landed = vi.spyOn(broken, "repo", "get");
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    landed.mockRestore();

    expect(await there(repoFile())).toBe(false);
    expect(await there(repoMedia())).toBe(false);
    expect(await repo.read(SLUG)).toBeNull();
    expect(await repo.sentence()).toBe("Calm, shipped.");
    const copy = (await locked.read(SLUG))!;
    expect(copy.doc).toEqual((await published.read(SLUG))!.doc);
    expect(copy.doc.root.props).toMatchObject({ title: TITLE, hidden: true });
    for (const name of FAMILY) expect(await locked.readMedia(SLUG, name)).toEqual(bytesOf(name));
    // The study's own draft now begins from the private copy, so its next publish isn't told the page changed.
    expect((await drafts.load(SLUG))!.doc.baseSha).toBe(copy.sha);
    expect(await home.load()).toBeNull();
    expect((await listForEditing()).find((s) => s.slug === SLUG)).toMatchObject({ title: TITLE, hidden: true, locked: true, status: "Unpublished changes" });
    // Nothing of it is left anywhere in the repo's folders.
    expect(await everythingInTheRepo()).not.toContain(SLUG);
  });

  it("takes its slug out of the order in site.json, in that same commit, and keeps it out of later reorders", async () => {
    const { repo } = getStores();
    await repo.setOrder(["sample-field-notes", SLUG, "sample-clinic-scheduling"]);
    await lockIt();
    expect(await repo.order()).toEqual(["sample-field-notes", "sample-clinic-scheduling"]);
    await saveHomeDraft({ order: [SLUG, "sample-clinic-scheduling", "sample-field-notes"] });
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await repo.order()).toEqual(["sample-clinic-scheduling", "sample-field-notes"]);
  });

  it("lands the removal and the rest of the home publish as one commit", async () => {
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ sentence: "Calm, shipped.", order: [SLUG], locked: { [SLUG]: true } });
    const calls: unknown[][] = [];
    const real = getStores().repo;
    broken.repo = { publishHome: (...args) => (calls.push(args), real.publishHome(...args)), commit: () => Promise.reject(new Error("no second commit")), remove: () => Promise.reject(new Error("no second commit")) };
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(calls).toHaveLength(1);
    // Hidden, it has no card, and its slug is taken out of the order whatever list ends up there.
    expect(calls[0][1]).toEqual({ remove: [{ slug: SLUG, expect: expect.stringMatching(/^[0-9a-f]{40}$/) }], add: [], cards: [], unlist: [SLUG] });
  });

  it("hides and locks in one publish: the private copy is the hidden one", async () => {
    await publishToRepo(study(false));
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ hidden: { [SLUG]: true }, locked: { [SLUG]: true } });
    expect(await publishHome()).toMatchObject({ ok: true });
    expect((await getStores().locked.read(SLUG))!.doc.root.props.hidden).toBe(true);
    expect(await there(repoFile())).toBe(false);
  });

  it("makes a smaller copy the repo lacks from its base, as a publish does, so the locked page has every size", async () => {
    const base = await sharp({ create: { width: 700, height: 400, channels: 3, background: "#336699" } }).webp().toBuffer();
    await fs.rm(repoMedia(), { recursive: true });
    await fs.mkdir(repoMedia());
    await fs.writeFile(path.join(repoMedia(), COVER), base);
    await lockIt();
    const { locked } = getStores();
    expect(await locked.readMedia(SLUG, COVER)).toEqual(base);
    expect((await sharp((await locked.readMedia(SLUG, `${HASH}-640.webp`))!).metadata()).width).toBe(640);
  });

  it("stops before the repo is touched when an image can't be copied, and leaves no private copy", async () => {
    await fs.rm(path.join(repoMedia(), COVER));
    await fs.rm(path.join(repoMedia(), `${HASH}.avif`));
    const before = await everythingInTheRepo();
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ sentence: "Not landed.", locked: { [SLUG]: true } });
    expect(await publishHome()).toEqual({ ok: false, error: `The image /media/${SLUG}/${COVER} is missing from storage. Upload it again.` });
    expect(await everythingInTheRepo()).toBe(before);
    expect(await getStores().repo.sentence()).toBe("");
    expect(await getStores().locked.has(SLUG)).toBe(false);
  });

  it("stops the same way when the private store won't take the copy", async () => {
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ locked: { [SLUG]: true } });
    const before = await everythingInTheRepo();
    broken.locked = { commit: async () => Promise.reject(new Error("store down")) };
    expect(await publishHome()).toEqual({ ok: false, error: "Couldn't publish: store down" });
    expect(await everythingInTheRepo()).toBe(before);
  });

  it("leaves the site as it was when the commit fails, and takes the private copy back", async () => {
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ sentence: "Not landed.", locked: { [SLUG]: true } });
    const before = await everythingInTheRepo();
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub PATCH git/refs/heads/main: 500")) };
    expect(await publishHome()).toEqual({ ok: false, error: "Couldn't publish: GitHub PATCH git/refs/heads/main: 500" });
    expect(await everythingInTheRepo()).toBe(before);
    expect(await getStores().locked.has(SLUG)).toBe(false);
    expect((await listForEditing()).find((s) => s.slug === SLUG)).toMatchObject({ locked: false });
    // The draft is still there, so Publish again is all it takes.
    broken.repo = {};
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await getStores().locked.has(SLUG)).toBe(true);
    expect(await there(repoFile())).toBe(false);
  });

  it("stops when the study changed in the repo after it was copied, and takes the copy back", async () => {
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ locked: { [SLUG]: true } });
    const real = getStores().repo;
    broken.repo = {
      publishHome: async (change, moves) => {
        await fs.writeFile(repoFile(), serialize({ ...study(), updatedAt: "2026-12-24T12:00:00.000Z" }));
        return real.publishHome(change, moves);
      },
    };
    expect(await publishHome()).toEqual({ ok: false, error: "A case study changed on the site just now, so nothing was published. Try again." });
    // The repo's file is the newer one, so the older private copy must not stand in for it.
    expect((await getStores().repo.read(SLUG))!.doc.updatedAt).toBe("2026-12-24T12:00:00.000Z");
    expect(await getStores().locked.has(SLUG)).toBe(false);
    broken.repo = {};
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await there(repoFile())).toBe(false);
    expect((await getStores().locked.read(SLUG))!.doc.updatedAt).toBe("2026-12-24T12:00:00.000Z");
  });

  it("never loses the study when the commit lands but its answer doesn't: the private copy is kept", async () => {
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ locked: { [SLUG]: true } });
    const real = getStores().repo;
    broken.repo = {
      publishHome: async (change, moves) => {
        await real.publishHome(change, moves);
        throw new Error("socket hang up");
      },
    };
    expect(await publishHome()).toEqual({ ok: false, error: "Couldn't publish: socket hang up" });
    expect(await there(repoFile())).toBe(false);
    const copy = (await getStores().locked.read(SLUG))!;
    expect(copy.doc.root.props.title).toBe(TITLE);
    for (const name of FAMILY) expect(await getStores().locked.readMedia(SLUG, name)).toEqual(bytesOf(name));
    // Publish again finds it locked already, with nothing left to do.
    broken.repo = {};
    expect(await publishHome()).toEqual({ ok: true, commit: null });
  });

  it("keeps the private copy when the repo can't be read after a failed commit, and the next Publish finishes the lock", async () => {
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ locked: { [SLUG]: true } });
    const real = getStores().repo;
    let down = false;
    broken.repo = {
      publishHome: async () => {
        down = true;
        throw new Error("GitHub is down");
      },
      read: (slug) => (down ? Promise.reject(new Error("GitHub is down")) : real.read(slug)),
    };
    expect(await publishHome()).toMatchObject({ ok: false });
    // Both copies exist: the private one counts, so the study reads as locked and nothing was lost.
    expect(await there(repoFile())).toBe(true);
    expect(await getStores().locked.has(SLUG)).toBe(true);
    broken.repo = {};
    expect((await listForEditing()).find((s) => s.slug === SLUG)).toMatchObject({ locked: true });
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect(await there(repoFile())).toBe(false);
    expect(await there(repoMedia())).toBe(false);
    expect((await getStores().locked.read(SLUG))!.doc.root.props.title).toBe(TITLE);
  });

  it("skips a lock on a study deleted since the press, and publishes the rest", async () => {
    await setLockPassword(PASSWORD);
    await saveHomeDraft({ sentence: "Calm, shipped.", locked: { [SLUG]: true } });
    await fs.rm(repoFile());
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect(await getStores().repo.sentence()).toBe("Calm, shipped.");
    expect(await getStores().locked.list()).toEqual([]);
  });
});

describe("locking a study that was never published", () => {
  /** Every study the repo's store was handed, in any call, so "not even in passing" can be checked. */
  let handed: string[];
  const watchRepo = (extra: Partial<PublishedStore> = {}) => {
    broken.repo = {};
    const real = getStores().repo;
    handed = [];
    broken.repo = {
      commit: (commit) => (handed.push(commit.slug), real.commit(commit)),
      publishHome: (change, moves) => (handed.push(...(moves?.add ?? []).map((c) => c.slug), ...(moves?.remove ?? []).map((r) => r.slug)), real.publishHome(change, moves)),
      ...extra,
    };
  };
  beforeEach(async () => {
    const { drafts, media } = getStores();
    await drafts.save(NEW, study(true, NEW));
    for (const name of FAMILY) await media.put(NEW, name, bytesOf(name));
    await setLockPassword(PASSWORD);
    expect(await saveHomeDraft({ sentence: "Calm, shipped.", locked: { [NEW]: true } })).toMatchObject({ ok: true });
    watchRepo();
  });

  it("writes the draft and its uploads straight to the private store, never to the repo, then deletes the draft", async () => {
    const { drafts, home, locked, repo } = getStores();
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect(handed).toEqual([]);
    expect(await everythingInTheRepo()).not.toContain(NEW);
    expect(await repo.read(NEW)).toBeNull();
    expect(await repo.sentence()).toBe("Calm, shipped.");
    const copy = (await locked.read(NEW))!;
    expect(copy.doc.root.props).toMatchObject({ title: TITLE, hidden: true });
    expect(copy.doc).not.toHaveProperty("baseSha");
    for (const name of FAMILY) expect(await locked.readMedia(NEW, name)).toEqual(bytesOf(name));
    expect(await drafts.load(NEW)).toBeNull();
    expect(await home.load()).toBeNull();
    expect((await listForEditing()).find((s) => s.slug === NEW)).toMatchObject({ title: TITLE, hidden: true, locked: true, status: "Published" });
    expect(await loadForEditing(NEW)).toMatchObject({ source: "published", baseSha: copy.sha });
  });

  it("keeps its slug out of the repo too: the index's order in site.json never names it", async () => {
    const { locked, repo } = getStores();
    const site = () => fs.readFile(path.join(tmp, "content", "site.json"), "utf8");
    // A reorder published while it was only a draft put its slug in the list.
    await repo.setOrder([NEW, SLUG, "sample-field-notes"]);
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await repo.order()).toEqual([SLUG, "sample-field-notes"]);
    expect(await site()).not.toContain(NEW);
    // A later reorder with it in the list, by the home draft or the order's own action: still left out.
    await saveHomeDraft({ order: ["sample-field-notes", NEW, SLUG] });
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await repo.order()).toEqual(["sample-field-notes", SLUG]);
    expect(await reorderStudies([NEW, "sample-field-notes", SLUG])).toMatchObject({ ok: true });
    expect(await site()).not.toContain(NEW);
    // Unlocked, it is in the repo anyway, and takes the place the list gives it.
    await saveHomeDraft({ order: [NEW, "sample-field-notes", SLUG], locked: { [NEW]: false } });
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await repo.order()).toEqual([NEW, "sample-field-notes", SLUG]);
    expect(await locked.has(NEW)).toBe(false);
  });

  it("is refused by the study's own Publish while its lock waits on home's: that one would go to the repo", async () => {
    const { drafts, locked } = getStores();
    const { etag } = (await drafts.load(NEW))!;
    expect(await publishDraft(NEW, etag)).toEqual({ ok: false, problems: [expect.stringContaining("lock is waiting on the home page")] });
    expect(await everythingInTheRepo()).not.toContain(NEW);
    expect(handed).toEqual([]);
    // Once home is published the study is locked, and its own Publish goes to the private store.
    expect(await publishHome()).toMatchObject({ ok: true });
    const next = study(true, NEW);
    next.root.props.title = "Edited after the lock";
    const saved = await drafts.save(NEW, { ...next, baseSha: (await locked.read(NEW))!.sha });
    expect(await publishDraft(NEW, saved.etag)).toMatchObject({ ok: true, commit: null });
    expect(await everythingInTheRepo()).not.toContain(NEW);
    // A lock that was pressed and taken back holds nothing up.
    await drafts.save("test-plain", study(true, "test-plain"));
    for (const name of FAMILY) await getStores().media.put("test-plain", name, bytesOf(name));
    await saveHomeDraft({ locked: { "test-plain": true } });
    await saveHomeDraft({ locked: { "test-plain": false } });
    expect(await publishDraft("test-plain", (await drafts.load("test-plain"))!.etag)).toMatchObject({ ok: true, commit: expect.any(String) });
  });

  it("commits nothing at all when the lock is the whole change", async () => {
    await saveHomeDraft({ locked: { [NEW]: true } });
    expect(await publishHome()).toEqual({ ok: true, commit: null });
    expect(await getStores().locked.has(NEW)).toBe(true);
    expect(await everythingInTheRepo()).not.toContain(NEW);
  });

  it("refuses while no password is set, and when the draft stopped being ready, and moves nothing", async () => {
    const { drafts, locked } = getStores();
    await fs.rm(path.join(tmp, "locked", "_settings.json"));
    expect(await publishHome()).toMatchObject({ ok: false, error: expect.stringContaining("Set a password") });
    await setLockPassword(PASSWORD);
    const unready = study(true, NEW);
    unready.root.props.title = "";
    await drafts.save(NEW, unready);
    expect(await publishHome()).toEqual({ ok: false, error: expect.stringContaining(`"${NEW}" isn't ready to publish yet: `) });
    expect(await locked.list()).toEqual([]);
    expect(await getStores().repo.sentence()).toBe("");
    expect(await drafts.load(NEW)).not.toBeNull();
    expect(handed).toEqual([]);
  });

  it("stops before anything is written when an upload is missing, and keeps the draft", async () => {
    await fs.rm(path.join(tmp, "media", NEW), { recursive: true });
    expect(await publishHome()).toEqual({ ok: false, error: `The image /media/${NEW}/${COVER} is missing from storage. Upload it again.` });
    expect(await getStores().locked.has(NEW)).toBe(false);
    expect(await getStores().drafts.load(NEW)).not.toBeNull();
    expect(await getStores().repo.sentence()).toBe("");
  });

  it("takes the private copy back when the commit fails, with the draft still there, and Publish again does it", async () => {
    const { drafts, locked } = getStores();
    watchRepo({ publishHome: async () => Promise.reject(new Error("GitHub is down")) });
    expect(await publishHome()).toEqual({ ok: false, error: "Couldn't publish: GitHub is down" });
    expect(await locked.has(NEW)).toBe(false);
    expect(await locked.readMedia(NEW, COVER)).toBeNull();
    expect((await drafts.load(NEW))!.doc.root.props.title).toBe(TITLE);
    expect((await listForEditing()).find((s) => s.slug === NEW)).toMatchObject({ locked: false, status: "Draft" });
    watchRepo();
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await locked.has(NEW)).toBe(true);
    expect(await drafts.load(NEW)).toBeNull();
    expect(await everythingInTheRepo()).not.toContain(NEW);
  });

  it("does the same when the commit lands but its answer doesn't: the study is still a draft, and not in the repo", async () => {
    const real = getStores().repo;
    watchRepo({
      publishHome: async (change, moves) => {
        await real.publishHome(change, moves);
        throw new Error("socket hang up");
      },
    });
    expect(await publishHome()).toMatchObject({ ok: false });
    expect(await getStores().locked.has(NEW)).toBe(false);
    expect(await getStores().drafts.load(NEW)).not.toBeNull();
    expect(await everythingInTheRepo()).not.toContain(NEW);
    watchRepo();
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await getStores().locked.has(NEW)).toBe(true);
  });

  it("keeps the private copy when the draft can't be seen after a failed commit, and the next Publish finishes the lock", async () => {
    const { drafts, locked } = getStores();
    let down = false;
    watchRepo({
      publishHome: async () => {
        down = true;
        throw new Error("GitHub is down");
      },
    });
    broken.drafts = { load: (slug) => (down ? Promise.reject(new Error("Blob is down")) : drafts.load(slug)) };
    expect(await publishHome()).toMatchObject({ ok: false });
    broken.drafts = {};
    // Both exist, nothing was deleted on a guess, and nothing is in the repo.
    expect(await locked.has(NEW)).toBe(true);
    expect(await drafts.load(NEW)).not.toBeNull();
    expect(await everythingInTheRepo()).not.toContain(NEW);
    watchRepo();
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect((await locked.read(NEW))!.doc.root.props.title).toBe(TITLE);
    expect(await drafts.load(NEW)).toBeNull();
    expect(handed).toEqual([]);
  });

  it("keeps a draft that another tab saved while the publish ran, on top of the private copy", async () => {
    const { drafts, locked } = getStores();
    const real = getStores().repo;
    const newer = study(true, NEW);
    newer.root.props.title = "Saved meanwhile";
    watchRepo({
      publishHome: async (change, moves) => {
        await drafts.save(NEW, newer);
        return real.publishHome(change, moves);
      },
    });
    expect(await publishHome()).toMatchObject({ ok: true });
    const copy = (await locked.read(NEW))!;
    expect(copy.doc.root.props.title).toBe(TITLE);
    // Still that tab's to publish, and based on the private copy, so its publish isn't told the page changed.
    const kept = (await drafts.load(NEW))!;
    expect(kept.doc.root.props.title).toBe("Saved meanwhile");
    expect(kept.doc.baseSha).toBe(copy.sha);
    expect(await publishDraft(NEW, kept.etag)).toMatchObject({ ok: true, commit: null });
    expect((await locked.read(NEW))!.doc.root.props.title).toBe("Saved meanwhile");
    expect(await everythingInTheRepo()).not.toContain(NEW);
  });

  it("skips a draft deleted since the press, and publishes the rest", async () => {
    await getStores().drafts.delete(NEW);
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect(await getStores().repo.sentence()).toBe("Calm, shipped.");
    expect(await getStores().locked.list()).toEqual([]);
  });

  it("takes a copy published from another tab meanwhile out of the repo in the same commit", async () => {
    const { locked } = getStores();
    const real = getStores().locked;
    broken.locked = {
      commit: async (commit) => {
        const result = await real.commit(commit);
        await publishToRepo(study(true, NEW));
        return result;
      },
    };
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(handed).toEqual([NEW]);
    expect(await there(repoFile(NEW))).toBe(false);
    expect(await there(repoMedia(NEW))).toBe(false);
    expect(await locked.has(NEW)).toBe(true);
  });

  it("goes to the repo, hidden, only when it is unlocked", async () => {
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await saveHomeDraft({ locked: { [NEW]: false } })).toMatchObject({ ok: true });
    expect(await publishHome()).toMatchObject({ ok: true });
    expect((await getStores().repo.read(NEW))!.doc.root.props).toMatchObject({ title: TITLE, hidden: true });
    for (const name of FAMILY) expect(await fs.readFile(path.join(repoMedia(NEW), name))).toEqual(bytesOf(name));
    expect(await getStores().locked.has(NEW)).toBe(false);
  });
});

describe("unlocking on Publish", () => {
  beforeEach(lockIt);

  it("puts the JSON and images back in the repo, still hidden, in one commit, and only then drops the private copy", async () => {
    const { drafts, locked, repo } = getStores();
    const base = (await locked.read(SLUG))!.sha;
    await drafts.save(SLUG, { ...study(), baseSha: base });
    await saveHomeDraft({ sentence: "Open again.", locked: { [SLUG]: false } });
    const calls: unknown[][] = [];
    const order: string[] = [];
    broken.repo = { publishHome: (...args) => (calls.push(args), order.push("commit"), repo.publishHome(...args)), commit: () => Promise.reject(new Error("no second commit")) };
    broken.locked = { remove: (slug) => (order.push("private copy removed"), locked.remove(slug)) };
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect(calls).toHaveLength(1);
    expect(order).toEqual(["commit", "private copy removed"]);

    const page = (await repo.read(SLUG))!;
    expect(page.doc.root.props).toMatchObject({ title: TITLE, hidden: true });
    for (const name of FAMILY) expect(await fs.readFile(path.join(repoMedia(), name))).toEqual(bytesOf(name));
    expect(await repo.sentence()).toBe("Open again.");
    expect(await locked.has(SLUG)).toBe(false);
    expect(await locked.readMedia(SLUG, COVER)).toBeNull();
    expect((await drafts.load(SLUG))!.doc.baseSha).toBe(page.sha);
    expect((await listForEditing()).find((s) => s.slug === SLUG)).toMatchObject({ locked: false, hidden: true });
  });

  it("shows it as well when its eye asked, in the same publish", async () => {
    await saveHomeDraft({ hidden: { [SLUG]: false }, locked: { [SLUG]: false } });
    expect(await publishHome()).toMatchObject({ ok: true });
    expect((await getStores().repo.read(SLUG))!.doc.root.props.hidden).toBe(false);
    expect(await getStores().locked.has(SLUG)).toBe(false);
  });

  it("stays locked, with its private copy whole, when the commit fails", async () => {
    await saveHomeDraft({ locked: { [SLUG]: false } });
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub is down")) };
    expect(await publishHome()).toEqual({ ok: false, error: "Couldn't publish: GitHub is down" });
    expect(await there(repoFile())).toBe(false);
    expect((await getStores().locked.read(SLUG))!.doc.root.props.title).toBe(TITLE);
    for (const name of FAMILY) expect(await getStores().locked.readMedia(SLUG, name)).toEqual(bytesOf(name));
  });

  it("stays locked when an image is missing from the private store, and commits nothing", async () => {
    await fs.rm(path.join(tmp, "locked", "_media", SLUG, COVER));
    await saveHomeDraft({ locked: { [SLUG]: false } });
    expect(await publishHome()).toMatchObject({ ok: false, error: expect.stringContaining("is missing from storage") });
    expect(await there(repoFile())).toBe(false);
    expect(await getStores().locked.has(SLUG)).toBe(true);
  });

  it("keeps the private copy when the file can't be read back from the repo, says so, and finishes on the next Publish", async () => {
    await saveHomeDraft({ locked: { [SLUG]: false } });
    const real = getStores().repo;
    let landed = false;
    broken.repo = {
      publishHome: async (change, moves) => {
        const result = await real.publishHome(change, moves);
        landed = true;
        return result;
      },
      read: (slug) => (landed ? Promise.reject(new Error("GitHub is down")) : real.read(slug)),
    };
    expect(await publishHome()).toEqual({ ok: false, error: `"${SLUG}" couldn't be read back from the repo, so its private copy was kept and it is still locked. The rest is published. Publish again to finish.` });
    expect(await getStores().locked.has(SLUG)).toBe(true);
    expect(await getStores().home.load()).not.toBeNull();
    broken.repo = {};
    // Nothing differs in the repo this time, so no commit: only the private copy goes.
    expect(await publishHome()).toEqual({ ok: true, commit: null });
    expect(await getStores().locked.has(SLUG)).toBe(false);
    expect((await getStores().repo.read(SLUG))!.doc.root.props.title).toBe(TITLE);
  });

  it("says it is still locked when the private copy can't be removed, and loses nothing", async () => {
    await saveHomeDraft({ locked: { [SLUG]: false } });
    broken.locked = { remove: async () => Promise.reject(new Error("store down")) };
    expect(await publishHome()).toEqual({ ok: false, error: `"${SLUG}" is back in the repo, but its private copy couldn't be removed, so it is still locked. The rest is published. Publish again to finish.` });
    expect(await there(repoFile())).toBe(true);
    expect(await getStores().locked.has(SLUG)).toBe(true);
    broken.locked = {};
    expect(await publishHome()).toEqual({ ok: true, commit: null });
    expect(await getStores().locked.has(SLUG)).toBe(false);
  });

  it("discards an unlock that was only pressed", async () => {
    await saveHomeDraft({ locked: { [SLUG]: false } });
    expect((await homeForEditing()).studies.find((s) => s.slug === SLUG)).toMatchObject({ locked: false });
    expect(await discardHomeDraft()).toEqual({ ok: true });
    expect((await homeForEditing()).studies.find((s) => s.slug === SLUG)).toMatchObject({ locked: true });
    expect(await getStores().locked.has(SLUG)).toBe(true);
  });
});

describe("a locked study in the editor", () => {
  beforeEach(lockIt);
  const edited = (title: string, extra: object = {}) => ({ ...study(), ...extra, root: { props: { ...study().root.props, title } } });
  const privateSha = async () => (await getStores().locked.read(SLUG))!.sha;

  it("opens from its private copy, with that copy's sha as the base", async () => {
    const loaded = await loadForEditing(SLUG);
    expect(loaded).toMatchObject({ source: "published", etag: null, baseSha: await privateSha() });
    expect(loaded.doc.root.props.title).toBe(TITLE);
    expect(loaded.baseSha).toBe(gitBlobSha(await fs.readFile(path.join(tmp, "locked", `${SLUG}.json`))));
  });

  it("publishes edits to the private store and never to the repo, with new images, and no build to wait for", async () => {
    const { drafts, locked, media } = getStores();
    const fresh = `${"d".repeat(24)}.webp`;
    const image = await sharp({ create: { width: 500, height: 300, channels: 3, background: "#663399" } }).webp().toBuffer();
    await media.put(SLUG, fresh, image);
    const doc = edited("Edited in private", { baseSha: await privateSha() });
    withPicture(doc, { src: `/media/${SLUG}/${fresh}`, width: 500, height: 300 });
    const { etag } = await drafts.save(SLUG, doc);
    const before = await everythingInTheRepo();
    const result = await publishDraft(SLUG, etag);
    expect(result).toEqual({ ok: true, sha: await privateSha(), commit: null });
    expect(await everythingInTheRepo()).toBe(before);
    expect(before).not.toContain(SLUG);
    expect((await locked.read(SLUG))!.doc.root.props.title).toBe("Edited in private");
    expect(await locked.readMedia(SLUG, fresh)).toEqual(image);
    expect(await locked.readMedia(SLUG, `${"d".repeat(24)}.avif`)).not.toBeNull();
    expect(await drafts.load(SLUG)).toBeNull();
  });

  it("keeps the baseSha guard: a private copy that moved on is 'changed', until overwrite", async () => {
    const { drafts, locked } = getStores();
    const stale = await privateSha();
    const first = await drafts.save(SLUG, edited("From another tab", { baseSha: stale }));
    expect(await publishDraft(SLUG, first.etag)).toMatchObject({ ok: true });
    const second = await drafts.save(SLUG, edited("From this tab", { baseSha: stale }));
    expect(await publishDraft(SLUG, second.etag)).toEqual({ ok: false, changed: true });
    expect((await locked.read(SLUG))!.doc.root.props.title).toBe("From another tab");
    expect(await publishDraft(SLUG, second.etag, true)).toMatchObject({ ok: true, commit: null });
    expect((await locked.read(SLUG))!.doc.root.props.title).toBe("From this tab");
  });

  it("says a missing image as any publish does, and leaves the private copy as it was", async () => {
    const { drafts, locked } = getStores();
    const doc = edited("Needs an image", { baseSha: await privateSha() });
    withPicture(doc, { src: `/media/${SLUG}/${"e".repeat(24)}.webp` });
    expect(await publishDraft(SLUG, (await drafts.save(SLUG, doc)).etag)).toEqual({ ok: false, problems: [expect.stringContaining("is missing from storage")] });
    expect((await locked.read(SLUG))!.doc.root.props.title).toBe(TITLE);
    expect(await there(repoFile())).toBe(false);
  });

  it("never lets a commit through the editor's store put a locked study's file in the repo, shown or not", async () => {
    const { published, locked } = getStores();
    const doc = { ...study(false), updatedAt: "2026-12-24T12:00:00.000Z" };
    // Shown, it gets its card: that commit is what the build follows. The study itself stays in the private store.
    expect(await published.commit({ slug: SLUG, doc, expect: "any", media: [], readMedia: async () => null })).toEqual({ sha: await privateSha(), commit: expect.any(String) });
    expect(await there(repoFile())).toBe(false);
    expect(await there(repoMedia())).toBe(false);
    expect((await locked.read(SLUG))!.doc.root.props.hidden).toBe(false);
    const hidden = { ...study(true), updatedAt: "2026-12-24T12:05:00.000Z" };
    expect(await published.commit({ slug: SLUG, doc: hidden, expect: "any", media: [], readMedia: async () => null })).toEqual({ sha: await privateSha(), commit: expect.any(String) });
    expect(await there(repoFile())).toBe(false);
  });

  it("discards a draft back to the locked page, and lists it with its slug taken", async () => {
    const { drafts } = getStores();
    const { etag } = await drafts.save(SLUG, edited("Not kept", { baseSha: await privateSha() }));
    expect(await discardDraft(SLUG, etag)).toEqual({ ok: true, to: `/edit/work/${SLUG}` });
    expect((await listForEditing()).find((s) => s.slug === SLUG)).toMatchObject({ title: TITLE, locked: true, status: "Published" });
    // A new study with the same title gets another slug: the locked one's is taken though the repo has no file for it.
    await fs.writeFile(path.join(tmp, "locked", "the-secret-study.json"), serialize(study(true, "the-secret-study")));
    expect(await createStudy(TITLE)).toEqual({ ok: true, to: "/edit/work/the-secret-study-2" });
  });

  it("duplicates as an ordinary hidden draft, with its images copied from the private store", async () => {
    const result = await duplicateStudy(SLUG);
    expect(result).toEqual({ ok: true, to: `/edit/work/${SLUG}-copy` });
    const { drafts, media, locked } = getStores();
    const copy = (await drafts.load(`${SLUG}-copy`))!.doc;
    expect(copy.root.props).toMatchObject({ title: `Copy of ${TITLE}`, hidden: true });
    expect(pictureOf(copy)!.src).toBe(`/media/${SLUG}-copy/${COVER}`);
    expect(copy.baseSha).toBeUndefined();
    expect(await media.get(`${SLUG}-copy`, COVER)).toEqual(bytesOf(COVER));
    expect(await locked.has(`${SLUG}-copy`)).toBe(false);
    expect((await listForEditing()).find((s) => s.slug === `${SLUG}-copy`)).toMatchObject({ locked: false, status: "Draft" });
  });

  it("hidden, it is hidden again or unpublished in its private copy alone, with no commit", async () => {
    expect(await hideStudy(SLUG, true)).toEqual({ ok: true, commit: null });
    expect(await hideStudy(SLUG, true, true)).toEqual({ ok: true, commit: null });
    expect((await getStores().locked.read(SLUG))!.doc.root.props).toMatchObject({ hidden: true, offSite: true });
    expect(await there(repoFile())).toBe(false);
    expect((await listForEditing()).find((s) => s.slug === SLUG)).toMatchObject({ locked: true, offSite: true });
  });

  it("deletes under the same guard as any study: the private copy, its images, the draft and its uploads", async () => {
    const { drafts, media, locked } = getStores();
    await drafts.save(SLUG, edited("Draft", { baseSha: await privateSha() }));
    await media.put(SLUG, COVER, bytesOf(COVER));
    expect(await deleteStudy(SLUG, "0".repeat(40))).toEqual({ ok: false, changed: true });
    expect(await locked.has(SLUG)).toBe(true);
    expect(await deleteStudy(SLUG, await privateSha())).toEqual({ ok: true, to: "/edit" });
    expect(await locked.has(SLUG)).toBe(false);
    expect(await locked.readMedia(SLUG, COVER)).toBeNull();
    expect(await drafts.load(SLUG)).toBeNull();
    expect(await media.get(SLUG, COVER)).toBeNull();
    expect((await listForEditing()).some((s) => s.slug === SLUG)).toBe(false);
  });

  it("takes a file a half-done lock left in the repo along with it on delete", async () => {
    await publishToRepo();
    expect(await deleteStudy(SLUG, await privateSha())).toEqual({ ok: true, to: "/edit" });
    expect(await there(repoFile())).toBe(false);
    expect(await there(repoMedia())).toBe(false);
    expect(await getStores().locked.has(SLUG)).toBe(false);
  });

  it("fails loudly, rather than falling back to the repo, when the private store can't be read", async () => {
    broken.locked = { read: async () => Promise.reject(new Error("store down")), list: async () => Promise.reject(new Error("store down")) };
    await expect(loadForEditing(SLUG)).rejects.toThrow("store down");
    await expect(listForEditing()).rejects.toThrow("store down");
    expect(await duplicateStudy(SLUG).catch((error: Error) => error.message)).toBe("store down");
  });
});

describe("the whole site's lock", () => {
  it("is the editor's alone: locked and unlocked at once, with no draft and no publish, and only true or false", async () => {
    cookie.value = issueSession();
    expect(await siteLocked()).toBe(false);
    expect(await setSiteLocked("yes")).toMatchObject({ ok: false });
    expect(await siteLocked()).toBe(false);
    expect(await setSiteLocked(true)).toEqual({ ok: true });
    expect(await siteLocked()).toBe(true);
    expect(await getStores().locked.siteClosed()).toBe(true);
    // Locking a locked site, or opening an open one, is fine.
    expect(await setSiteLocked(true)).toEqual({ ok: true });
    expect(await setSiteLocked(false)).toEqual({ ok: true });
    expect(await setSiteLocked(false)).toEqual({ ok: true });
    expect(await siteLocked()).toBe(false);
    cookie.value = undefined;
    await expect(setSiteLocked(true)).rejects.toThrow("Unauthorized");
    await expect(siteLocked()).rejects.toThrow("Unauthorized");
    expect(await getStores().locked.siteClosed()).toBe(false);
  });

  it("never says locked of a site the store doesn't call locked, and says why in the store's words", async () => {
    cookie.value = issueSession();
    broken.locked = { setSiteClosed: async () => {} };
    expect(await setSiteLocked(true)).toEqual({ ok: false, error: "The site is still open: the change didn't keep. Try again." });
    broken.locked = { setSiteClosed: async () => Promise.reject(new Error("store down")) };
    expect(await setSiteLocked(true)).toEqual({ ok: false, error: "Couldn't lock the site: store down" });
    broken.locked = { siteClosed: async () => Promise.reject(new Error("store down")) };
    expect(await siteLocked()).toBeNull();
  });

  it("puts photography behind the password only for the editor, only once a password is set, and never touches the site's lock", async () => {
    cookie.value = issueSession();
    if ((await getStores().locked.settings()) === null) {
      expect(await setPhotosLocked(true)).toEqual({ ok: false, error: "Set the password first: home's Page menu, Password for locked studies." });
      expect(await setLockPassword("a throwaway password")).toEqual({ ok: true });
    }
    expect(await photosLocked()).toBe(false);
    expect(await setPhotosLocked("yes")).toEqual({ ok: false, error: "Lock or unlock: nothing else can be asked." });
    expect(await setPhotosLocked(true)).toEqual({ ok: true });
    expect(await photosLocked()).toBe(true);
    expect(await getStores().locked.siteClosed()).toBe(false);
    expect(await setPhotosLocked(false)).toEqual({ ok: true });
    expect(await photosLocked()).toBe(false);
    cookie.value = undefined;
    await expect(setPhotosLocked(true)).rejects.toThrow("Unauthorized");
    await expect(photosLocked()).rejects.toThrow("Unauthorized");
    cookie.value = issueSession();
    broken.locked = { setPhotosClosed: async () => {} };
    expect(await setPhotosLocked(true)).toEqual({ ok: false, error: "Photography is still showing: the change didn't keep. Try again." });
    broken.locked = { photosClosed: async () => Promise.reject(new Error("store down")) };
    expect(await photosLocked()).toBeNull();
  });
});
