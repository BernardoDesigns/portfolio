import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { slugify, uniqueSlug } from "../slugs";
import { pictureOf, withPicture } from "../../content/__tests__/picture";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
const { createStudy, duplicateStudy, deleteStudy, hideStudy, reorderStudies } = await import("../studies");
const { issueSession } = await import("../../auth/tokens");
const { getStores, serialize } = await import("../../stores");

const SLUG = "test-notes";
const IMAGE = `${"c".repeat(24)}.webp`;
/** A real image, so its smaller copies can be made from it. */
const pixels = (background: string) => sharp({ create: { width: 800, height: 400, channels: 3, background } }).webp().toBuffer();
const DRAFT_IMAGE = await pixels("#d8d7d1");
const PUBLISHED_IMAGE = await pixels("#111110");
const study = () => {
  const doc = structuredClone({ ...getPublicCaseStudy("sample-field-notes")!, slug: SLUG });
  withPicture(doc, { src: `/media/${SLUG}/${IMAGE}` });
  return doc;
};
let dirs: Record<"published" | "publicMedia", string>;
const exists = (file: string) => fs.access(file).then(() => true, () => false);

beforeEach(async () => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "edit-studies-"));
  dirs = { published: path.join(tmp, "published"), publicMedia: path.join(tmp, "public-media") };
  vi.stubEnv("STORE_FS_DRAFTS_DIR", path.join(tmp, "drafts"));
  vi.stubEnv("STORE_FS_MEDIA_DIR", path.join(tmp, "media"));
  vi.stubEnv("STORE_FS_PUBLISHED_DIR", dirs.published);
  vi.stubEnv("STORE_FS_PUBLIC_MEDIA_DIR", dirs.publicMedia);
  await fs.cp(path.join(import.meta.dirname, "../../../content/case-studies"), dirs.published, { recursive: true });
  cookie.value = issueSession();
});

/** Publishes test-notes with its image in public/media, as a real publish leaves it. */
async function publishTestNotes() {
  await fs.writeFile(path.join(dirs.published, `${SLUG}.json`), serialize(study()));
  await fs.mkdir(path.join(dirs.publicMedia, SLUG), { recursive: true });
  await fs.writeFile(path.join(dirs.publicMedia, SLUG, IMAGE), PUBLISHED_IMAGE);
  return (await getStores().published.read(SLUG))!.sha;
}

describe("slugs", () => {
  it("makes lowercase hyphenated words from a title, accents dropped", () => {
    expect(slugify("  Café Menus: A Redesign!  ")).toBe("cafe-menus-a-redesign");
    expect(slugify("¿?")).toBe("case-study");
    expect(slugify("a".repeat(70))).toHaveLength(60);
  });

  it("numbers past a taken slug, and never takes a reserved one", () => {
    expect(uniqueSlug("notes", ["notes", "notes-2"])).toBe("notes-3");
    expect(uniqueSlug("new", [])).toBe("new-2");
    expect(uniqueSlug("sample-field-notes", [])).toBe("sample-field-notes-2");
  });
});

describe("createStudy", () => {
  it("makes a hidden draft from the title, under a free slug, and opens it", async () => {
    expect(await createStudy("   ")).toEqual({ ok: false, error: "Give it a title first." });
    await publishTestNotes();
    expect(await createStudy("Test Notes")).toEqual({ ok: true, to: "/edit/work/test-notes-2" });
    const { doc } = (await getStores().drafts.load("test-notes-2"))!;
    expect(doc.root.props).toMatchObject({ title: "Test Notes", hidden: true });
    expect(doc.content).toHaveLength(1);
    expect(await getStores().published.read("test-notes-2")).toBeNull();
  });

  it("refuses without a session", async () => {
    cookie.value = undefined;
    await expect(createStudy("Nope")).rejects.toThrow("Unauthorized");
  });
});

describe("reorderStudies", () => {
  it("saves the index's order, and refuses a list that isn't slugs, each once", async () => {
    expect(await reorderStudies(["sample-field-notes", "sample-clinic-scheduling"])).toMatchObject({ ok: true });
    expect(await getStores().published.order()).toEqual(["sample-field-notes", "sample-clinic-scheduling"]);
    for (const bad of [["a", "a"], ["Not A Slug"], "a" as unknown as string[]]) {
      expect(await reorderStudies(bad)).toEqual({ ok: false, error: "That isn't a list of case studies." });
    }
    expect(await getStores().published.order()).toEqual(["sample-field-notes", "sample-clinic-scheduling"]);
  });

  it("refuses without a session", async () => {
    cookie.value = undefined;
    await expect(reorderStudies(["a"])).rejects.toThrow("Unauthorized");
  });
});

describe("duplicateStudy", () => {
  it("copies the draft to <slug>-copy as a hidden draft, with its images under the new slug", async () => {
    const { drafts, media } = getStores();
    await drafts.save(SLUG, { ...study(), baseSha: "a".repeat(40) });
    await media.put(SLUG, IMAGE, DRAFT_IMAGE);
    expect(await duplicateStudy(SLUG)).toEqual({ ok: true, to: `/edit/work/${SLUG}-copy` });
    const { doc } = (await drafts.load(`${SLUG}-copy`))!;
    expect(doc.root.props).toMatchObject({ title: `Copy of ${study().root.props.title}`, hidden: true });
    expect(pictureOf(doc)!.src).toBe(`/media/${SLUG}-copy/${IMAGE}`);
    expect(doc.baseSha).toBeUndefined();
    expect(await media.get(`${SLUG}-copy`, IMAGE)).toEqual(DRAFT_IMAGE);
    // The copies come too (the sample cover is 1600 wide), made from the base where they weren't stored yet.
    expect((await sharp((await media.get(`${SLUG}-copy`, `${"c".repeat(24)}-640.webp`))!).metadata()).width).toBe(640);
    // Again: the next number. Nothing is published.
    expect(await duplicateStudy(SLUG)).toEqual({ ok: true, to: `/edit/work/${SLUG}-copy-2` });
    expect(await getStores().published.list()).not.toContain(`${SLUG}-copy`);
  });

  it("copies the published page when there's no draft, its images from public/media", async () => {
    await publishTestNotes();
    expect(await duplicateStudy(SLUG)).toMatchObject({ ok: true });
    expect(await getStores().media.get(`${SLUG}-copy`, IMAGE)).toEqual(PUBLISHED_IMAGE);
  });

  it("copies nothing when an image can't be read", async () => {
    await getStores().drafts.save(SLUG, study());
    expect(await duplicateStudy(SLUG)).toEqual({ ok: false, error: `Couldn't copy the image /media/${SLUG}/${IMAGE}, so nothing was copied.` });
    expect(await getStores().drafts.load(`${SLUG}-copy`)).toBeNull();
  });
});

describe("hideStudy", () => {
  it("hides a published study on the site straight away, only that flag changed, and shows it again", async () => {
    const sha = await publishTestNotes();
    const hid = await hideStudy(SLUG, true);
    expect(hid).toMatchObject({ ok: true, commit: expect.any(String) });
    const page = (await getStores().published.read(SLUG))!;
    expect(page.sha).not.toBe(sha);
    expect(page.doc.root.props).toEqual({ ...study().root.props, hidden: true });
    expect(page.doc.content).toEqual(study().content);
    expect(await getStores().drafts.load(SLUG)).toBeNull();
    expect(await hideStudy(SLUG, false)).toMatchObject({ ok: true });
    expect((await getStores().published.read(SLUG))!.doc.root.props.hidden).toBe(false);
  });

  it("unpublishes: off the site as well as hidden, also from hidden, and showing it again clears both", async () => {
    await publishTestNotes();
    const props = async () => (await getStores().published.read(SLUG))!.doc.root.props;
    await hideStudy(SLUG, true);
    expect(await props()).not.toHaveProperty("offSite");
    expect(await hideStudy(SLUG, true, true)).toMatchObject({ ok: true, commit: expect.any(String) });
    expect(await props()).toMatchObject({ hidden: true, offSite: true });
    await hideStudy(SLUG, false);
    expect(await props()).toEqual({ ...study().root.props, hidden: false });
  });

  it("keeps a draft in step: the flag, and the new published sha as its base", async () => {
    const sha = await publishTestNotes();
    const edited = { ...study(), baseSha: sha };
    edited.root.props.title = "Edited in the draft";
    await getStores().drafts.save(SLUG, edited);
    expect(await hideStudy(SLUG, true)).toMatchObject({ ok: true });
    const page = (await getStores().published.read(SLUG))!;
    const draft = (await getStores().drafts.load(SLUG))!.doc;
    expect(page.doc.root.props.title).toBe(study().root.props.title);
    expect(draft.root.props).toMatchObject({ title: "Edited in the draft", hidden: true });
    expect(draft.baseSha).toBe(page.sha);
  });

  it("leaves a draft's base alone when it began from an older page, so publish still says the page changed", async () => {
    await publishTestNotes();
    await getStores().drafts.save(SLUG, { ...study(), baseSha: "b".repeat(40) });
    expect(await hideStudy(SLUG, true)).toMatchObject({ ok: true });
    expect((await getStores().drafts.load(SLUG))!.doc.baseSha).toBe("b".repeat(40));
  });

  it("changes only the draft of a study that was never published, with no commit", async () => {
    await getStores().drafts.save(SLUG, study());
    expect(await hideStudy(SLUG, true)).toEqual({ ok: true, commit: null });
    expect((await getStores().drafts.load(SLUG))!.doc.root.props.hidden).toBe(true);
    expect(await getStores().published.read(SLUG)).toBeNull();
  });

  it("makes no commit when the page already says so", async () => {
    const sha = await publishTestNotes();
    expect(await hideStudy(SLUG, false)).toEqual({ ok: true, commit: null });
    expect((await getStores().published.read(SLUG))!.sha).toBe(sha);
  });

  it("refuses the samples, a study that isn't there, and anyone without a session", async () => {
    expect(await hideStudy("sample-field-notes", true)).toMatchObject({ ok: false });
    expect((await getStores().published.read("sample-field-notes"))!.doc.root.props.hidden).toBe(false);
    expect(await hideStudy("nothing-here", true)).toEqual({ ok: false, error: "That isn't a case study." });
    cookie.value = undefined;
    await expect(hideStudy(SLUG, true)).rejects.toThrow("Unauthorized");
  });
});

describe("deleteStudy", () => {
  it("deletes a never-published study's draft and its uploads", async () => {
    const { drafts, media } = getStores();
    await drafts.save(SLUG, study());
    await media.put(SLUG, IMAGE, Buffer.from("draft image"));
    expect(await deleteStudy(SLUG, null)).toEqual({ ok: true, to: "/edit" });
    expect(await drafts.load(SLUG)).toBeNull();
    expect(await media.get(SLUG, IMAGE)).toBeNull();
  });

  it("removes a published study's file and public media, then its draft", async () => {
    const sha = await publishTestNotes();
    await getStores().drafts.save(SLUG, { ...study(), baseSha: sha });
    expect(await deleteStudy(SLUG, sha)).toEqual({ ok: true, to: "/edit" });
    expect(await getStores().published.read(SLUG)).toBeNull();
    expect(await exists(path.join(dirs.publicMedia, SLUG))).toBe(false);
    expect(await getStores().drafts.load(SLUG)).toBeNull();
  });

  it("answers changed on a stale sha, leaving everything in place, until the person deletes anyway", async () => {
    await publishTestNotes();
    await getStores().drafts.save(SLUG, study());
    expect(await deleteStudy(SLUG, "b".repeat(40))).toEqual({ ok: false, changed: true });
    expect(await getStores().published.read(SLUG)).not.toBeNull();
    expect(await getStores().drafts.load(SLUG)).not.toBeNull();
    expect(await deleteStudy(SLUG, "b".repeat(40), true)).toEqual({ ok: true, to: "/edit" });
    expect(await getStores().published.read(SLUG)).toBeNull();
  });

  it("answers in words when the published file can't be read", async () => {
    await fs.writeFile(path.join(dirs.published, `${SLUG}.json`), "{ not json");
    expect(await deleteStudy(SLUG, null)).toMatchObject({ ok: false, error: expect.stringContaining("can't be read") });
  });

  it("never deletes a sample the tests read, though its copy is an ordinary study", async () => {
    const sample = (await getStores().published.read("sample-field-notes"))!;
    expect(await deleteStudy("sample-field-notes", sample.sha)).toMatchObject({ ok: false, error: expect.stringContaining("tests read them") });
    expect(await getStores().published.read("sample-field-notes")).not.toBeNull();
    expect(await duplicateStudy("sample-field-notes")).toEqual({ ok: true, to: "/edit/work/sample-field-notes-copy" });
    expect(await deleteStudy("sample-field-notes-copy", null)).toEqual({ ok: true, to: "/edit" });
  });
});
