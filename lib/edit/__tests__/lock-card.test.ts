import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import type { CaseStudy } from "../../content/schema";
import type { DraftStore, LockedStore, PublishedStore } from "../../stores";
import { withPicture } from "../../content/__tests__/picture";

/**
 * Locked studies the index lists (Bernardo, Dec 24, 2026): the eye decides whether a study is listed, the lock decides
 * whether it opens. For one that is both, the public repo holds its card and nothing else. Every path that changes a
 * locked study is run here against the fs stores, with a step broken where a failure matters.
 */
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
const { publishHome, saveHomeDraft } = await import("../home");
const { publishDraft } = await import("../actions");
const { setLockPassword } = await import("../lock");
const { deleteStudy, hideStudy, reorderStudies, studyFacts } = await import("../studies");
const { homeForEditing, listForEditing } = await import("../load");
const { issueSession } = await import("../../auth/tokens");
const { getStores, serialize, indexTruth } = await import("../../stores");

const SLUG = "test-big-client";
const TITLE = "Big client, redesigned";
const HASH = "c".repeat(24);
const COVER = `${HASH}.webp`;
const FAMILY = [COVER, `${HASH}.avif`, `${HASH}-640.avif`, `${HASH}-640.webp`];
const bytesOf = (name: string) => Buffer.from(`image ${name}`);
const PASSWORD = "throwaway words";
const NEW = "test-never-public";
/** Words only the body, the tags, the SEO fields and the cover's alt hold. Nothing public may ever contain them. */
const BODY = "BODY-ONLY-7f3a";
const SUMMARY = "How a team of six rebuilt the checkout.";
const CARD = { slug: SLUG, title: TITLE, client: "Big Client", role: "Lead designer", year: 2026, summary: SUMMARY };
const cardOf = (slug: string, over: object = {}) => ({ ...CARD, slug, ...over });

const text = (words: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: words }] }] });
const study = (hidden = false, slug = SLUG, title = TITLE): CaseStudy => {
  const doc = structuredClone({ ...getPublicCaseStudy("sample-field-notes")!, slug });
  doc.root.props = {
    ...doc.root.props,
    title,
    client: CARD.client,
    role: CARD.role,
    year: CARD.year,
    hidden,
    summary: text(SUMMARY) as CaseStudy["root"]["props"]["summary"],
    tags: [BODY],
    seo: { title: `seo ${BODY}`, description: `seo ${BODY}`, ogImage: null },
  };
  // No video, so a publish asks Vimeo nothing; and a body that says the marker.
  doc.content = [{ type: "RichText", props: { id: "text-1", doc: text(`The body. ${BODY}`) } }] as CaseStudy["content"];
  withPicture(doc, { src: `/media/${slug}/${COVER}`, alt: `picture ${BODY}`, width: 700, height: 400 });
  return doc;
};
let tmp: string;
const repoFile = (slug = SLUG) => path.join(tmp, "content", "case-studies", `${slug}.json`);
const repoMedia = (slug = SLUG) => path.join(tmp, "public-media", slug);
const there = (file: string) => fs.access(file).then(() => true, () => false);
const site = async (): Promise<{ locked?: unknown[]; order?: string[]; sentence?: string }> => JSON.parse(await fs.readFile(path.join(tmp, "content", "site.json"), "utf8").catch(() => "{}"));
const cards = async () => (await site()).locked ?? [];
/** Every byte the fake public repo holds: its content folder and its public media. */
async function repoBytes() {
  const files = (await fs.readdir(tmp, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));
  const mine = files.filter((file) => file.startsWith(path.join(tmp, "content")) || file.startsWith(path.join(tmp, "public-media")));
  return { names: mine.map((file) => path.relative(tmp, file)), all: (await Promise.all(mine.map((file) => fs.readFile(file, "latin1")))).join("\n") };
}
/** Nothing of the study but its card is public: no file, no image, no word of the body, no cover name, and a card of six fields. */
async function onlyTheCardIsPublic(slug = SLUG) {
  const { names, all } = await repoBytes();
  expect(names.filter((name) => name.includes(slug))).toEqual([]);
  expect(all).not.toContain(BODY);
  expect(all).not.toContain(HASH);
  for (const card of await cards()) expect(Object.keys(card as object).sort()).toEqual(["client", "role", "slug", "summary", "title", "year"]);
}

async function publishToRepo(doc = study()) {
  await fs.writeFile(repoFile(doc.slug), serialize(doc));
  await fs.mkdir(repoMedia(doc.slug), { recursive: true });
  for (const name of FAMILY) await fs.writeFile(path.join(repoMedia(doc.slug), name), bytesOf(name));
}
/** The home page's Publish, with these presses saved first. */
async function publish(change: Parameters<typeof saveHomeDraft>[0]) {
  expect(await saveHomeDraft(change)).toMatchObject({ ok: true });
  return publishHome();
}
/** Counts the commits the fake repo takes, by kind, and says in what order the private store and the repo were written. */
function watch() {
  const real = getStores();
  const order: string[] = [];
  const homes: unknown[][] = [];
  broken.repo = {
    ...broken.repo,
    publishHome: async (...args) => {
      const landed = await real.repo.publishHome(...args);
      if (landed.commit) {
        order.push("repo");
        homes.push(args);
      }
      return landed;
    },
    commit: () => Promise.reject(new Error("a study file must not be committed")),
  };
  broken.locked = { ...broken.locked, commit: async (commit) => (order.push("private"), real.locked.commit(commit)), remove: async (slug) => (order.push("private removed"), real.locked.remove(slug)) };
  return { order, homes };
}

beforeEach(async () => {
  broken.repo = {};
  broken.locked = {};
  broken.drafts = {};
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "edit-lock-card-"));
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
  await setLockPassword(PASSWORD);
});

describe("locking a study the index lists", () => {
  it("takes the study out of the repo and puts its card in, in one commit, the private copy first", async () => {
    await getStores().repo.setOrder(["sample-field-notes", SLUG]);
    const { order, homes } = watch();
    expect(await publish({ sentence: "Calm, shipped.", locked: { [SLUG]: true } })).toEqual({ ok: true, commit: expect.any(String) });
    expect(order).toEqual(["private", "repo"]);
    expect(homes).toHaveLength(1);
    expect(homes[0][1]).toMatchObject({ remove: [{ slug: SLUG }], add: [], cards: [CARD], unlist: [] });

    expect(await cards()).toEqual([CARD]);
    // Listed, it keeps its place in the order.
    expect((await site()).order).toEqual(["sample-field-notes", SLUG]);
    expect((await site()).sentence).toBe("Calm, shipped.");
    await onlyTheCardIsPublic();
    const copy = (await getStores().locked.read(SLUG))!;
    expect(copy.doc.root.props.hidden).toBe(false);
    expect(JSON.stringify(copy.doc)).toContain(BODY);
    for (const name of FAMILY) expect(await getStores().locked.readMedia(SLUG, name)).toEqual(bytesOf(name));
    expect((await homeForEditing()).studies.find((s) => s.slug === SLUG)).toMatchObject({ locked: true, hidden: false, status: "Published" });
  });

  it("lists it and locks it in one publish, and hides and locks it in another: the eye and the lock don't wait on each other", async () => {
    await publishToRepo(study(true));
    expect(await publish({ hidden: { [SLUG]: false }, locked: { [SLUG]: true } })).toMatchObject({ ok: true });
    expect((await getStores().locked.read(SLUG))!.doc.root.props.hidden).toBe(false);
    expect(await cards()).toEqual([CARD]);
    await onlyTheCardIsPublic();

    await publishToRepo(study(false, "test-second"));
    await getStores().repo.setOrder([SLUG, "test-second"]);
    expect(await publish({ hidden: { "test-second": true }, locked: { "test-second": true } })).toMatchObject({ ok: true });
    expect((await getStores().locked.read("test-second"))!.doc.root.props.hidden).toBe(true);
    // Hidden, it has no card, and its slug leaves the order: a slug is most of a title.
    expect(await cards()).toEqual([CARD]);
    expect((await site()).order).toEqual([SLUG]);
    expect((await repoBytes()).all).not.toContain("test-second");
  });

  it("leaves the repo as it was when the private store won't take the copy", async () => {
    broken.locked = { commit: async () => Promise.reject(new Error("store down")) };
    expect(await publish({ locked: { [SLUG]: true } })).toEqual({ ok: false, error: "Couldn't publish: store down" });
    expect(await there(repoFile())).toBe(true);
    expect(await cards()).toEqual([]);
    expect(await getStores().locked.has(SLUG)).toBe(false);
  });

  it("leaves the repo as it was when the commit fails, takes the private copy back, and Publish again does it", async () => {
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub is down")) };
    expect(await publish({ locked: { [SLUG]: true } })).toEqual({ ok: false, error: "Couldn't publish: GitHub is down" });
    expect(await there(repoFile())).toBe(true);
    expect(await cards()).toEqual([]);
    expect(await getStores().locked.has(SLUG)).toBe(false);
    broken.repo = {};
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await cards()).toEqual([CARD]);
    await onlyTheCardIsPublic();
  });

  it("never loses the study when the commit lands but its answer doesn't: the copy is kept, the card is in, the body is out", async () => {
    const real = getStores().repo;
    broken.repo = { publishHome: async (...args) => (await real.publishHome(...args), Promise.reject(new Error("the answer was lost"))) };
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: false });
    expect(await getStores().locked.has(SLUG)).toBe(true);
    expect(await cards()).toEqual([CARD]);
    await onlyTheCardIsPublic();
    broken.repo = {};
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await cards()).toEqual([CARD]);
  });

  it("refuses a sample, which the tests read, and leaves it where it is", async () => {
    expect(await saveHomeDraft({ locked: { "sample-field-notes": true } })).toMatchObject({ ok: false, error: expect.stringContaining("Sample") });
    expect(await there(repoFile("sample-field-notes"))).toBe(true);
  });
});

describe("the first publish of a draft that is locked and listed", () => {
  beforeEach(async () => {
    // The published study goes, so every word of the marker left in the fake repo would be this draft's.
    await fs.rm(repoFile());
    await fs.rm(repoMedia(), { recursive: true });
    const { drafts, media } = getStores();
    await drafts.save(NEW, study(false, NEW));
    for (const name of FAMILY) await media.put(NEW, name, bytesOf(name));
  });

  it("sends the body only to the private store and the card only to the repo, and no file for it ever exists there", async () => {
    const seen: string[] = [];
    const real = getStores().repo;
    broken.repo = {
      commit: (commit) => (seen.push(commit.slug), real.commit(commit)),
      publishHome: async (change, moves) => {
        seen.push(...(moves?.add ?? []).map((c) => c.slug), ...(moves?.remove ?? []).map((r) => r.slug));
        // Whatever the repo's store is handed about it is its card: six fields, and no word of the body.
        expect(JSON.stringify([change, moves])).not.toContain(BODY);
        return real.publishHome(change, moves);
      },
    };
    expect(await publish({ order: ["sample-field-notes", NEW], locked: { [NEW]: true } })).toEqual({ ok: true, commit: expect.any(String) });
    expect(seen).toEqual([]);
    expect(await there(repoFile(NEW))).toBe(false);
    expect(await there(repoMedia(NEW))).toBe(false);
    expect(await cards()).toEqual([cardOf(NEW)]);
    expect((await site()).order).toEqual(["sample-field-notes", NEW]);
    await onlyTheCardIsPublic(NEW);
    expect(JSON.stringify((await getStores().locked.read(NEW))!.doc)).toContain(BODY);
    expect(await getStores().drafts.load(NEW)).toBeNull();
    // Its title and summary are on GitHub now, so no delete may say it never was.
    expect(await studyFacts(NEW)).toEqual({ locked: true, never: false });
  });

  it("takes the private copy back when the commit fails, with the draft still there and nothing in the repo", async () => {
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub is down")) };
    expect(await publish({ locked: { [NEW]: true } })).toMatchObject({ ok: false });
    expect(await getStores().locked.has(NEW)).toBe(false);
    expect(await getStores().drafts.load(NEW)).not.toBeNull();
    expect(await cards()).toEqual([]);
    expect((await repoBytes()).all).not.toContain(BODY);
    expect((await repoBytes()).names.filter((name) => name.includes(NEW))).toEqual([]);
  });

  it("hidden instead, it has no card and no slug in the repo at all, and is known never to have been public until it is listed", async () => {
    await getStores().drafts.save(NEW, study(true, NEW));
    expect(await studyFacts(NEW)).toEqual({ locked: false, never: true });
    expect(await publish({ order: [NEW, "sample-field-notes"], locked: { [NEW]: true } })).toMatchObject({ ok: true });
    expect(await cards()).toEqual([]);
    expect((await repoBytes()).all).not.toContain(NEW);
    expect(await studyFacts(NEW)).toEqual({ locked: true, never: true });
    // Listed: its card goes public, and from then on it was on GitHub.
    expect(await publish({ hidden: { [NEW]: false } })).toEqual({ ok: true, commit: expect.any(String) });
    expect(await cards()).toEqual([cardOf(NEW)]);
    expect(await studyFacts(NEW)).toEqual({ locked: true, never: false });
    // Hidden again, the card is gone from the file, not from git's history: still not "never".
    expect(await publish({ hidden: { [NEW]: true } })).toMatchObject({ ok: true });
    expect(await cards()).toEqual([]);
    expect(await studyFacts(NEW)).toEqual({ locked: true, never: false });
    await onlyTheCardIsPublic(NEW);
  });
});

describe("the eye of a locked study", () => {
  beforeEach(async () => {
    await getStores().repo.setOrder([SLUG, "sample-field-notes"]);
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
  });

  it("hides it: the private copy first, then one commit drops its card and its slug from the order", async () => {
    const { order, homes } = watch();
    const base = (await getStores().locked.read(SLUG))!.sha;
    await getStores().drafts.save(SLUG, { ...study(false), baseSha: base });
    expect(await publish({ hidden: { [SLUG]: true } })).toEqual({ ok: true, commit: expect.any(String) });
    expect(order).toEqual(["private", "repo"]);
    expect(homes).toHaveLength(1);
    const copy = (await getStores().locked.read(SLUG))!;
    expect(copy.doc.root.props.hidden).toBe(true);
    expect(await cards()).toEqual([]);
    expect((await site()).order).toEqual(["sample-field-notes"]);
    expect((await repoBytes()).all).not.toContain(SLUG);
    // Its own draft keeps in step: the same eye, and the new private sha as its base.
    const draft = (await getStores().drafts.load(SLUG))!.doc;
    expect(draft.root.props.hidden).toBe(true);
    expect(draft.baseSha).toBe(copy.sha);
  });

  it("shows it again: the card comes back, and it lists after the studies the order names until it is given a place", async () => {
    expect(await publish({ hidden: { [SLUG]: true } })).toMatchObject({ ok: true });
    expect(await publish({ hidden: { [SLUG]: false } })).toEqual({ ok: true, commit: expect.any(String) });
    expect((await getStores().locked.read(SLUG))!.doc.root.props.hidden).toBe(false);
    expect(await cards()).toEqual([CARD]);
    expect((await site()).order).toEqual(["sample-field-notes"]);
    expect(await publish({ order: [SLUG, "sample-field-notes"] })).toMatchObject({ ok: true });
    expect((await site()).order).toEqual([SLUG, "sample-field-notes"]);
    await onlyTheCardIsPublic();
  });

  it("commits nothing when the eye already says so", async () => {
    expect(await publish({ hidden: { [SLUG]: false } })).toEqual({ ok: true, commit: null });
    expect(await cards()).toEqual([CARD]);
  });

  it("keeps the copy's new eye when the commit fails, with the old card standing, and Publish again puts the card right", async () => {
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub is down")) };
    expect(await publish({ hidden: { [SLUG]: true } })).toEqual({ ok: false, error: "Couldn't publish: GitHub is down" });
    expect((await getStores().locked.read(SLUG))!.doc.root.props.hidden).toBe(true);
    // The card that lingers is what was public a moment ago; the study itself is still whole and still locked.
    expect(await cards()).toEqual([CARD]);
    await onlyTheCardIsPublic();
    broken.repo = {};
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect(await cards()).toEqual([]);
    expect((await site()).order).toEqual(["sample-field-notes"]);
  });

  it("stops before the repo is touched when the private copy moved on since the press", async () => {
    const { locked } = getStores();
    expect(await saveHomeDraft({ hidden: { [SLUG]: true } })).toMatchObject({ ok: true });
    const real = locked.read;
    broken.locked = { read: async (slug) => ({ ...(await real(slug))!, sha: "0".repeat(40) }) };
    expect(await publishHome()).toEqual({ ok: false, error: "A case study changed on the site just now, so nothing was published. Try again." });
    broken.locked = {};
    expect((await locked.read(SLUG))!.doc.root.props.hidden).toBe(false);
    expect(await cards()).toEqual([CARD]);
  });
});

describe("unlocking a study the index lists", () => {
  beforeEach(async () => {
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
  });

  it("puts the study back in the repo, listed, and drops its card, in one commit, and only then drops the private copy", async () => {
    const { order, homes } = watch();
    expect(await publish({ locked: { [SLUG]: false } })).toEqual({ ok: true, commit: expect.any(String) });
    expect(order).toEqual(["repo", "private removed"]);
    expect(homes).toHaveLength(1);
    expect(homes[0][1]).toMatchObject({ add: [{ slug: SLUG }], cards: [], unlist: [] });
    const page = (await getStores().repo.read(SLUG))!;
    expect(page.doc.root.props).toMatchObject({ title: TITLE, hidden: false });
    for (const name of FAMILY) expect(await fs.readFile(path.join(repoMedia(), name))).toEqual(bytesOf(name));
    expect(await cards()).toEqual([]);
    expect(await getStores().locked.has(SLUG)).toBe(false);
    expect((await listForEditing()).find((s) => s.slug === SLUG)).toMatchObject({ locked: false, hidden: false });
  });

  it("hides it in the same publish when its eye asked", async () => {
    expect(await publish({ hidden: { [SLUG]: true }, locked: { [SLUG]: false } })).toMatchObject({ ok: true });
    expect((await getStores().repo.read(SLUG))!.doc.root.props.hidden).toBe(true);
    expect(await cards()).toEqual([]);
  });

  it("stays locked, with its card and its private copy, when the commit fails", async () => {
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub is down")) };
    expect(await publish({ locked: { [SLUG]: false } })).toMatchObject({ ok: false });
    expect(await getStores().locked.has(SLUG)).toBe(true);
    expect(await cards()).toEqual([CARD]);
    await onlyTheCardIsPublic();
  });

  it("stays locked when its private copy can't be removed after the commit, says so, and Publish again finishes", async () => {
    broken.locked = { remove: async () => Promise.reject(new Error("store down")) };
    expect(await publish({ locked: { [SLUG]: false } })).toEqual({ ok: false, error: expect.stringContaining("is back in the repo, but its private copy couldn't be removed") });
    // Both hold it: the study is public by its own file, as asked, and the lock is what is left to undo.
    expect(await there(repoFile())).toBe(true);
    expect(await getStores().locked.has(SLUG)).toBe(true);
    broken.locked = {};
    expect(await publishHome()).toMatchObject({ ok: true });
    expect(await getStores().locked.has(SLUG)).toBe(false);
    expect(await cards()).toEqual([]);
    expect((await getStores().repo.read(SLUG))!.doc.root.props.hidden).toBe(false);
  });
});

describe("publishing an edit to a locked study the index lists", () => {
  const privateSha = async () => (await getStores().locked.read(SLUG))!.sha;
  const edited = async (change: (doc: CaseStudy) => void) => {
    const doc = study();
    change(doc);
    return (await getStores().drafts.save(SLUG, { ...doc, updatedAt: "2026-12-24T12:00:00.000Z", baseSha: await privateSha() })).etag;
  };
  beforeEach(async () => {
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
  });

  it("writes the private copy first, then commits the card when one of its fields changed, and that commit is the build to follow", async () => {
    const { order } = watch();
    const etag = await edited((doc) => {
      doc.root.props.title = "Bigger client, redesigned";
      doc.root.props.client = "Bigger Client";
    });
    const result = await publishDraft(SLUG, etag);
    expect(result).toEqual({ ok: true, sha: await privateSha(), commit: expect.any(String) });
    expect(order).toEqual(["private", "repo"]);
    expect(await cards()).toEqual([{ ...CARD, title: "Bigger client, redesigned", client: "Bigger Client" }]);
    await onlyTheCardIsPublic();
    expect(await getStores().drafts.load(SLUG)).toBeNull();
  });

  it("commits nothing when only the body changed: there is no build, and nothing of it is public", async () => {
    const etag = await edited((doc) => {
      doc.content = [{ type: "RichText", props: { id: "text-1", doc: text(`A new body. ${BODY} again`) } }] as CaseStudy["content"];
    });
    expect(await publishDraft(SLUG, etag)).toEqual({ ok: true, sha: await privateSha(), commit: null });
    expect(await cards()).toEqual([CARD]);
    await onlyTheCardIsPublic();
  });

  it("gives it a card when Settings shows it, and takes the card away when Settings hides it", async () => {
    expect(await publishDraft(SLUG, await edited((doc) => void (doc.root.props.hidden = true)))).toMatchObject({ ok: true, commit: expect.any(String) });
    expect(await cards()).toEqual([]);
    expect(await publishDraft(SLUG, await edited((doc) => void (doc.root.props.hidden = false)))).toMatchObject({ ok: true, commit: expect.any(String) });
    expect(await cards()).toEqual([CARD]);
  });

  it("keeps the draft when the card's commit fails, says so, and the same Publish again finishes without writing the copy twice", async () => {
    const etag = await edited((doc) => void (doc.root.props.title = "Bigger client, redesigned"));
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub is down")) };
    expect(await publishDraft(SLUG, etag)).toEqual({
      ok: false,
      problems: ["It's published behind the password, but its row in the index couldn't be brought up to date (GitHub is down). Publish again to finish."],
    });
    // The copy is the new one; the card is the old one, which was public already; nothing private is public.
    expect((await getStores().locked.read(SLUG))!.doc.root.props.title).toBe("Bigger client, redesigned");
    expect(await cards()).toEqual([CARD]);
    await onlyTheCardIsPublic();
    expect((await getStores().drafts.load(SLUG))!.etag).toBe(etag);

    broken.repo = {};
    const { order } = watch();
    expect(await publishDraft(SLUG, etag)).toEqual({ ok: true, sha: await privateSha(), commit: expect.any(String) });
    expect(order).toEqual(["repo"]);
    expect(await cards()).toEqual([{ ...CARD, title: "Bigger client, redesigned" }]);
    expect(await getStores().drafts.load(SLUG)).toBeNull();
  });

  it("leaves the card and the copy alone when the private store refuses the edit", async () => {
    const etag = await edited((doc) => void (doc.root.props.title = "Not kept"));
    broken.locked = { commit: async () => Promise.reject(new Error("store down")) };
    await expect(publishDraft(SLUG, etag)).rejects.toThrow("store down");
    broken.locked = {};
    expect((await getStores().locked.read(SLUG))!.doc.root.props.title).toBe(TITLE);
    expect(await cards()).toEqual([CARD]);
  });
});

describe("Unpublish, hide, delete and reorder on a locked study the index lists", () => {
  const privateSha = async () => (await getStores().locked.read(SLUG))!.sha;
  beforeEach(async () => {
    await getStores().repo.setOrder([SLUG, "sample-field-notes"]);
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
  });

  it("hides and shows it from the study's own eye: the copy, then the card", async () => {
    const { order } = watch();
    expect(await hideStudy(SLUG, true)).toEqual({ ok: true, commit: expect.any(String) });
    expect(order).toEqual(["private", "repo"]);
    expect(await cards()).toEqual([]);
    expect((await site()).order).toEqual(["sample-field-notes"]);
    expect(await hideStudy(SLUG, false)).toEqual({ ok: true, commit: expect.any(String) });
    expect(await cards()).toEqual([CARD]);
    await onlyTheCardIsPublic();
  });

  it("unpublishes it: the page is off at once in the private copy, and the card leaves the index", async () => {
    expect(await hideStudy(SLUG, true, true)).toEqual({ ok: true, commit: expect.any(String) });
    expect((await getStores().locked.read(SLUG))!.doc.root.props).toMatchObject({ hidden: true, offSite: true });
    expect(await cards()).toEqual([]);
    expect((await repoBytes()).all).not.toContain(SLUG);
    expect((await listForEditing()).find((s) => s.slug === SLUG)).toMatchObject({ locked: true, offSite: true });
  });

  it("says so when Unpublish can't drop the card, keeps the draft in step, and Unpublish again finishes", async () => {
    const { drafts } = getStores();
    await drafts.save(SLUG, { ...study(), baseSha: await privateSha() });
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub is down")) };
    expect(await hideStudy(SLUG, true, true)).toEqual({ ok: false, error: "Its page is offline, but its row in the index couldn't be brought up to date (GitHub is down). Unpublish again to finish." });
    expect((await getStores().locked.read(SLUG))!.doc.root.props).toMatchObject({ hidden: true, offSite: true });
    expect(await cards()).toEqual([CARD]);
    const draft = (await drafts.load(SLUG))!.doc;
    expect(draft.root.props).toMatchObject({ hidden: true, offSite: true });
    expect(draft.baseSha).toBe(await privateSha());
    broken.repo = {};
    expect(await hideStudy(SLUG, true, true)).toEqual({ ok: true, commit: expect.any(String) });
    expect(await cards()).toEqual([]);
  });

  it("deletes it: one commit drops the card and its place in the order, then the private copy goes", async () => {
    const { order, homes } = watch();
    expect(await deleteStudy(SLUG, await privateSha())).toEqual({ ok: true, to: "/edit" });
    expect(order).toEqual(["repo", "private removed"]);
    expect(homes).toHaveLength(1);
    expect(await cards()).toEqual([]);
    expect((await site()).order).toEqual(["sample-field-notes"]);
    expect(await getStores().locked.has(SLUG)).toBe(false);
    expect(await getStores().locked.readMedia(SLUG, COVER)).toBeNull();
    expect((await repoBytes()).all).not.toContain(SLUG);
  });

  it("deletes nothing when the commit fails, and finishes on a second try when the private copy couldn't be removed", async () => {
    const base = await privateSha();
    broken.repo = { publishHome: async () => Promise.reject(new Error("GitHub is down")) };
    expect(await deleteStudy(SLUG, base)).toEqual({ ok: false, error: "Couldn't delete it: GitHub is down" });
    expect(await getStores().locked.has(SLUG)).toBe(true);
    expect(await cards()).toEqual([CARD]);

    broken.repo = {};
    broken.locked = { remove: async () => Promise.reject(new Error("store down")) };
    expect(await deleteStudy(SLUG, base)).toEqual({ ok: false, error: "Couldn't delete it: store down" });
    // The card is gone and the study is still whole behind the password: nothing is lost, nothing is public.
    expect(await cards()).toEqual([]);
    expect(await getStores().locked.has(SLUG)).toBe(true);
    broken.locked = {};
    expect(await deleteStudy(SLUG, base)).toEqual({ ok: true, to: "/edit" });
    expect(await getStores().locked.has(SLUG)).toBe(false);
    expect(await cards()).toEqual([]);
  });

  it("keeps its place in a reorder, keeps a hidden locked one out, and brings the cards up to date on the way", async () => {
    await publishToRepo(study(true, "test-hidden-one"));
    expect(await publish({ locked: { "test-hidden-one": true } })).toMatchObject({ ok: true });
    // A card left stale by hand, as a failed commit would leave it.
    const file = path.join(tmp, "content", "site.json");
    await fs.writeFile(file, JSON.stringify({ ...(await site()), locked: [{ ...CARD, title: "An old title" }] }));
    expect(await reorderStudies(["sample-field-notes", "test-hidden-one", SLUG])).toEqual({ ok: true, commit: expect.any(String) });
    expect((await site()).order).toEqual(["sample-field-notes", SLUG]);
    expect(await cards()).toEqual([CARD]);
    expect((await repoBytes()).all).not.toContain("test-hidden-one");
  });
});

describe("a card that is stale, or has no study", () => {
  const file = () => path.join(tmp, "content", "site.json");

  it("is put right by any Publish of the home page: the list is worked out from the private store each time", async () => {
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
    await fs.writeFile(file(), JSON.stringify({ ...(await site()), locked: [{ ...CARD, title: "An old title" }, cardOf("test-long-gone")] }));
    expect(await publish({ sentence: "Anything at all." })).toEqual({ ok: true, commit: expect.any(String) });
    expect(await cards()).toEqual([CARD]);
  });

  it("gives a private copy that can't be read no card, and keeps its slug out of the order, without stopping the publish", async () => {
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
    await getStores().repo.setOrder([SLUG, "sample-field-notes"]);
    await fs.writeFile(path.join(tmp, "locked", `${SLUG}.json`), "{ not json");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await indexTruth(getStores().locked)).toEqual({ cards: [], unlist: [SLUG] });
    expect(await publish({ sentence: "Still publishes." })).toMatchObject({ ok: true });
    expect(await cards()).toEqual([]);
    expect((await site()).order).toEqual(["sample-field-notes"]);
    logged.mockRestore();
  });

  it("stops the publish, and changes nothing, when the private store can't say what is locked", async () => {
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
    expect(await saveHomeDraft({ sentence: "Not landed." })).toMatchObject({ ok: true });
    broken.locked = { list: async () => Promise.reject(new Error("store down")) };
    expect(await publishHome()).toEqual({ ok: false, error: "Couldn't publish: store down" });
    broken.locked = {};
    expect(await cards()).toEqual([CARD]);
    expect((await site()).sentence).toBeUndefined();
  });
});

describe("what the Unpublish and Delete questions may say (studyFacts)", () => {
  it("says nothing was ever on GitHub only for a draft that began from nothing, and never on a guess", async () => {
    const { drafts } = getStores();
    // Published and in the repo.
    expect(await studyFacts(SLUG)).toEqual({ locked: false, never: false });
    // A draft that began from nothing.
    await drafts.save(NEW, study(true, NEW));
    expect(await studyFacts(NEW)).toEqual({ locked: false, never: true });
    // A draft left behind by a delete whose commit landed: it began from a published version.
    await drafts.save(NEW, { ...study(true, NEW), baseSha: "a".repeat(40) });
    expect(await studyFacts(NEW)).toEqual({ locked: false, never: false });
    // A draft that can't be read, a slug that is no study, and one that isn't a slug.
    await fs.writeFile(path.join(tmp, "drafts", `${NEW}.json`), "{ not json");
    expect(await studyFacts(NEW)).toEqual({ locked: false, never: false });
    expect(await studyFacts("test-no-such-study")).toEqual({ locked: false, never: false });
    expect(await studyFacts("../etc")).toEqual({ locked: false, never: false });
    // A file in the repo that can't be read was still there.
    await fs.writeFile(repoFile("test-broken"), "{ not json");
    await drafts.save("test-broken", study(true, "test-broken"));
    expect(await studyFacts("test-broken")).toEqual({ locked: false, never: false });
  });

  it("knows a study locked from the repo was public, and one locked before its first publish was not, until it is unlocked", async () => {
    await publishToRepo(study(true));
    expect(await publish({ locked: { [SLUG]: true } })).toMatchObject({ ok: true });
    expect(await studyFacts(SLUG)).toEqual({ locked: true, never: false });

    const { drafts, media, locked } = getStores();
    await drafts.save(NEW, study(true, NEW));
    for (const name of FAMILY) await media.put(NEW, name, bytesOf(name));
    expect(await publish({ locked: { [NEW]: true } })).toMatchObject({ ok: true });
    expect(await studyFacts(NEW)).toEqual({ locked: true, never: true });
    // An edit published privately changes nothing about that.
    const etag = (await drafts.save(NEW, { ...study(true, NEW, "A new title"), baseSha: (await locked.read(NEW))!.sha })).etag;
    expect(await publishDraft(NEW, etag)).toMatchObject({ ok: true, commit: null });
    expect(await studyFacts(NEW)).toEqual({ locked: true, never: true });

    // Unlocked, it is in the repo. Locked again, it was.
    expect(await publish({ locked: { [NEW]: false } })).toMatchObject({ ok: true });
    expect(await studyFacts(NEW)).toEqual({ locked: false, never: false });
    expect(await publish({ locked: { [NEW]: true } })).toMatchObject({ ok: true });
    expect(await studyFacts(NEW)).toEqual({ locked: true, never: false });
  });

  it("clears the mark before an unlock's commit, so a lock that stays behind a half-done unlock never says never", async () => {
    const { drafts, media } = getStores();
    await drafts.save(NEW, study(true, NEW));
    for (const name of FAMILY) await media.put(NEW, name, bytesOf(name));
    expect(await publish({ locked: { [NEW]: true } })).toMatchObject({ ok: true });
    broken.locked = { remove: async () => Promise.reject(new Error("store down")) };
    expect(await publish({ locked: { [NEW]: false } })).toMatchObject({ ok: false });
    broken.locked = {};
    expect(await there(repoFile(NEW))).toBe(true);
    expect(await getStores().locked.neverPublic(NEW)).toBe(false);
    expect(await studyFacts(NEW)).toEqual({ locked: false, never: false });
  });

  it("does not mark a draft that began from a published version, or one published from another tab meanwhile", async () => {
    const { drafts, media } = getStores();
    await drafts.save(NEW, { ...study(true, NEW), baseSha: "a".repeat(40) });
    for (const name of FAMILY) await media.put(NEW, name, bytesOf(name));
    expect(await publish({ locked: { [NEW]: true } })).toMatchObject({ ok: true });
    expect(await studyFacts(NEW)).toEqual({ locked: true, never: false });
  });

  it("answers the cautious way when a store fails, and needs a session", async () => {
    broken.locked = { has: async () => Promise.reject(new Error("store down")) };
    expect(await studyFacts(SLUG)).toEqual({ locked: false, never: false });
    broken.locked = {};
    cookie.value = undefined;
    await expect(studyFacts(SLUG)).rejects.toThrow("Unauthorized");
  });
});
