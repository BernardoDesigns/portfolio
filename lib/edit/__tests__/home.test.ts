import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { withPicture } from "../../content/__tests__/picture";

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
const { deleteFromHome, discardHomeDraft, publishHome, saveHomeDraft, unpublishFromHome } = await import("../home");
const { homeForEditing, photographyForEditing } = await import("../load");
const { issueSession } = await import("../../auth/tokens");
const { getStores, serialize } = await import("../../stores");

const SLUG = "test-notes";
const study = () => {
  const doc = structuredClone({ ...getPublicCaseStudy("sample-field-notes")!, slug: SLUG });
  withPicture(doc, { src: `/media/${SLUG}/${"c".repeat(24)}.webp` });
  doc.root.props.hidden = false;
  return doc;
};
let published: string;

beforeEach(async () => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "edit-home-"));
  published = path.join(tmp, "content", "case-studies");
  vi.stubEnv("STORE_FS_DRAFTS_DIR", path.join(tmp, "drafts"));
  vi.stubEnv("STORE_FS_MEDIA_DIR", path.join(tmp, "media"));
  vi.stubEnv("STORE_FS_PUBLISHED_DIR", published);
  vi.stubEnv("STORE_FS_PUBLIC_MEDIA_DIR", path.join(tmp, "public-media"));
  await fs.cp(path.join(import.meta.dirname, "../../../content/case-studies"), published, { recursive: true });
  await fs.writeFile(path.join(published, `${SLUG}.json`), serialize(study()));
  cookie.value = issueSession();
});

describe("the home draft", () => {
  it("saves the edits as a draft and leaves the site alone, and the editor opens with the draft laid over the site", async () => {
    const site = await homeForEditing();
    expect(site.drafted).toBe(false);
    expect(site.change).toEqual({});
    const order = [SLUG, ...site.studies.map((s) => s.slug).filter((slug) => slug !== SLUG)].slice(0, 2);
    const saved = await saveHomeDraft({ sentence: "  Calm,  shipped. ", lines: ["Sketch it", " ", "Ship it"], order, hidden: { [SLUG]: true } });
    expect(saved).toEqual({ ok: true, savedAt: expect.any(String), change: { sentence: "Calm, shipped.", lines: ["Sketch it", "Ship it"], order, hidden: { [SLUG]: true } } });
    const { published: store } = getStores();
    expect(await store.sentence()).toBe(site.sentence);
    expect((await store.read(SLUG))!.doc.root.props.hidden).toBe(false);

    const home = await homeForEditing();
    expect(home.drafted).toBe(true);
    expect(home.sentence).toBe("Calm, shipped.");
    expect(home.lines).toEqual(["Sketch it", "Ship it"]);
    expect(home.studies.slice(0, 2).map((s) => s.slug)).toEqual(order);
    expect(home.studies).toHaveLength(site.studies.length);
    expect(home.studies[0].hidden).toBe(true);
  });

  it("keeps a bio of any length, and still holds the photography sentence to 240", async () => {
    expect(await saveHomeDraft({ sentence: "a".repeat(900) })).toMatchObject({ ok: true, change: { sentence: "a".repeat(900) } });
    expect(await saveHomeDraft({ photography: { sentence: "a".repeat(241) } }, "photography")).toMatchObject({ ok: false, error: expect.stringContaining("240 at most") });
  });

  it("says what is wrong with a bad edit, refuses an eye on a sample, and needs a session", async () => {
    expect(await saveHomeDraft({ lines: ["a".repeat(41)] })).toMatchObject({ ok: false, error: expect.stringContaining("40 at most") });
    expect(await saveHomeDraft({ hidden: { "sample-field-notes": true } })).toMatchObject({ ok: false, error: expect.stringContaining("Sample") });
    expect(await getStores().home.load()).toBeNull();
    cookie.value = undefined;
    await expect(saveHomeDraft({ sentence: "Nope" })).rejects.toThrow("Unauthorized");
    await expect(publishHome()).rejects.toThrow("Unauthorized");
    await expect(discardHomeDraft()).rejects.toThrow("Unauthorized");
  });

  it("publishes the draft to the site, deletes it, and keeps a study's own draft in step with its eye", async () => {
    const { drafts, home, published: store } = getStores();
    expect(await publishHome()).toEqual({ ok: false, error: "There's nothing to publish." });
    const base = (await store.read(SLUG))!.sha;
    await drafts.save(SLUG, { ...study(), baseSha: base });
    await saveHomeDraft({ sentence: "Calm, shipped.", order: [SLUG], hidden: { [SLUG]: true } });
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect(await store.sentence()).toBe("Calm, shipped.");
    expect(await store.order()).toEqual([SLUG]);
    const page = (await store.read(SLUG))!;
    expect(page.doc.root.props.hidden).toBe(true);
    const own = (await drafts.load(SLUG))!.doc;
    expect(own.root.props.hidden).toBe(true);
    expect(own.baseSha).toBe(page.sha);
    expect(await home.load()).toBeNull();
    expect((await homeForEditing()).drafted).toBe(false);
  });

  it("only changes the draft of a study that was never published", async () => {
    const { drafts } = getStores();
    await drafts.save("never-out", { ...study(), slug: "never-out" });
    await saveHomeDraft({ hidden: { "never-out": true } });
    expect(await publishHome()).toEqual({ ok: true, commit: null });
    expect((await drafts.load("never-out"))!.doc.root.props.hidden).toBe(true);
    expect(await getStores().published.read("never-out")).toBeNull();
  });

  it("discards the draft, and the editor opens as the site has it", async () => {
    const before = await homeForEditing();
    await saveHomeDraft({ sentence: "Not this." });
    expect(await discardHomeDraft()).toEqual({ ok: true });
    expect(await homeForEditing()).toEqual(before);
  });
});

describe("a row's menu, right away", () => {
  it("unpublishes a study from home: off the site, still in the editor, and the draft's press of its eye is dropped", async () => {
    const { published: store, home } = getStores();
    await saveHomeDraft({ sentence: "Calm.", hidden: { [SLUG]: false } });
    expect(await unpublishFromHome(SLUG)).toMatchObject({ ok: true, commit: expect.any(String) });
    expect((await store.read(SLUG))!.doc.root.props).toMatchObject({ hidden: true, offSite: true });
    // The rest of the draft is kept; only the eye that would have put the study back is gone.
    const draft = await home.load();
    expect(draft).toMatchObject({ sentence: "Calm." });
    expect(draft!.hidden).toBeUndefined();
    const listed = (await homeForEditing()).studies.find((study) => study.slug === SLUG)!;
    expect(listed).toMatchObject({ hidden: true, offSite: true });
    // The next Publish of home leaves it off the site.
    expect(await publishHome()).toMatchObject({ ok: true });
    expect((await store.read(SLUG))!.doc.root.props).toMatchObject({ hidden: true, offSite: true });
  });

  it("deletes a study from home, and the draft forgets it, so the next save and publish go through", async () => {
    const { published: store, home } = getStores();
    const others = (await homeForEditing()).studies.map((study) => study.slug).filter((slug) => slug !== SLUG);
    await saveHomeDraft({ order: [SLUG, ...others], hidden: { [SLUG]: true }, locked: { [SLUG]: false } });
    expect(await deleteFromHome(SLUG)).toEqual({ ok: true });
    expect(await store.read(SLUG)).toBeNull();
    expect((await homeForEditing()).studies.map((study) => study.slug)).not.toContain(SLUG);
    const draft = await home.load();
    expect(draft!.order).toEqual(others);
    expect(draft!.hidden).toBeUndefined();
    expect(draft!.locked).toBeUndefined();
    expect(await saveHomeDraft({ order: draft!.order, sentence: "Still saves." })).toMatchObject({ ok: true });
    expect(await publishHome()).toMatchObject({ ok: true });
  });

  it("deletes the home draft when the study was all it held, and leaves a draft that never named it alone", async () => {
    const { home } = getStores();
    await saveHomeDraft({ hidden: { [SLUG]: true } });
    expect(await unpublishFromHome(SLUG)).toMatchObject({ ok: true });
    expect(await home.load()).toBeNull();
    await saveHomeDraft({ sentence: "Mine." });
    const before = await home.load();
    expect(await deleteFromHome(SLUG)).toEqual({ ok: true });
    expect(await home.load()).toEqual(before);
  });

  it("refuses a sample, a slug that isn't one, and a visitor", async () => {
    expect(await unpublishFromHome("sample-field-notes")).toMatchObject({ ok: false });
    expect(await deleteFromHome("sample-field-notes")).toMatchObject({ ok: false });
    expect(getPublicCaseStudy("sample-field-notes")).not.toBeNull();
    expect(await deleteFromHome("../etc")).toMatchObject({ ok: false });
    cookie.value = undefined;
    await expect(unpublishFromHome(SLUG)).rejects.toThrow();
    await expect(deleteFromHome(SLUG)).rejects.toThrow();
    expect((await getStores().published.read(SLUG))!.doc.root.props.hidden).toBe(false);
  });
});

describe("the photography page's draft", () => {
  it("keeps its own draft, cleaned, and leaves the site and the home draft alone", async () => {
    expect(await photographyForEditing()).toEqual({ page: {}, change: {}, drafted: false });
    const saved = await saveHomeDraft({ sentence: "Not home's.", photography: { heading: "  On  film ", sentence: "", placement: { start: 2, span: 10 } } }, "photography");
    const photography = { heading: "On film", sentence: "", placement: { start: 2, span: 10 } };
    expect(saved).toEqual({ ok: true, savedAt: expect.any(String), change: { photography } });
    expect(await getStores().published.photography()).toEqual({});
    expect(await getStores().home.load()).toBeNull();
    expect(await photographyForEditing()).toEqual({ page: photography, change: { photography }, drafted: true });
  });

  it("refuses columns that leave the grid, and a heading too long to set", async () => {
    expect(await saveHomeDraft({ photography: { placement: { start: 6, span: 9 } } }, "photography")).toMatchObject({ ok: false });
    expect(await saveHomeDraft({ photography: { heading: "x".repeat(41) } }, "photography")).toMatchObject({ ok: false });
  });

  it("publishes over what the site keeps, a field at a time, and a home publish never carries it", async () => {
    await saveHomeDraft({ photography: { heading: "On film", placement: { start: 3, span: 8 } } }, "photography");
    await saveHomeDraft({ sentence: "Calm, shipped." });
    expect(await publishHome()).toEqual({ ok: true, commit: expect.any(String) });
    expect(await getStores().published.photography()).toEqual({});
    expect(await publishHome("photography")).toEqual({ ok: true, commit: expect.any(String) });
    await saveHomeDraft({ photography: { sentence: "I notice things." } }, "photography");
    expect(await publishHome("photography")).toEqual({ ok: true, commit: expect.any(String) });
    expect(await getStores().published.photography()).toEqual({ heading: "On film", sentence: "I notice things.", placement: { start: 3, span: 8 } });
    expect(await getStores().published.sentence()).toBe("Calm, shipped.");
    expect((await photographyForEditing()).drafted).toBe(false);
  });

  it("discards its draft alone", async () => {
    await saveHomeDraft({ sentence: "Kept." });
    await saveHomeDraft({ photography: { heading: "Not this" } }, "photography");
    expect(await discardHomeDraft("photography")).toEqual({ ok: true });
    expect((await photographyForEditing()).drafted).toBe(false);
    expect((await homeForEditing()).drafted).toBe(true);
  });
  it("keeps the page's own photos in the draft, and Publish lands the roll while the files stay out of the repository", async () => {
    const { mediaFamily } = await import("../../media/names");
    const file = `${"d".repeat(24)}.webp`;
    const photo = { src: `/media/photography/${file}`, alt: "A wall", width: 800, height: 600, name: "wall.jpg" };
    const { media } = getStores();
    for (const name of mediaFamily(file, 800)) await media.put("photography", name, Buffer.from(name));
    expect(await saveHomeDraft({ photography: { photos: [{ ...photo, src: `/media/${SLUG}/${file}` }] } }, "photography")).toMatchObject({ ok: false });
    expect(await saveHomeDraft({ photography: { photos: [photo] } }, "photography")).toMatchObject({ ok: true, change: { photography: { photos: [photo] } } });
    expect(await getStores().published.photography()).toEqual({});
    expect(await publishHome("photography")).toEqual({ ok: true, commit: expect.any(String) });
    expect((await getStores().published.photography()).photos).toEqual([photo]);
    for (const name of mediaFamily(file, 800)) {
      expect(await getStores().published.readMedia("photography", name)).toBeNull();
      expect(await media.get("photography", name)).toEqual(Buffer.from(name));
    }
    // Taking the last photo away keeps the page the page's own: an empty roll, not Flickr again.
    await saveHomeDraft({ photography: { photos: [] } }, "photography");
    expect(await publishHome("photography")).toMatchObject({ ok: true });
    expect((await getStores().published.photography()).photos).toEqual([]);
  });

  it("publishes nothing when a photo's file is not there", async () => {
    const photo = { src: `/media/photography/${"e".repeat(24)}.webp`, alt: "", width: 800, height: 600 };
    await saveHomeDraft({ photography: { photos: [photo] } }, "photography");
    expect(await publishHome("photography")).toMatchObject({ ok: false });
    expect(await getStores().published.photography()).toEqual({});
  });
});

describe("the bio as rich text (Bernardo, Dec 28, 2026)", () => {
  const bold = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Calm, ship" }, { type: "text", text: "ped", marks: [{ type: "bold" }] }, { type: "text", text: "." }] }, { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Now" }] }] };

  it("is saved with its plain words as the sentence, opens from the draft, and publishes with its columns", async () => {
    const saved = await saveHomeDraft({ bio: bold, bioPlacement: { start: 1, span: 8 } });
    expect(saved).toMatchObject({ ok: true, change: { bio: bold, sentence: "Calm, shipped. Now", bioPlacement: { start: 1, span: 8 } } });
    const home = await homeForEditing();
    expect(home.bio).toEqual({ bio: bold, bioPlacement: { start: 1, span: 8 } });
    expect(home.sentence).toBe("Calm, shipped. Now");
    expect(await publishHome()).toMatchObject({ ok: true });
    const site = JSON.parse(await fs.readFile(path.join(published, "..", "site.json"), "utf8"));
    expect(site.bio).toEqual(bold);
    expect(site.sentence).toBe("Calm, shipped. Now");
    expect(site.bioPlacement).toEqual({ start: 1, span: 8 });
    // With no draft, the editor opens with what the site keeps.
    expect((await homeForEditing()).bio).toEqual({ bio: bold, bioPlacement: { start: 1, span: 8 } });
  });

  it("emptied, is kept as no bio and an empty sentence", async () => {
    await saveHomeDraft({ bio: bold });
    await publishHome();
    await saveHomeDraft({ bio: { type: "doc", content: [{ type: "paragraph" }] } });
    await publishHome();
    const site = JSON.parse(await fs.readFile(path.join(published, "..", "site.json"), "utf8"));
    expect(site.bio).toBeUndefined();
    expect(site.sentence).toBe("");
  });

  it("refuses what the site's build would refuse: a node the schema lacks, a link that could run script, columns off the grid", async () => {
    expect(await saveHomeDraft({ bio: { type: "doc", content: [{ type: "image" }] } })).toMatchObject({ ok: false });
    const link = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] }] };
    expect(await saveHomeDraft({ bio: link })).toMatchObject({ ok: false });
    expect(await saveHomeDraft({ bioPlacement: { start: 8, span: 8 } })).toMatchObject({ ok: false });
  });

  it("a plain sentence in the draft, from before the bio took formatting, outranks the site's formatted copy", async () => {
    await saveHomeDraft({ bio: bold });
    await publishHome();
    await saveHomeDraft({ sentence: "Plain again." });
    const home = await homeForEditing();
    expect(home.sentence).toBe("Plain again.");
    expect(home.bio.bio).toBeUndefined();
    await publishHome();
    const site = JSON.parse(await fs.readFile(path.join(published, "..", "site.json"), "utf8"));
    expect(site.sentence).toBe("Plain again.");
    expect(site.bio).toBeUndefined();
  });
});

describe("a preview publishes nothing (Dec 28, 2026: a preview's publish broke the live site's build)", () => {
  it("refuses in words, keeps the draft, and leaves the site alone", async () => {
    await saveHomeDraft({ sentence: "From a preview." });
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("STORE", "fs");
    const result = await publishHome();
    expect(result).toEqual({ ok: false, error: expect.stringMatching(/^This is a preview, so nothing is published from here/) });
    // Nor does anything else that changes the live site without a Publish.
    const { hideStudy, deleteStudy, reorderStudies, saveSentence, saveLines } = await import("../studies");
    const { removeLabel } = await import("../labels");
    const { publishDraft } = await import("../actions");
    const sha = (await getStores().published.read(SLUG))!.sha;
    for (const refused of [await hideStudy(SLUG, true), await deleteStudy(SLUG, sha), await reorderStudies([SLUG]), await saveSentence("x"), await saveLines(["x"]), await removeLabel("AI")]) {
      expect(refused).toEqual({ ok: false, error: expect.stringMatching(/^This is a preview/) });
    }
    expect(await publishDraft(SLUG, null)).toEqual({ ok: false, problems: [expect.stringMatching(/^This is a preview/)] });
    vi.stubEnv("VERCEL_ENV", "");
    expect((await getStores().published.read(SLUG))!.sha).toBe(sha);
    expect((await homeForEditing()).drafted).toBe(true);
    expect(await getStores().published.sentence()).not.toBe("From a preview.");
  });
});

describe("a study's Publish takes home's waiting changes along (Bernardo, Dec 28, 2026)", () => {
  const draftOf = async (title: string) => {
    const { toEditorData } = await import("../../puck/editor-data");
    const doc = structuredClone({ ...getPublicCaseStudy("sample-field-notes")!, slug: SLUG });
    doc.root.props.title = title;
    doc.root.props.hidden = false;
    return toEditorData(doc);
  };
  const site = async () => JSON.parse(await fs.readFile(path.join(published, "..", "site.json"), "utf8"));
  const onSite = async () => JSON.parse(await fs.readFile(path.join(published, `${SLUG}.json`), "utf8"));
  beforeEach(() => vi.stubEnv("VIMEO_OEMBED_FAKE", "1"));

  it("puts the index's order, the study's eye and the bio on the site with the study, in the press that published it", async () => {
    const { saveDraft, publishDraft } = await import("../actions");
    const { published: store, home } = getStores();
    const base = (await store.read(SLUG))!.sha;
    const others = (await homeForEditing()).studies.map((s) => s.slug).filter((slug) => slug !== SLUG);
    await saveHomeDraft({ order: [SLUG, ...others], hidden: { [SLUG]: true }, sentence: "Along for the ride." });
    const saved = (await saveDraft(SLUG, await draftOf("Published with home"), null, false, base)) as { etag: string };
    const result = await publishDraft(SLUG, saved.etag);
    expect(result).toEqual({ ok: true, sha: expect.any(String), commit: expect.stringMatching(/^[0-9a-f]{40}$/), home: { commit: expect.stringMatching(/^[0-9a-f]{40}$/) }, hidden: true });
    const went = result as { sha: string; commit: string; home: { commit: string } };
    expect(went.home.commit).not.toBe(went.commit);
    // The study as typed, with the eye home's draft held; the index and the bio as home's draft had them.
    expect((await onSite()).root.props).toMatchObject({ title: "Published with home", hidden: true });
    expect((await site()).order[0]).toBe(SLUG);
    expect((await site()).sentence).toBe("Along for the ride.");
    expect(await home.load()).toBeNull();
    // The sha handed back is the file as home's commit left it, so the tab's next publish is not told the page changed.
    expect(went.sha).toBe((await store.read(SLUG))!.sha);
    const again = (await saveDraft(SLUG, await draftOf("Published again"), null, false, went.sha)) as { etag: string };
    expect(await publishDraft(SLUG, again.etag)).toEqual({ ok: true, sha: expect.any(String), commit: expect.any(String) });
    expect((await onSite()).root.props.title).toBe("Published again");
  });

  it("with nothing waiting on home, publishes the study alone and says nothing of home", async () => {
    const { saveDraft, publishDraft } = await import("../actions");
    const base = (await getStores().published.read(SLUG))!.sha;
    const before = await site().catch(() => null);
    const saved = (await saveDraft(SLUG, await draftOf("On its own"), null, false, base)) as { etag: string };
    const result = await publishDraft(SLUG, saved.etag);
    expect(result).toMatchObject({ ok: true });
    expect(result).not.toHaveProperty("home");
    expect(await site().catch(() => null)).toEqual(before);
  });

  it("when home's changes can't go, the study is still published and the answer says home is not, in words", async () => {
    const { saveDraft, publishDraft } = await import("../actions");
    const base = (await getStores().published.read(SLUG))!.sha;
    await saveHomeDraft({ sentence: "Never read." });
    const file = path.join(process.env.STORE_FS_DRAFTS_DIR!, "_home.json");
    await fs.writeFile(file, "{ not json");
    const saved = (await saveDraft(SLUG, await draftOf("Without home"), null, false, base)) as { etag: string };
    const result = await publishDraft(SLUG, saved.etag);
    expect(result).toMatchObject({ ok: true, home: { error: "Home's draft couldn't be read." }, hidden: false });
    expect((await onSite()).root.props.title).toBe("Without home");
    expect(await fs.readFile(file, "utf8")).toBe("{ not json");
  });

  it("a study that fails its own check publishes nothing, home's changes included", async () => {
    const { saveDraft, publishDraft } = await import("../actions");
    const base = (await getStores().published.read(SLUG))!.sha;
    await saveHomeDraft({ sentence: "Still waiting." });
    const saved = (await saveDraft(SLUG, await draftOf(""), null, false, base)) as { etag: string };
    const result = await publishDraft(SLUG, saved.etag);
    expect(result).toMatchObject({ ok: false });
    expect(await getStores().home.load()).toMatchObject({ sentence: "Still waiting." });
    expect(await getStores().published.sentence()).not.toBe("Still waiting.");
  });
});
