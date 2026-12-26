import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { toEditorData } from "../../puck/editor-data";
import { withPicture } from "../../content/__tests__/picture";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
const { saveDraft, discardDraft, publishDraft, buildStatus } = await import("../actions");
const { issueSession } = await import("../../auth/tokens");
const { getStores, serialize } = await import("../../stores");

// Its own study, copied from a sample: the editor refuses to publish over sample-*.json.
const study = { ...getPublicCaseStudy("sample-field-notes")!, slug: "test-field-notes" };
const data = toEditorData(study);
const slug = study.slug;

beforeEach(async () => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "edit-actions-"));
  vi.stubEnv("STORE_FS_DRAFTS_DIR", path.join(tmp, "drafts"));
  vi.stubEnv("STORE_FS_MEDIA_DIR", path.join(tmp, "media"));
  // Published content is a copy, so publishing never writes the repo.
  await fs.cp(path.join(import.meta.dirname, "../../../content/case-studies"), path.join(tmp, "published"), { recursive: true });
  vi.stubEnv("STORE_FS_PUBLISHED_DIR", path.join(tmp, "published"));
  await fs.writeFile(path.join(tmp, "published", `${slug}.json`), serialize(study));
  vi.stubEnv("STORE_FS_PUBLIC_MEDIA_DIR", path.join(tmp, "public-media"));
  cookie.value = issueSession();
});

describe("saveDraft", () => {
  it("refuses without a session", async () => {
    cookie.value = undefined;
    await expect(saveDraft(slug, data, null)).rejects.toThrow("Unauthorized");
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("saves the first draft, storing rich text as Tiptap JSON again", async () => {
    const result = await saveDraft(slug, data, null);
    expect(result).toMatchObject({ ok: true });
    const stored = (await getStores().drafts.load(slug))!.doc;
    expect(stored.root.props.summary).toEqual(study.root.props.summary);
    expect(stored.content).toEqual(study.content);
  });

  it("saves on with the etag it got back, and stops on a stale one", async () => {
    const first = await saveDraft(slug, data, null);
    if (!first.ok) throw new Error("first save failed");
    const edited = { ...data, root: { props: { ...data.root.props, title: "Second" } } };
    const second = await saveDraft(slug, edited, first.etag);
    expect(second).toMatchObject({ ok: true });

    // Another tab still holds the first etag: no overwrite.
    expect(await saveDraft(slug, { ...data, root: { props: { ...data.root.props, title: "Stale" } } }, first.etag)).toEqual({ ok: false, conflict: true });
    expect((await getStores().drafts.load(slug))!.doc.root.props.title).toBe("Second");
  });

  it("a first save conflicts when a draft appeared since load, and force (keep mine) overwrites it", async () => {
    await saveDraft(slug, data, null);
    const mine = { ...data, root: { props: { ...data.root.props, title: "Mine" } } };
    expect(await saveDraft(slug, mine, null)).toEqual({ ok: false, conflict: true });
    expect(await saveDraft(slug, mine, null, true)).toMatchObject({ ok: true });
    expect((await getStores().drafts.load(slug))!.doc.root.props.title).toBe("Mine");
  });

  it("returns the schema's words when the data can't be a draft", async () => {
    const result = await saveDraft(slug, { ...data, content: [{ type: "Nope", props: { id: "x" } }] }, null);
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("content[0]") });
  });

  it("takes rich text only as HTML: a JSON doc sent straight to the action is refused", async () => {
    const result = await saveDraft(slug, { ...data, root: { props: { ...data.root.props, summary: study.root.props.summary } } }, null);
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("summary") });
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("refuses a bad slug without touching the store", async () => {
    expect(await saveDraft("../etc", data, null)).toMatchObject({ ok: false, error: expect.any(String) });
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("keeps the baseSha it's given with the draft, and stores none for a study never published", async () => {
    const sha = (await getStores().published.read(slug))!.sha;
    await saveDraft(slug, data, null, false, sha);
    expect((await getStores().drafts.load(slug))!.doc.baseSha).toBe(sha);
    await saveDraft("never-published", data, null);
    expect((await getStores().drafts.load("never-published"))!.doc).not.toHaveProperty("baseSha");
  });

  it("refuses a baseSha that isn't a git sha", async () => {
    expect(await saveDraft(slug, data, null, false, "main")).toMatchObject({ ok: false, error: expect.stringContaining("baseSha") });
  });
});

describe("publishDraft (GitHub faked by the fs store)", () => {
  const COVER = `${"c".repeat(24)}.webp`;
  const titled = (title: string, src?: string) => {
    const doc = { ...data, content: [...data.content], root: { props: { ...data.root.props, title } } };
    return src ? withPicture(doc, { src, width: 1600, height: 900 }) : doc;
  };
  const publishedFile = () => path.join(process.env.STORE_FS_PUBLISHED_DIR!, `${slug}.json`);
  const readPublished = async () => JSON.parse(await fs.readFile(publishedFile(), "utf8"));
  const baseSha = async () => (await getStores().published.read(slug))!.sha;

  beforeEach(() => {
    vi.stubEnv("VIMEO_OEMBED_FAKE", "1");
    vi.stubEnv("VERCEL_ENV", "");
  });

  it("commits the checked doc and the images it references, deletes the draft, and returns the new sha", async () => {
    const cover = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#d8d7d1" } }).webp().toBuffer();
    await getStores().media.put(slug, COVER, cover);
    const saved = (await saveDraft(slug, titled("Published title", `/media/${slug}/${COVER}`), null, false, await baseSha())) as { etag: string };
    const result = await publishDraft(slug, saved.etag);
    expect(result).toEqual({ ok: true, sha: await baseSha(), commit: expect.stringMatching(/^[0-9a-f]{40}$/) });
    expect(await buildStatus((result as { commit: string }).commit)).toBe("live"); // the fs fake has nothing to build
    const file = await readPublished();
    expect(file.root.props.title).toBe("Published title");
    expect(file).not.toHaveProperty("baseSha");
    const live = path.join(process.env.STORE_FS_PUBLIC_MEDIA_DIR!, slug);
    expect(await fs.readFile(path.join(live, COVER))).toEqual(cover);
    // Its copies go with it, made from the base where the draft has none (an upload from before copies were made).
    const hash = "c".repeat(24);
    expect((await fs.readdir(live)).sort()).toEqual([`${hash}-1024.avif`, `${hash}-1024.webp`, `${hash}-640.avif`, `${hash}-640.webp`, `${hash}.avif`, COVER].sort());
    expect((await sharp(path.join(live, `${hash}-640.webp`)).metadata()).width).toBe(640);
    expect(await getStores().drafts.load(slug)).toBeNull();
  });

  it("a draft that can't be deleted after the commit doesn't turn a done publish into an error, but says so", async () => {
    const saved = (await saveDraft(slug, titled("Published anyway"), null, false, await baseSha())) as { etag: string };
    const dir = process.env.STORE_FS_DRAFTS_DIR!;
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    // The delete of this one file is refused; the commit doesn't touch it. A read-only folder would do the same, but
    // not for root, which is who a cloud container runs the tests as.
    const draft = path.join(dir, `${slug}.json`);
    const rm = fs.rm.bind(fs);
    const refused = vi.spyOn(fs, "rm").mockImplementation(async (target, options) => {
      if (target === draft) throw Object.assign(new Error(`EACCES: permission denied, unlink '${draft}'`), { code: "EACCES" });
      return rm(target, options);
    });
    try {
      expect(await publishDraft(slug, saved.etag)).toMatchObject({ ok: true, draftLeft: true });
      expect(refused).toHaveBeenCalledWith(draft, { force: true });
    } finally {
      refused.mockRestore();
    }
    expect((await readPublished()).root.props.title).toBe("Published anyway");
    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^publish test-field-notes: the draft wasn't deleted: /));
    // The stray draft still has the old baseSha: publishing it again asks first.
    expect(await publishDraft(slug, saved.etag)).toEqual({ ok: false, changed: true });
    // The tab saves it over, unchanged, with the new sha (restamp): then it publishes without asking.
    const restamped = (await saveDraft(slug, titled("Published anyway"), saved.etag, false, await baseSha())) as { etag: string };
    expect(await publishDraft(slug, restamped.etag)).toMatchObject({ ok: true });
  });

  it("lists what fails, naming the block, and publishes nothing", async () => {
    const before = await baseSha();
    const saved = (await saveDraft(slug, titled(""), null, false, before)) as { etag: string };
    expect(await publishDraft(slug, saved.etag)).toEqual({
      ok: false,
      problems: ["Title: the study needs a title."],
      steps: [{ key: "title", block: "title", where: "Title", fix: "the study needs a title.", local: true }],
    });
    expect(await baseSha()).toBe(before);
    expect(await getStores().drafts.load(slug)).not.toBeNull();
  });

  it("says when the published version changed since the draft began, and overwrites only when asked", async () => {
    const saved = (await saveDraft(slug, titled("Mine"), null, false, await baseSha())) as { etag: string };
    // Someone published meanwhile.
    await fs.writeFile(publishedFile(), JSON.stringify({ ...study, updatedAt: "2026-12-11T00:00:00Z" }, null, 2));
    expect(await publishDraft(slug, saved.etag)).toEqual({ ok: false, changed: true });
    expect((await readPublished()).root.props.title).toBe(study.root.props.title);
    expect(await publishDraft(slug, saved.etag, true)).toMatchObject({ ok: true });
    expect((await readPublished()).root.props.title).toBe("Mine");
  });

  it("treats a draft with no baseSha as begun before publishing: a conflict when the study is published", async () => {
    const saved = (await saveDraft(slug, titled("Old draft"), null)) as { etag: string };
    expect(await publishDraft(slug, saved.etag)).toEqual({ ok: false, changed: true });
  });

  it("publishes a study that was never published", async () => {
    const saved = (await saveDraft("brand-new", titled("Brand new"), null)) as { etag: string };
    expect(await publishDraft("brand-new", saved.etag)).toMatchObject({ ok: true });
    expect(await getStores().published.list()).toContain("brand-new");
  });

  it("names an image missing from storage, and publishes nothing", async () => {
    const saved = (await saveDraft(slug, titled("No image", `/media/${slug}/${COVER}`), null, false, await baseSha())) as { etag: string };
    expect(await publishDraft(slug, saved.etag)).toEqual({ ok: false, problems: [`The image /media/${slug}/${COVER} is missing from storage. Upload it again.`] });
    expect((await readPublished()).root.props.title).toBe(study.root.props.title);
  });

  it("is a conflict when the stored draft isn't the one this tab saved, or there is none", async () => {
    const first = (await saveDraft(slug, data, null)) as { etag: string };
    await saveDraft(slug, titled("Other tab"), first.etag);
    expect(await publishDraft(slug, first.etag)).toEqual({ ok: false, conflict: true });
    expect(await publishDraft("never-published", null)).toEqual({ ok: false, conflict: true });
  });

  it("says a stored draft that can't be read can't be published, rather than failing", async () => {
    await fs.mkdir(process.env.STORE_FS_DRAFTS_DIR!, { recursive: true });
    await fs.writeFile(path.join(process.env.STORE_FS_DRAFTS_DIR!, `${slug}.json`), "{ not json");
    expect(await publishDraft(slug, null)).toEqual({ ok: false, problems: [expect.stringContaining("can't be read")] });
  });

  it("refuses without a session, before reading anything", async () => {
    const saved = (await saveDraft(slug, data, null, false, await baseSha())) as { etag: string };
    cookie.value = undefined;
    await expect(publishDraft(slug, saved.etag)).rejects.toThrow("Unauthorized");
    await expect(buildStatus("c".repeat(40))).rejects.toThrow("Unauthorized");
    expect((await readPublished()).root.props.title).toBe(study.root.props.title);
  });
});

describe("discardDraft", () => {
  it("deletes the draft and sends the editor back to the published page", async () => {
    const saved = await saveDraft(slug, data, null);
    expect(await discardDraft(slug, (saved as { etag: string }).etag)).toEqual({ ok: true, to: `/edit/work/${slug}` });
    expect(await getStores().drafts.load(slug)).toBeNull();
  });

  it("sends the editor to the list for a study that was never published", async () => {
    await saveDraft("never-published", { ...data }, null);
    expect(await discardDraft("never-published", null)).toEqual({ ok: true, to: "/edit" });
    expect(await getStores().drafts.load("never-published")).toBeNull();
  });

  it("doesn't delete a newer draft another tab saved", async () => {
    const first = (await saveDraft(slug, data, null)) as { etag: string };
    const other = { ...data, root: { props: { ...data.root.props, title: "Other tab" } } };
    await saveDraft(slug, other, first.etag);
    expect(await discardDraft(slug, first.etag)).toEqual({ ok: false, conflict: true });
    expect((await getStores().drafts.load(slug))!.doc.root.props.title).toBe("Other tab");
  });

  it("refuses without a session", async () => {
    await saveDraft(slug, data, null);
    cookie.value = undefined;
    await expect(discardDraft(slug, null)).rejects.toThrow("Unauthorized");
    expect(await getStores().drafts.load(slug)).not.toBeNull();
  });
});
